/**
 * Vidhya Vikas Matric Hr.Sec.School — Free Cloudflare Worker CMS Proxy
 *
 * Keeps your GitHub token hidden on Cloudflare and gives school staff a simple
 * Username + Password login at https://venkateshmano.github.io/VidyaVikas/admin.html
 *
 * Required Encrypted Secrets (Cloudflare Dashboard -> Worker -> Settings -> Variables and Secrets):
 *   - GITHUB_TOKEN     : Fine-grained GitHub PAT scoped ONLY to VenkateshMano/VidyaVikas (Contents: Read & Write)
 *   - ADMIN_USERNAME   : Username for school staff (e.g., admin)
 *   - ADMIN_PASSWORD   : Strong password for school staff
 *   - SESSION_SECRET   : Random 32+ char string used to sign session tokens
 *
 * Optional Plaintext Variables (defaults shown below):
 *   - GITHUB_OWNER     : VenkateshMano
 *   - GITHUB_REPO      : VidyaVikas
 *   - GITHUB_BRANCH    : main
 *   - ALLOWED_ORIGINS  : https://venkateshmano.github.io,http://localhost:8080,http://127.0.0.1:8080
 */

const CONTENT_PATH = "data/content.json";
const MAX_JSON_BYTES = 256 * 1024; // 256 KB
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB base64 image payload
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getAllowedOrigins(env) {
  const raw =
    env.ALLOWED_ORIGINS ||
    "https://venkateshmano.github.io,http://localhost:8080,http://127.0.0.1:8080";
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = getAllowedOrigins(env);
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(body, status, request, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request, env),
    },
  });
}

async function readLimitedJson(request, maxBytes) {
  const contentLength = Number(request.headers.get("Content-Length") || "0");
  if (contentLength > maxBytes) {
    throw Object.assign(new Error("Payload too large"), { status: 413 });
  }
  const reader = request.body && request.body.getReader();
  if (!reader) return {};

  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw Object.assign(new Error("Payload too large"), { status: 413 });
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = decoder.decode(combined).trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (_) {
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  }
}

async function sha256Bytes(str) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(str)));
  return new Uint8Array(digest);
}

async function timingSafeStringEqual(a, b) {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function utf8ToBase64(str) {
  const bytes = encoder.encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(b64.replace(/\n/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return decoder.decode(bytes);
}

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createSessionToken(username, secret) {
  const payload = {
    sub: username,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomUUID(),
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64)));
  return `${payloadB64}.${bytesToBase64Url(sig)}`;
}

async function verifySessionToken(authHeader, secret) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  try {
    const key = await getHmacKey(secret);
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(payloadB64));
    if (!valid) return null;

    const payload = JSON.parse(decoder.decode(base64UrlToBytes(payloadB64)));
    if (!payload || typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

async function githubRequest(env, endpoint, options = {}) {
  const owner = env.GITHUB_OWNER || "VenkateshMano";
  const repo = env.GITHUB_REPO || "VidyaVikas";
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      "User-Agent": "VidhyaVikas-School-CMS-Worker/1.0",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.message || `GitHub API error (${res.status})`), {
      status: res.status >= 400 && res.status < 500 ? res.status : 502,
    });
  }
  return data;
}

