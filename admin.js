/* ==========================================================================
   Vidhya Vikas School CMS — GitHub Contents API Controller
   ========================================================================== */

(() => {
  const STORAGE_KEY = "vidhya_vikas_cms_auth_v1";
  const CONTENT_PATH = "data/content.json";

  const authScreen = document.getElementById("authScreen");
  const cmsApp = document.getElementById("cmsApp");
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

  // GitHub API helper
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
    if (state.readOnly || !state.token) {
      showToast("Sign in with your GitHub token to publish live updates.", "error");
      return;
    }

    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing...";
    try {
      // Refresh latest SHA right before writing to avoid stale-SHA conflicts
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
    if (state.readOnly || !state.token) {
      showToast("Sign in with your GitHub token to upload photos.", "error");
      return null;
    }
    const safeName = file.name
      .toLowerCase()
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32) || "photo";
    const repoPath = `assets/images/uploads/${prefix}-${safeName}-${Date.now()}.jpg`;

    showToast("Compressing & uploading photo...");
    const { base64 } = await compressImageToBase64(file, prefix === "avatar" ? 400 : 1200);

    await ghRequest(`/repos/${state.owner}/${state.repo}/contents/${repoPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Upload ${prefix} image via School CMS`,
        content: base64,
        branch: state.branch,
      }),
    });

    showToast("Photo uploaded! Click 'Publish Changes' to save it to the site.", "success");
    return repoPath;
  }

  function triggerImageUpload(prefix, onUploaded) {
    if (state.readOnly || !state.token) {
      showToast("Sign in with your GitHub token to upload new photos.", "error");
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
    repoBadge.textContent = `${state.owner}/${state.repo} (${state.branch})`;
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
    state.readOnly = false;
    setDirty(false);
    cmsApp.hidden = true;
    authScreen.hidden = false;
    ghTokenInput.value = "";
  }

  logoutBtn.addEventListener("click", signOut);
  switchToLoginBtn.addEventListener("click", signOut);

  // Sign In with GitHub Token
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.hidden = true;
    loginBtn.disabled = true;
    loginBtn.textContent = "Verifying GitHub access...";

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
      showToast("Signed in to GitHub CMS!", "success");
    } catch (err) {
      authError.textContent = `Could not sign in: ${err.message}`;
      authError.hidden = false;
      state.token = "";
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Sign In & Open CMS →";
    }
  });

  // Read-only preview mode (no token required)
  previewModeBtn.addEventListener("click", async () => {
    authError.hidden = true;
    state.token = "";
    state.readOnly = true;
    state.owner = ghOwnerInput.value.trim() || "VenkateshMano";
    state.repo = ghRepoInput.value.trim() || "VidyaVikas";
    state.branch = ghBranchInput.value.trim() || "main";

    try {
      state.data = await loadLocalContent();
      setDirty(false);
      openDashboard();
    } catch (err) {
      authError.textContent = `Could not load local content: ${err.message}`;
      authError.hidden = false;
    }
  });

  // Auto-restore saved session
  (async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || !saved.token) return;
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
    } catch (_) {
      localStorage.removeItem(STORAGE_KEY);
      state.token = "";
    }
  })();

  window.addEventListener("beforeunload", (e) => {
    if (state.dirty && !state.readOnly) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
})();
