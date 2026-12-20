/* ==========================================================================
   Vidhya Vikas School CMS — GitHub Contents API Controller
   ========================================================================== */

(() => {
  const STORAGE_KEY = "vidhya_vikas_cms_auth_v2";
  const WORKER_URL_KEY = "vidhya_vikas_cms_worker_url_v1";
  const CONTENT_PATH = "data/content.json";

  // Once your Cloudflare Worker is deployed, paste its URL here so school staff
  // never need to enter a server URL — only their Username & Password.
  const DEFAULT_CMS_API_URL = "";

  const authScreen = document.getElementById("authScreen");
  const cmsApp = document.getElementById("cmsApp");
  const staffLoginForm = document.getElementById("staffLoginForm");
  const staffLoginBtn = document.getElementById("staffLoginBtn");
  const staffAuthError = document.getElementById("staffAuthError");
  const staffUsernameInput = document.getElementById("staffUsername");
  const staffPasswordInput = document.getElementById("staffPassword");
  const cmsApiUrlInput = document.getElementById("cmsApiUrl");
  const workerSettingsDetails = document.getElementById("workerSettingsDetails");
  const rememberStaffInput = document.getElementById("rememberStaff");

  const loginForm = document.getElementById("loginForm");
  const loginBtn = document.getElementById("loginBtn");
  const previewModeBtn = document.getElementById("previewModeBtn");
  const switchToLoginBtn = document.getElementById("switchToLoginBtn");
  const authError = document.getElementById("authError");

  const ghTokenInput = document.getElementById("ghToken");
  const ghOwnerInput = document.getElementById("ghOwner");
  const ghRepoInput = document.getElementById("ghRepo");
  const ghBranchInput = document.getElementById("ghBranch");
  const rememberTokenInput = document.getElementById("rememberToken");

  const repoBadge = document.getElementById("repoBadge");
  const dirtyPill = document.getElementById("dirtyPill");
  const readOnlyBanner = document.getElementById("readOnlyBanner");
  const publishBtn = document.getElementById("publishBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const imageUploadInput = document.getElementById("imageUploadInput");
  const cmsToast = document.getElementById("cmsToast");

  const statsEditor = document.getElementById("statsEditor");
  const eventsEditor = document.getElementById("eventsEditor");
  const testimonialsEditor = document.getElementById("testimonialsEditor");
  const videoPreviewWrap = document.getElementById("videoPreviewWrap");

  const state = {
    mode: "staff", // "staff" (Cloudflare Worker) | "github" (direct PAT) | "preview"
    apiUrl: (DEFAULT_CMS_API_URL || localStorage.getItem(WORKER_URL_KEY) || "").replace(/\/+$/, ""),
    sessionToken: "",
    staffUser: "",
    token: "",
    owner: "VenkateshMano",
    repo: "VidyaVikas",
    branch: "main",
    readOnly: false,
    contentSha: null,
    data: null,
    dirty: false,
    pendingUploadCallback: null,
  };

  if (cmsApiUrlInput) {
    cmsApiUrlInput.value = state.apiUrl;
    if (!state.apiUrl && workerSettingsDetails) {
      workerSettingsDetails.open = true;
    }
  }

  // Auth mode tab switcher (Staff Login vs Developer Token)
  document.querySelectorAll("[data-auth-mode]").forEach((tab) => {
    tab.addEventListener("click", () => {
      const mode = tab.dataset.authMode;
      document.querySelectorAll("[data-auth-mode]").forEach((btn) => {
        const active = btn === tab;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      staffLoginForm.hidden = mode !== "staff";
      loginForm.hidden = mode !== "github";
      staffAuthError.hidden = true;
      authError.hidden = true;
    });
  });

  let toastTimer = null;
  function showToast(message, type = "") {
    cmsToast.textContent = message;
    cmsToast.className = `cms-toast show${type ? ` is-${type}` : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => cmsToast.classList.remove("show"), 3600);
  }

  function setDirty(isDirty) {
    state.dirty = isDirty;
    dirtyPill.hidden = !isDirty;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = b64.replace(/\n/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function extractYouTubeId(url) {
    if (!url) return "";
    const str = String(url).trim();
    const patterns = [
      /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
      /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
      /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
      /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
      /^([a-zA-Z0-9_-]{11})$/,
    ];
    for (const re of patterns) {
      const m = str.match(re);
      if (m) return m[1];
    }
    return "";
  }

  function getNested(obj, path) {
    return path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : ""), obj);
  }

  function setNested(obj, path, value) {
    const keys = path.split(".");
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!cur[keys[i]] || typeof cur[keys[i]] !== "object") cur[keys[i]] = {};
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
  }

  // Cloudflare Worker API helper (Staff Username/Password mode)
  async function workerRequest(endpoint, options = {}) {
    const base = (state.apiUrl || "").replace(/\/+$/, "");
    if (!base) throw new Error("CMS Server URL is not configured yet.");
    const headers = { ...(options.headers || {}) };
    if (state.sessionToken) {
      headers.Authorization = `Bearer ${state.sessionToken}`;
    }
    const res = await fetch(`${base}${endpoint}`, {
      ...options,
      headers,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || `CMS server error (${res.status})`);
    }
    return body;
  }

  async function loadContentFromWorker() {
    const res = await workerRequest("/api/content");
    state.contentSha = res.sha || null;
    return res.data;
  }

  // GitHub API helper (Developer PAT mode)
  async function ghRequest(endpoint, options = {}) {
    const headers = {
      Accept: "application/vnd.github+json",
      ...(options.headers || {}),
    };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(`https://api.github.com${endpoint}`, {
      ...options,
      headers,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = body.message || `GitHub API error (${res.status})`;
      throw new Error(msg);
    }
    return body;
  }

  async function loadContentFromGitHub() {
    const file = await ghRequest(
      `/repos/${state.owner}/${state.repo}/contents/${CONTENT_PATH}?ref=${encodeURIComponent(state.branch)}&_=${Date.now()}`
    );
    state.contentSha = file.sha;
    return JSON.parse(base64ToUtf8(file.content));
  }

  async function loadLocalContent() {
    const res = await fetch(`${CONTENT_PATH}?_=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("Could not load data/content.json");
    return res.json();
  }

  async function publishContentToGitHub() {
    if (state.readOnly || (state.mode === "staff" && !state.sessionToken) || (state.mode === "github" && !state.token)) {
      showToast("Sign in to publish live updates.", "error");
      return;
    }

    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing...";
    try {
      if (state.mode === "staff") {
        const result = await workerRequest("/api/content", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: state.data, sha: state.contentSha }),
        });
        state.contentSha = result.sha || state.contentSha;
      } else {
        try {
          const latest = await ghRequest(
            `/repos/${state.owner}/${state.repo}/contents/${CONTENT_PATH}?ref=${encodeURIComponent(state.branch)}&_=${Date.now()}`
          );
          state.contentSha = latest.sha;
        } catch (_) {
          // File might not exist yet on branch
        }

        const prettyJson = `${JSON.stringify(state.data, null, 2)}\n`;
        const payload = {
          message: "Update website content via School CMS",
          content: utf8ToBase64(prettyJson),
          branch: state.branch,
        };
        if (state.contentSha) payload.sha = state.contentSha;

        const result = await ghRequest(`/repos/${state.owner}/${state.repo}/contents/${CONTENT_PATH}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        state.contentSha = result.content && result.content.sha ? result.content.sha : state.contentSha;
      }

      setDirty(false);
      showToast("Published! Live website will update in ~30–60 seconds.", "success");
    } catch (err) {
      showToast(`Publish failed: ${err.message}`, "error");
    } finally {
      publishBtn.disabled = false;
      publishBtn.textContent = "Publish Changes";
    }
  }

  // Compress & upload image directly to GitHub assets/images/uploads/
  function compressImageToBase64(file, maxWidth = 1200, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file"));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve({
            base64: dataUrl.split(",")[1],
            dataUrl,
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageToGitHub(file, prefix) {
    if (state.readOnly || (state.mode === "staff" && !state.sessionToken) || (state.mode === "github" && !state.token)) {
      showToast("Sign in to upload photos.", "error");
      return null;
    }

    showToast("Compressing & uploading photo...");
    const { base64 } = await compressImageToBase64(file, prefix === "avatar" ? 400 : 1200);

    let repoPath = "";
    if (state.mode === "staff") {
      const res = await workerRequest("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix, filename: file.name, base64 }),
      });
      repoPath = res.path;
    } else {
      const safeName = file.name
        .toLowerCase()
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32) || "photo";
      repoPath = `assets/images/uploads/${prefix}-${safeName}-${Date.now()}.jpg`;

      await ghRequest(`/repos/${state.owner}/${state.repo}/contents/${repoPath}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Upload ${prefix} image via School CMS`,
          content: base64,
          branch: state.branch,
        }),
      });
    }

    showToast("Photo uploaded! Click 'Publish Changes' to save it to the site.", "success");
    return repoPath;
  }

  function triggerImageUpload(prefix, onUploaded) {
    if (state.readOnly || (state.mode === "staff" && !state.sessionToken) || (state.mode === "github" && !state.token)) {
      showToast("Sign in to upload new photos.", "error");
      return;
    }
    state.pendingUploadCallback = { prefix, onUploaded };
    imageUploadInput.value = "";
    imageUploadInput.click();
  }

  imageUploadInput.addEventListener("change", async () => {
    const file = imageUploadInput.files && imageUploadInput.files[0];
    const pending = state.pendingUploadCallback;
    state.pendingUploadCallback = null;
    if (!file || !pending) return;
    try {
      const path = await uploadImageToGitHub(file, pending.prefix);
      if (path) pending.onUploaded(path);
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, "error");
    }
  });

  // Renderers
  function renderSimpleBindings() {
    document.querySelectorAll("[data-bind]").forEach((el) => {
      const path = el.dataset.bind;
      el.value = getNested(state.data, path) || "";
      if (!el.dataset.bound) {
        el.dataset.bound = "1";
        el.addEventListener("input", () => {
          setNested(state.data, path, el.value);
          setDirty(true);
          if (path === "video.youtubeUrl") renderVideoPreview();
        });
      }
    });
    renderVideoPreview();
  }

  function renderVideoPreview() {
    const ytId = extractYouTubeId(state.data && state.data.video && state.data.video.youtubeUrl);
    videoPreviewWrap.textContent = "";
    if (!ytId) {
      videoPreviewWrap.textContent = "Paste a valid YouTube link above to preview the embedded player.";
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube.com/embed/${ytId}?rel=0`;
    iframe.title = "YouTube Video Preview";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;
    videoPreviewWrap.appendChild(iframe);
  }

  function renderStatsEditor() {
    statsEditor.textContent = "";
    const stats = Array.isArray(state.data.stats) ? state.data.stats : [];
    stats.forEach((stat, idx) => {
      const card = document.createElement("div");
      card.className = "card";

      const head = document.createElement("div");
      head.className = "item-header";
      const h3 = document.createElement("h3");
      h3.textContent = `Counter #${idx + 1}`;
      const chip = document.createElement("span");
      chip.className = "stat-preview-chip";
      const updateChip = () => {
        chip.textContent = `${(Number(stat.target) || 0).toLocaleString("en-US")}${stat.suffix || ""}`;
      };
      updateChip();
      head.appendChild(h3);
      head.appendChild(chip);

      const labelGroup = createInputGroup("Label", "text", stat.label || "", (val) => {
        stat.label = val;
        setDirty(true);
      });

      const row = document.createElement("div");
      row.className = "grid-2";
      row.appendChild(
        createInputGroup("Number", "number", String(stat.target ?? 0), (val) => {
          stat.target = Math.max(0, parseInt(val, 10) || 0);
          updateChip();
          setDirty(true);
        })
      );
      row.appendChild(
        createInputGroup("Suffix (e.g. + or blank)", "text", stat.suffix || "", (val) => {
          stat.suffix = val;
          updateChip();
          setDirty(true);
        })
      );

      card.appendChild(head);
      card.appendChild(labelGroup);
      card.appendChild(row);
      statsEditor.appendChild(card);
    });
  }

  function renderEventsEditor() {
    eventsEditor.textContent = "";
    const events = Array.isArray(state.data.events) ? state.data.events : [];
    if (!events.length) {
      const empty = document.createElement("div");
      empty.className = "card";
      empty.textContent = "No events yet. Click '+ Add Event' above to add one.";
      eventsEditor.appendChild(empty);
      return;
    }

    events.forEach((ev, idx) => {
      const card = document.createElement("div");
      card.className = "card";

      const head = document.createElement("div");
      head.className = "item-header";
      const h3 = document.createElement("h3");
      h3.textContent = ev.title || `Event #${idx + 1}`;

      const actions = document.createElement("div");
      actions.className = "item-header-actions";
      if (idx > 0) {
        const upBtn = makeBtn("↑", "btn btn-outline btn-xs", () => {
          [events[idx - 1], events[idx]] = [events[idx], events[idx - 1]];
          setDirty(true);
          renderEventsEditor();
        });
        upBtn.title = "Move up";
        actions.appendChild(upBtn);
      }
      if (idx < events.length - 1) {
        const downBtn = makeBtn("↓", "btn btn-outline btn-xs", () => {
          [events[idx + 1], events[idx]] = [events[idx], events[idx + 1]];
          setDirty(true);
          renderEventsEditor();
        });
        downBtn.title = "Move down";
        actions.appendChild(downBtn);
      }
      actions.appendChild(
        makeBtn("Delete", "btn btn-danger-outline btn-xs", () => {
          events.splice(idx, 1);
          setDirty(true);
          renderEventsEditor();
        })
      );
      head.appendChild(h3);
      head.appendChild(actions);

      const topRow = document.createElement("div");
      topRow.className = "grid-2";
      topRow.appendChild(
        createInputGroup("Event Title", "text", ev.title || "", (val) => {
          ev.title = val;
          h3.textContent = val || `Event #${idx + 1}`;
          setDirty(true);
        })
      );
      topRow.appendChild(
        createInputGroup("Venue & Time", "text", ev.meta || "", (val) => {
          ev.meta = val;
          setDirty(true);
        })
      );

      const dateRow = document.createElement("div");
      dateRow.className = "grid-2";
      dateRow.appendChild(
        createInputGroup("Day (e.g., 25)", "text", ev.day || "", (val) => {
          ev.day = val;
          setDirty(true);
        })
      );
      dateRow.appendChild(
        createInputGroup("Month & Year (e.g., DEC 2026)", "text", ev.monthYear || "", (val) => {
          ev.monthYear = val;
          setDirty(true);
        })
      );

      const mediaRow = document.createElement("div");
      mediaRow.className = "media-row";
      const preview = document.createElement("img");
      preview.className = "media-preview";
      preview.src = ev.image || "assets/images/event-pongal-2027.jpg";
      preview.alt = ev.title || "Event preview";

      const imgWrap = document.createElement("div");
      const imgGroup = createInputGroup("Event Image Path or URL", "text", ev.image || "", (val) => {
        ev.image = val;
        preview.src = val || "assets/images/event-pongal-2027.jpg";
        setDirty(true);
      });
      const uploadRow = document.createElement("div");
      uploadRow.className = "upload-actions";
      uploadRow.appendChild(
        makeBtn("Upload New Photo", "btn btn-outline btn-xs", () => {
          triggerImageUpload("event", (newPath) => {
            ev.image = newPath;
            setDirty(true);
            renderEventsEditor();
          });
        })
      );
      imgWrap.appendChild(imgGroup);
      imgWrap.appendChild(uploadRow);

      mediaRow.appendChild(preview);
      mediaRow.appendChild(imgWrap);

      card.appendChild(head);
      card.appendChild(topRow);
      card.appendChild(dateRow);
      card.appendChild(mediaRow);
      eventsEditor.appendChild(card);
    });
  }

  function renderTestimonialsEditor() {
    testimonialsEditor.textContent = "";
    const list = Array.isArray(state.data.testimonials) ? state.data.testimonials : [];
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "card";
      empty.textContent = "No testimonials yet. Click '+ Add Testimonial' above to add one.";
      testimonialsEditor.appendChild(empty);
      return;
    }

    const avatarPresets = [
      { label: "Correspondent Photo", value: "assets/images/real/chairman-portrait.jpg" },
      { label: "Parent Avatar (Female)", value: "assets/images/avatar-priya.svg" },
      { label: "Student Avatar (Male)", value: "assets/images/avatar-arjun.svg" },
      { label: "Student Avatar (Female)", value: "assets/images/avatar-sneha.svg" },
    ];

    list.forEach((t, idx) => {
      const card = document.createElement("div");
      card.className = "card";

      const head = document.createElement("div");
      head.className = "item-header";
      const h3 = document.createElement("h3");
      h3.textContent = t.name ? `${t.name} (${t.role || ""})` : `Testimonial #${idx + 1}`;
      head.appendChild(h3);
      head.appendChild(
        makeBtn("Delete", "btn btn-danger-outline btn-xs", () => {
          list.splice(idx, 1);
          setDirty(true);
          renderTestimonialsEditor();
        })
      );

      const row1 = document.createElement("div");
      row1.className = "grid-3";
      row1.appendChild(
        createInputGroup("Name", "text", t.name || "", (val) => {
          t.name = val;
          h3.textContent = val ? `${val} (${t.role || ""})` : `Testimonial #${idx + 1}`;
          setDirty(true);
        })
      );
      row1.appendChild(
        createInputGroup("Role (e.g., Correspondent, Parent, Student)", "text", t.role || "", (val) => {
          t.role = val;
          h3.textContent = t.name ? `${t.name} (${val})` : `Testimonial #${idx + 1}`;
          setDirty(true);
        })
      );
      row1.appendChild(
        createInputGroup("Star Rating (1–5)", "number", String(t.stars || 5), (val) => {
          t.stars = Math.min(5, Math.max(1, parseInt(val, 10) || 5));
          setDirty(true);
        })
      );

      const quoteGroup = createTextareaGroup("Quote", t.quote || "", (val) => {
        t.quote = val;
        setDirty(true);
      });

      const mediaRow = document.createElement("div");
      mediaRow.className = "media-row avatar-row";
      const preview = document.createElement("img");
      preview.className = "media-preview avatar-preview";
      preview.src = t.avatar || "assets/images/avatar-priya.svg";
      preview.alt = t.name || "Avatar preview";

      const avatarControls = document.createElement("div");
      const avatarPathGroup = createInputGroup("Avatar Image Path", "text", t.avatar || "", (val) => {
        t.avatar = val;
        preview.src = val || "assets/images/avatar-priya.svg";
        setDirty(true);
      });

      const uploadActions = document.createElement("div");
      uploadActions.className = "upload-actions";
      const presetSelect = document.createElement("select");
      presetSelect.style.maxWidth = "210px";
      presetSelect.style.padding = "6px 10px";
      presetSelect.style.fontSize = "0.78rem";
      const defaultOpt = document.createElement("option");
      defaultOpt.value = "";
      defaultOpt.textContent = "Choose preset avatar...";
      presetSelect.appendChild(defaultOpt);
      avatarPresets.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.value;
        opt.textContent = p.label;
        presetSelect.appendChild(opt);
      });
      presetSelect.addEventListener("change", () => {
        if (!presetSelect.value) return;
        t.avatar = presetSelect.value;
        setDirty(true);
        renderTestimonialsEditor();
      });

      uploadActions.appendChild(presetSelect);
      uploadActions.appendChild(
        makeBtn("Upload Photo", "btn btn-outline btn-xs", () => {
          triggerImageUpload("avatar", (newPath) => {
            t.avatar = newPath;
            setDirty(true);
            renderTestimonialsEditor();
          });
        })
      );

      avatarControls.appendChild(avatarPathGroup);
      avatarControls.appendChild(uploadActions);

      mediaRow.appendChild(preview);
      mediaRow.appendChild(avatarControls);

      card.appendChild(head);
      card.appendChild(row1);
      card.appendChild(quoteGroup);
      card.appendChild(mediaRow);
      testimonialsEditor.appendChild(card);
    });
  }

  function createInputGroup(labelText, type, value, onInput) {
    const group = document.createElement("div");
    group.className = "field-group";
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = type;
    input.value = value;
    input.addEventListener("input", () => onInput(input.value));
    group.appendChild(label);
    group.appendChild(input);
    return group;
  }

  function createTextareaGroup(labelText, value, onInput) {
    const group = document.createElement("div");
    group.className = "field-group";
    const label = document.createElement("label");
    label.textContent = labelText;
    const ta = document.createElement("textarea");
    ta.rows = 2;
    ta.value = value;
    ta.addEventListener("input", () => onInput(ta.value));
    group.appendChild(label);
    group.appendChild(ta);
    return group;
  }

  function makeBtn(text, className, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.textContent = text;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function renderAll() {
    if (state.mode === "staff" && state.staffUser) {
      repoBadge.textContent = `Signed in as ${state.staffUser}`;
    } else if (state.readOnly) {
      repoBadge.textContent = "Preview Mode (Read-Only)";
    } else {
      repoBadge.textContent = `${state.owner}/${state.repo} (${state.branch})`;
    }
    readOnlyBanner.hidden = !state.readOnly;
    publishBtn.disabled = state.readOnly;
    renderSimpleBindings();
    renderStatsEditor();
    renderEventsEditor();
    renderTestimonialsEditor();
  }

  function openDashboard() {
    authScreen.hidden = true;
    cmsApp.hidden = false;
    renderAll();
  }

  // Tabs
  document.querySelectorAll(".cms-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      document.querySelectorAll(".cms-tab").forEach((t) => t.classList.toggle("active", t === tab));
      document.querySelectorAll(".cms-panel").forEach((p) => p.classList.toggle("active", p.dataset.panel === target));
    });
  });

  // Add buttons
  document.getElementById("addEventBtn").addEventListener("click", () => {
    if (!Array.isArray(state.data.events)) state.data.events = [];
    state.data.events.push({
      title: "New School Event",
      day: "15",
      monthYear: "AUG 2027",
      meta: "School Ground • 9:00 AM",
      image: "assets/images/event-pongal-2027.jpg",
      alt: "Vidhya Vikas school event celebration",
    });
    setDirty(true);
    renderEventsEditor();
  });

  document.getElementById("addTestimonialBtn").addEventListener("click", () => {
    if (!Array.isArray(state.data.testimonials)) state.data.testimonials = [];
    state.data.testimonials.push({
      name: "Parent Name",
      role: "Parent",
      quote: "Wonderful teachers and supportive environment for children.",
      avatar: "assets/images/avatar-priya.svg",
      stars: 5,
    });
    setDirty(true);
    renderTestimonialsEditor();
  });

  publishBtn.addEventListener("click", publishContentToGitHub);

  exportJsonBtn.addEventListener("click", () => {
    const blob = new Blob([`${JSON.stringify(state.data, null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "content.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  function signOut() {
    localStorage.removeItem(STORAGE_KEY);
    state.token = "";
    state.sessionToken = "";
    state.staffUser = "";
    state.readOnly = false;
    setDirty(false);
    cmsApp.hidden = true;
    authScreen.hidden = false;
    ghTokenInput.value = "";
    staffPasswordInput.value = "";
  }

  logoutBtn.addEventListener("click", signOut);
  switchToLoginBtn.addEventListener("click", signOut);

  // Mode 1: Staff Sign In (Username + Password via Cloudflare Worker)
  staffLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    staffAuthError.hidden = true;

    const apiUrl = (cmsApiUrlInput.value.trim() || DEFAULT_CMS_API_URL).replace(/\/+$/, "");
    if (!apiUrl) {
      staffAuthError.textContent = "Please enter your Cloudflare Worker URL under 'CMS Server URL' first.";
      staffAuthError.hidden = false;
      if (workerSettingsDetails) workerSettingsDetails.open = true;
      return;
    }

    staffLoginBtn.disabled = true;
    staffLoginBtn.textContent = "Signing in...";
    state.mode = "staff";
    state.apiUrl = apiUrl;
    state.readOnly = false;

    try {
      const loginRes = await workerRequest("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: staffUsernameInput.value.trim(),
          password: staffPasswordInput.value,
        }),
      });

      state.sessionToken = loginRes.token;
      state.staffUser = loginRes.user || staffUsernameInput.value.trim();
      localStorage.setItem(WORKER_URL_KEY, state.apiUrl);

      state.data = await loadContentFromWorker();

      if (rememberStaffInput.checked) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            mode: "staff",
            apiUrl: state.apiUrl,
            sessionToken: state.sessionToken,
            staffUser: state.staffUser,
          })
        );
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }

      setDirty(false);
      openDashboard();
      showToast(`Welcome, ${state.staffUser}!`, "success");
    } catch (err) {
      staffAuthError.textContent = `Could not sign in: ${err.message}`;
      staffAuthError.hidden = false;
      state.sessionToken = "";
    } finally {
      staffLoginBtn.disabled = false;
      staffLoginBtn.textContent = "Sign In & Open CMS →";
    }
  });

  // Mode 2: Developer Sign In with GitHub Token
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.hidden = true;
    loginBtn.disabled = true;
    loginBtn.textContent = "Verifying GitHub access...";

    state.mode = "github";
    state.token = ghTokenInput.value.trim();
    state.owner = ghOwnerInput.value.trim() || "VenkateshMano";
    state.repo = ghRepoInput.value.trim() || "VidyaVikas";
    state.branch = ghBranchInput.value.trim() || "main";
    state.readOnly = false;

    try {
      const repoInfo = await ghRequest(`/repos/${state.owner}/${state.repo}`);
      if (repoInfo.permissions && repoInfo.permissions.push === false) {
        throw new Error("This token does not have write (push) permission for this repository.");
      }

      try {
        state.data = await loadContentFromGitHub();
      } catch (_) {
        state.data = await loadLocalContent();
      }

      if (rememberTokenInput.checked) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            mode: "github",
            token: state.token,
            owner: state.owner,
            repo: state.repo,
            branch: state.branch,
          })
        );
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }

      setDirty(false);
      openDashboard();
      showToast("Signed in with GitHub token!", "success");
    } catch (err) {
      authError.textContent = `Could not sign in: ${err.message}`;
      authError.hidden = false;
      state.token = "";
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Sign In with GitHub Token →";
    }
  });

  // Read-only preview mode (no login required)
  previewModeBtn.addEventListener("click", async () => {
    staffAuthError.hidden = true;
    authError.hidden = true;
    state.mode = "preview";
    state.token = "";
    state.sessionToken = "";
    state.readOnly = true;

    try {
      state.data = await loadLocalContent();
      setDirty(false);
      openDashboard();
    } catch (err) {
      staffAuthError.textContent = `Could not load local content: ${err.message}`;
      staffAuthError.hidden = false;
    }
  });

  // Auto-restore saved session (Staff Worker session OR Developer GitHub token)
  (async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return;

      if (saved.mode === "staff" && saved.sessionToken && saved.apiUrl) {
        state.mode = "staff";
        state.apiUrl = saved.apiUrl;
        state.sessionToken = saved.sessionToken;
        state.staffUser = saved.staffUser || "Staff";
        state.readOnly = false;
        if (cmsApiUrlInput) cmsApiUrlInput.value = state.apiUrl;
        state.data = await loadContentFromWorker();
        openDashboard();
        return;
      }

      if (saved.mode === "github" && saved.token) {
        state.mode = "github";
        state.token = saved.token;
        state.owner = saved.owner || "VenkateshMano";
        state.repo = saved.repo || "VidyaVikas";
        state.branch = saved.branch || "main";
        state.readOnly = false;
        ghOwnerInput.value = state.owner;
        ghRepoInput.value = state.repo;
        ghBranchInput.value = state.branch;
        state.data = await loadContentFromGitHub();
        openDashboard();
      }
    } catch (_) {
      localStorage.removeItem(STORAGE_KEY);
      state.token = "";
      state.sessionToken = "";
    }
  })();

  window.addEventListener("beforeunload", (e) => {
    if (state.dirty && !state.readOnly) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
})();