function assertConfigured(env) {
  const missing = [];
  if (!env.GITHUB_TOKEN) missing.push("GITHUB_TOKEN");
  if (!env.ADMIN_USERNAME) missing.push("ADMIN_USERNAME");
  if (!env.ADMIN_PASSWORD) missing.push("ADMIN_PASSWORD");
  if (!env.SESSION_SECRET) missing.push("SESSION_SECRET");
  if (missing.length) {
    throw Object.assign(
      new Error(`Worker secrets not configured: ${missing.join(", ")}`),
      { status: 500 }
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    try {
      if (path === "/" || path === "/api/health") {
        return jsonResponse(
          { ok: true, service: "vidhyavikas-cms-worker", repo: `${env.GITHUB_OWNER || "VenkateshMano"}/${env.GITHUB_REPO || "VidyaVikas"}` },
          200,
          request,
          env
        );
      }

      assertConfigured(env);
      const branch = env.GITHUB_BRANCH || "main";

      // 1. Staff Login (Username + Password -> signed HMAC session token)
      if (path === "/api/login" && request.method === "POST") {
        const body = await readLimitedJson(request, 8 * 1024);
        const username = String(body.username || "").trim();
        const password = String(body.password || "");

        const [userMatch, passMatch] = await Promise.all([
          timingSafeStringEqual(username, env.ADMIN_USERNAME),
          timingSafeStringEqual(password, env.ADMIN_PASSWORD),
        ]);

        if (!userMatch || !passMatch) {
          console.log(JSON.stringify({ event: "login_failed", path }));
          return jsonResponse({ error: "Invalid username or password." }, 401, request, env);
        }

        const token = await createSessionToken(username, env.SESSION_SECRET);
        console.log(JSON.stringify({ event: "login_success", user: username }));
        return jsonResponse(
          {
            token,
            user: username,
            repo: `${env.GITHUB_OWNER || "VenkateshMano"}/${env.GITHUB_REPO || "VidyaVikas"}`,
            branch,
          },
          200,
          request,
          env
        );
      }

      // All endpoints below require a valid staff session token
      const session = await verifySessionToken(request.headers.get("Authorization"), env.SESSION_SECRET);
      if (!session) {
        return jsonResponse({ error: "Unauthorized. Please sign in again." }, 401, request, env);
      }

      // 2. Load latest content.json
      if (path === "/api/content" && request.method === "GET") {
        const file = await githubRequest(
          env,
          `/contents/${CONTENT_PATH}?ref=${encodeURIComponent(branch)}`
        );
        const content = JSON.parse(base64ToUtf8(file.content));
        return jsonResponse({ data: content, sha: file.sha }, 200, request, env);
      }

      // 3. Publish updated content.json
      if (path === "/api/content" && request.method === "PUT") {
        const body = await readLimitedJson(request, MAX_JSON_BYTES);
        if (!body || typeof body.data !== "object" || body.data === null) {
          return jsonResponse({ error: "Missing content data payload." }, 400, request, env);
        }

        let latestSha = body.sha || null;
        try {
          const latest = await githubRequest(
            env,
            `/contents/${CONTENT_PATH}?ref=${encodeURIComponent(branch)}`
          );
          latestSha = latest.sha;
        } catch (_) {
          // File may not exist yet
        }

        const prettyJson = `${JSON.stringify(body.data, null, 2)}\n`;
        const payload = {
          message: `Update website content via School CMS (${session.sub})`,
          content: utf8ToBase64(prettyJson),
          branch,
        };
        if (latestSha) payload.sha = latestSha;

        const saved = await githubRequest(env, `/contents/${CONTENT_PATH}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        console.log(JSON.stringify({ event: "content_published", user: session.sub }));
        return jsonResponse(
          { ok: true, sha: saved.content && saved.content.sha ? saved.content.sha : latestSha },
          200,
          request,
          env
        );
      }

      // 4. Upload photo to assets/images/uploads/
      if (path === "/api/upload" && request.method === "POST") {
        const body = await readLimitedJson(request, MAX_UPLOAD_BYTES);
        const prefix = String(body.prefix || "photo").replace(/[^a-z0-9-]/gi, "").slice(0, 16) || "photo";
        const rawName = String(body.filename || "photo")
          .toLowerCase()
          .replace(/\.[^.]+$/, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 32) || "photo";
        const base64 = String(body.base64 || "").replace(/^data:image\/[a-z+]+;base64,/i, "").trim();

        if (!base64 || !/^[A-Za-z0-9+/=\s]+$/.test(base64)) {
          return jsonResponse({ error: "Invalid image data." }, 400, request, env);
        }

        const repoPath = `assets/images/uploads/${prefix}-${rawName}-${Date.now()}.jpg`;
        await githubRequest(env, `/contents/${repoPath}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `Upload ${prefix} image via School CMS (${session.sub})`,
            content: base64.replace(/\s+/g, ""),
            branch,
          }),
        });

        console.log(JSON.stringify({ event: "image_uploaded", user: session.sub, repoPath }));
        return jsonResponse({ ok: true, path: repoPath }, 200, request, env);
      }

      return jsonResponse({ error: "Not found" }, 404, request, env);
    } catch (err) {
      const status = typeof err.status === "number" ? err.status : 500;
      console.error(JSON.stringify({ event: "worker_error", path, status, message: err.message }));
      return jsonResponse({ error: err.message || "Internal server error" }, status, request, env);
    }
  },
};
