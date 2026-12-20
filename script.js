/* ==========================================================================
   Vidhya Vikas Matric Hr.Sec.School — Interactive Static Site Behaviors
   ========================================================================== */

(() => {
  const header = document.querySelector(".site-header");
  const backToTop = document.getElementById("backToTop");
  const mobileToggle = document.querySelector(".mobile-menu-toggle");
  const mobileDrawer = document.getElementById("mobileDrawer");
  const toastEl = document.getElementById("toast");

  const searchModal = document.getElementById("searchModal");
  const applyModal = document.getElementById("applyModal");
  const videoModal = document.getElementById("videoModal");
  const campusTourVideo = document.getElementById("campusTourVideo");
  const lightboxModal = document.getElementById("lightboxModal");

  const searchInput = document.getElementById("searchInput");
  const searchResults = document.getElementById("searchResults");
  const applyForm = document.getElementById("applyForm");
  const applySuccess = document.getElementById("applySuccess");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxTitle = document.getElementById("lightboxTitle");

  // School admissions WhatsApp number: country code + number, digits only (no +, spaces or dashes).
  let schoolWhatsappNumber = "919442261934";

  const SEARCH_INDEX = [
    { label: "About Our School & Philosophy", section: "About", href: "#about" },
    { label: "Science & Innovation Curriculum", section: "Academics", href: "#academics" },
    { label: "Mathematics & Logic", section: "Academics", href: "#academics" },
    { label: "Arts & Creativity", section: "Academics", href: "#academics" },
    { label: "Languages & Communication", section: "Academics", href: "#academics" },
    { label: "Technology & Robotics", section: "Academics", href: "#academics" },
    { label: "Chemistry, Physics & Biology Labs", section: "Facilities", href: "#facilities" },
    { label: "Central Knowledge Library", section: "Facilities", href: "#facilities" },
    { label: "Computer Science Lab & Smart Classrooms", section: "Facilities", href: "#facilities" },
    { label: "Smart Auditorium & Seminar Hall", section: "Facilities", href: "#facilities" },
    { label: "Admissions Process & Online Application", section: "Admissions", href: "#admissions" },
    { label: "Christmas Celebration 2026 (25 DEC 2026)", section: "Events", href: "#events" },
    { label: "Pongal Celebration 2027 (15 JAN 2027)", section: "Events", href: "#events" },
    { label: "Community Testimonials", section: "Testimonials", href: "#testimonials" },
    { label: "Contact Us — Uthangarai Campus", section: "Contact", href: "#contact" },
  ];

  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (typeof window.animateModalOpen === "function") {
      window.animateModalOpen(modal);
    }
  }

  function closeAllModals() {
    [searchModal, applyModal, videoModal, lightboxModal].forEach((modal) => {
      if (modal) modal.hidden = true;
    });
    if (campusTourVideo) {
      if (campusTourVideo.tagName === "IFRAME") {
        campusTourVideo.src = "about:blank";
      } else if (!campusTourVideo.paused) {
        campusTourVideo.pause();
      }
    }
    document.body.style.overflow = "";
  }

  // Scroll state: header shadow + back-to-top button + active nav link
  const navLinks = Array.from(document.querySelectorAll(".nav-list > li > a.nav-link"));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function handleScroll() {
    const y = window.scrollY;
    if (header) header.classList.toggle("scrolled", y > 24);
    if (backToTop) backToTop.classList.toggle("visible", y > 380);

    let currentId = "#home";
    for (const sec of sections) {
      if (y + 140 >= sec.offsetTop) {
        currentId = `#${sec.id}`;
      }
    }
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === currentId);
    });
  }

  window.addEventListener("scroll", handleScroll, { passive: true });
  handleScroll();

  if (backToTop) {
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Dropdown toggles
  const dropdownItems = Array.from(document.querySelectorAll(".has-dropdown"));
  dropdownItems.forEach((item) => {
    const btn = item.querySelector(".dropdown-toggle");
    if (!btn) return;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !item.classList.contains("open");
      dropdownItems.forEach((other) => {
        other.classList.remove("open");
        const otherBtn = other.querySelector(".dropdown-toggle");
        if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
      });
      if (willOpen) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  document.addEventListener("click", () => {
    dropdownItems.forEach((item) => {
      item.classList.remove("open");
      const btn = item.querySelector(".dropdown-toggle");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  });

  // Mobile drawer
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener("click", () => {
      const isOpen = mobileDrawer.classList.toggle("open");
      mobileToggle.setAttribute("aria-expanded", String(isOpen));
      mobileDrawer.setAttribute("aria-hidden", String(!isOpen));
    });

    mobileDrawer.querySelectorAll("a, button").forEach((el) => {
      el.addEventListener("click", () => {
        mobileDrawer.classList.remove("open");
        mobileToggle.setAttribute("aria-expanded", "false");
        mobileDrawer.setAttribute("aria-hidden", "true");
      });
    });
  }

  // Search modal
  function renderSearchResults(query) {
    if (!searchResults) return;
    const normalized = query.trim().toLowerCase();
    const matches = SEARCH_INDEX.filter(
      (item) =>
        !normalized ||
        item.label.toLowerCase().includes(normalized) ||
        item.section.toLowerCase().includes(normalized)
    ).slice(0, 7);

    if (!matches.length) {
      searchResults.innerHTML = `<li style="padding:10px;color:#506380;font-size:0.88rem;">No matching pages found. Try "Robotics", "Library", or "Sports".</li>`;
      return;
    }

    searchResults.innerHTML = matches
      .map(
        (item) =>
          `<li><a href="${item.href}" data-search-jump><span>${item.label}</span><small style="color:#1668e3;">${item.section}</small></a></li>`
      )
      .join("");

    searchResults.querySelectorAll("[data-search-jump]").forEach((anchor) => {
      anchor.addEventListener("click", () => closeAllModals());
    });
  }

  document.querySelectorAll(".search-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      openModal(searchModal);
      renderSearchResults("");
      setTimeout(() => searchInput && searchInput.focus(), 50);
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
  }

  const searchForm = document.getElementById("searchForm");
  if (searchForm) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const firstLink = searchResults && searchResults.querySelector("a");
      if (firstLink) firstLink.click();
    });
  }

  // Apply modal
  document.querySelectorAll("[data-open-apply]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (applyForm) {
        applyForm.hidden = false;
        applyForm.reset();
      }
      if (applySuccess) applySuccess.hidden = true;
      openModal(applyModal);
    });
  });

  if (applyForm) {
    applyForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(applyForm);
      const field = (name) => String(data.get(name) || "").trim() || "-";

      const message = [
        "*New Admission Enquiry - Vidhya Vikas Matric Hr.Sec.School*",
        "",
        `*Student Name:* ${field("studentName")}`,
        `*Grade Applying For:* ${field("grade")}`,
        `*Parent / Guardian:* ${field("parentName")}`,
        `*Phone:* ${field("phone")}`,
        `*Email:* ${field("email")}`,
        `*Questions / Tour Date:* ${field("notes")}`,
      ].join("\n");

      // Free click-to-chat link: opens WhatsApp (app on mobile, WhatsApp Web on desktop)
      // with the enquiry pre-filled. The parent taps Send to deliver it.
      const waUrl = `https://wa.me/${schoolWhatsappNumber}?text=${encodeURIComponent(message)}`;
      const waRetryLink = document.getElementById("waRetryLink");
      if (waRetryLink) waRetryLink.href = waUrl;
      window.open(waUrl, "_blank", "noopener");

      applyForm.hidden = true;
      if (applySuccess) applySuccess.hidden = false;
    });
  }

  // Video modal
  document.querySelectorAll("[data-open-video]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (campusTourVideo && campusTourVideo.tagName === "IFRAME" && campusTourVideo.dataset.src) {
        campusTourVideo.src = campusTourVideo.dataset.src;
      }
      openModal(videoModal);
    });
  });

  // Lightbox for facilities & gallery
  function openLightbox(src, title) {
    if (!lightboxModal || !lightboxImage) return;
    lightboxImage.src = src;
    lightboxImage.alt = title || "Campus Showcase";
    if (lightboxTitle) lightboxTitle.textContent = title || "Campus Showcase";
    openModal(lightboxModal);
  }

  document.querySelectorAll("[data-lightbox-src]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (card.dataset.carouselSuppressClick === "1") {
        e.preventDefault();
        return;
      }
      const pos = card.dataset.slidePos;
      if (pos && pos !== "active") return;
      openLightbox(card.dataset.lightboxSrc, card.dataset.lightboxTitle);
    });
  });

  const viewGalleryBtn = document.querySelector("[data-open-gallery-first]");
  if (viewGalleryBtn) {
    viewGalleryBtn.addEventListener("click", () => {
      const active = document.querySelector('.gallery-card[data-slide-pos="active"][data-lightbox-src]');
      const first = active || document.querySelector(".gallery-card[data-lightbox-src]");
      if (first) openLightbox(first.dataset.lightboxSrc, first.dataset.lightboxTitle);
    });
  }

  // Duplicate feature strip items for seamless mobile infinite marquee
  const featureStrip = document.querySelector(".feature-strip");
  if (featureStrip && !featureStrip.querySelector(".feature-clone")) {
    const originals = Array.from(featureStrip.querySelectorAll(".feature-item"));
    originals.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.classList.add("feature-clone");
      clone.setAttribute("aria-hidden", "true");
      featureStrip.appendChild(clone);
    });
  }

  // Mobile animated coverflow carousel for Facilities & Gallery
  const mobileMediaQuery = window.matchMedia("(max-width: 820px)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function isAnyModalOpen() {
    return [searchModal, applyModal, videoModal, lightboxModal].some((m) => m && !m.hidden);
  }

  function createMobilePhotoCarousel({ track, cardSelector, prevBtn, nextBtn, dotsContainer, intervalMs = 3200 }) {
    if (!track) return null;
    const cards = Array.from(track.querySelectorAll(cardSelector));
    if (cards.length < 2) return null;

    let activeIndex = 0;
    let timer = null;
    let inView = false;
    let isTouching = false;
    let dots = [];

    if (dotsContainer) {
      dotsContainer.innerHTML = "";
      dots = cards.map((card, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "carousel-dot";
        const cardLabel =
          card.dataset.lightboxTitle ||
          (card.querySelector("h3") ? card.querySelector("h3").textContent.replace(/\s+/g, " ").trim() : "");
        dot.setAttribute("aria-label", `Show item ${i + 1}${cardLabel ? `: ${cardLabel}` : ""}`);
        dot.addEventListener("click", () => {
          goTo(i);
          restartAutoplay();
        });
        dotsContainer.appendChild(dot);
        return dot;
      });
    }

    function computePos(i) {
      const n = cards.length;
      const diff = (i - activeIndex + n) % n;
      if (diff === 0) return "active";
      if (diff === 1) return "next";
      if (diff === n - 1) return "prev";
      return diff <= Math.floor(n / 2) ? "hidden-right" : "hidden-left";
    }

    function render() {
      if (!mobileMediaQuery.matches) {
        cards.forEach((c) => c.removeAttribute("data-slide-pos"));
        return;
      }
      cards.forEach((card, i) => {
        card.dataset.slidePos = computePos(i);
      });
      dots.forEach((dot, i) => {
        const active = i === activeIndex;
        dot.classList.toggle("is-active", active);
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }

    function goTo(index) {
      const n = cards.length;
      activeIndex = ((index % n) + n) % n;
      render();
    }

    function next() {
      goTo(activeIndex + 1);
    }

    function prev() {
      goTo(activeIndex - 1);
    }

    function stopAutoplay() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function startAutoplay() {
      stopAutoplay();
      if (!mobileMediaQuery.matches || reducedMotionQuery.matches || !inView || isTouching) return;
      timer = setInterval(() => {
        if (!isAnyModalOpen() && !document.hidden) {
          next();
        }
      }, intervalMs);
    }

    function restartAutoplay() {
      stopAutoplay();
      startAutoplay();
    }

    // Clicking a peeking prev/next card smoothly slides it to center
    cards.forEach((card, i) => {
      card.addEventListener("click", () => {
        if (!mobileMediaQuery.matches) return;
        const pos = card.dataset.slidePos;
        if (pos === "next" || pos === "prev") {
          goTo(i);
          restartAutoplay();
        }
      });
    });

    // Touch swipe support
    let touchStartX = 0;
    let touchStartY = 0;
    let swipeHandled = false;

    track.addEventListener(
      "touchstart",
      (e) => {
        if (!mobileMediaQuery.matches || e.touches.length !== 1) return;
        isTouching = true;
        swipeHandled = false;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        stopAutoplay();
      },
      { passive: true }
    );

    track.addEventListener(
      "touchend",
      (e) => {
        if (!mobileMediaQuery.matches) return;
        isTouching = false;
        const touch = e.changedTouches && e.changedTouches[0];
        if (touch) {
          const dx = touch.clientX - touchStartX;
          const dy = touch.clientY - touchStartY;
          if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.1) {
            swipeHandled = true;
            if (dx < 0) next();
            else prev();
            cards.forEach((c) => (c.dataset.carouselSuppressClick = "1"));
            setTimeout(() => cards.forEach((c) => delete c.dataset.carouselSuppressClick), 280);
          }
        }
        restartAutoplay();
      },
      { passive: true }
    );

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (!mobileMediaQuery.matches) return;
        prev();
        restartAutoplay();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (!mobileMediaQuery.matches) return;
        next();
        restartAutoplay();
      });
    }

    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          inView = entries.some((entry) => entry.isIntersecting);
          if (inView) startAutoplay();
          else stopAutoplay();
        },
        { threshold: 0.2 }
      );
      obs.observe(track);
    } else {
      inView = true;
    }

    const handleBreakpointChange = () => {
      render();
      if (mobileMediaQuery.matches) startAutoplay();
      else stopAutoplay();
    };

    if (typeof mobileMediaQuery.addEventListener === "function") {
      mobileMediaQuery.addEventListener("change", handleBreakpointChange);
    } else if (typeof mobileMediaQuery.addListener === "function") {
      mobileMediaQuery.addListener(handleBreakpointChange);
    }

    render();
    startAutoplay();

    return { next, prev, goTo, render };
  }

  // Curriculum mobile animated swiper
  createMobilePhotoCarousel({
    track: document.getElementById("curriculumTrack"),
    cardSelector: ".curriculum-card",
    prevBtn: document.getElementById("curriculumPrev"),
    nextBtn: document.getElementById("curriculumNext"),
    dotsContainer: document.getElementById("curriculumDots"),
    intervalMs: 3200,
  });

  // Facilities mobile carousel
  createMobilePhotoCarousel({
    track: document.getElementById("facilitiesTrack"),
    cardSelector: ".facility-card",
    prevBtn: document.getElementById("facilitiesPrev"),
    nextBtn: document.getElementById("facilitiesNext"),
    dotsContainer: document.getElementById("facilitiesDots"),
    intervalMs: 3400,
  });

  // Gallery carousel (desktop grid shift + mobile animated coverflow)
  const galleryTrack = document.getElementById("galleryTrack");
  const galleryPrev = document.getElementById("galleryPrev");
  const galleryNext = document.getElementById("galleryNext");
  let highlightedIndex = 0;

  createMobilePhotoCarousel({
    track: galleryTrack,
    cardSelector: ".gallery-card",
    prevBtn: galleryPrev,
    nextBtn: galleryNext,
    dotsContainer: document.getElementById("galleryDots"),
    intervalMs: 3100,
  });

  function highlightGalleryCard(index) {
    if (!galleryTrack) return;
    const cards = Array.from(galleryTrack.querySelectorAll(".gallery-card"));
    if (!cards.length) return;
    cards.forEach((c) => c.classList.remove("is-highlighted"));
    cards[index % cards.length].classList.add("is-highlighted");
  }

  if (galleryPrev && galleryTrack) {
    galleryPrev.addEventListener("click", () => {
      if (mobileMediaQuery.matches) return;
      const last = galleryTrack.lastElementChild;
      if (last) galleryTrack.prepend(last);
      highlightedIndex = 0;
      highlightGalleryCard(highlightedIndex);
      if (typeof window.animateGalleryCycle === "function") window.animateGalleryCycle(-1);
    });
  }

  if (galleryNext && galleryTrack) {
    galleryNext.addEventListener("click", () => {
      if (mobileMediaQuery.matches) return;
      const first = galleryTrack.firstElementChild;
      if (first) galleryTrack.append(first);
      highlightedIndex = 0;
      highlightGalleryCard(highlightedIndex);
      if (typeof window.animateGalleryCycle === "function") window.animateGalleryCycle(1);
    });
  }

  // Modal close handlers
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeAllModals);
  });

  [searchModal, applyModal, videoModal, lightboxModal].forEach((modal) => {
    if (!modal) return;
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeAllModals();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllModals();
  });

  // Toast triggers
  document.querySelectorAll("[data-toast]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (el.getAttribute("href") === "#contact" || el.getAttribute("href") === "#events") {
        e.preventDefault();
      }
      showToast(el.dataset.toast);
    });
  });

  // Animated count-up for stats banner
  const statValues = Array.from(document.querySelectorAll(".stat-value[data-target]"));
  let statsAnimated = false;

  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;

    statValues.forEach((el) => {
      const target = Number(el.dataset.target);
      const suffix = el.dataset.suffix || "";
      const duration = 1100;
      const start = performance.now();

      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(target * eased);
        el.textContent = `${current.toLocaleString("en-US")}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  const statsBanner = document.querySelector(".stats-banner");
  if (statsBanner && "IntersectionObserver" in window && typeof gsap === "undefined") {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          animateStats();
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(statsBanner);
  }

  // Hydrate editable content from CMS data file (data/content.json)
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

  function applyCmsContent(cms) {
    if (!cms || typeof cms !== "object") return;

    // Hero
    if (cms.hero) {
      const pill = document.querySelector(".welcome-pill");
      if (pill && cms.hero.welcomePill) pill.textContent = cms.hero.welcomePill;

      const h1 = document.querySelector(".hero-left h1");
      if (h1 && (cms.hero.headlineLine1 || cms.hero.headlineLine2)) {
        h1.textContent = "";
        h1.appendChild(document.createTextNode(cms.hero.headlineLine1 || ""));
        if (cms.hero.headlineLine2) {
          h1.appendChild(document.createElement("br"));
          h1.appendChild(document.createTextNode(cms.hero.headlineLine2));
        }
      }

      const sub = document.querySelector(".hero-subtitle");
      if (sub && cms.hero.subtitle) sub.textContent = cms.hero.subtitle;

      const badgeText = document.querySelector(".hero-floating-badge > span:last-child");
      if (badgeText && (cms.hero.badgeLine1 || cms.hero.badgeLine2)) {
        badgeText.textContent = "";
        badgeText.appendChild(document.createTextNode(cms.hero.badgeLine1 || ""));
        if (cms.hero.badgeLine2) {
          badgeText.appendChild(document.createElement("br"));
          const strong = document.createElement("strong");
          strong.textContent = cms.hero.badgeLine2;
          badgeText.appendChild(strong);
        }
      }
    }

    // School / Admissions label
    if (cms.school && cms.school.admissionsLabel) {
      const eyebrow = document.querySelector("#applyModal .modal-eyebrow");
      if (eyebrow) eyebrow.textContent = cms.school.admissionsLabel;
    }

    // About
    if (cms.about) {
      const aboutH2 = document.querySelector("#about .about-copy h2");
      const aboutP = document.querySelector("#about .about-copy p");
      if (aboutH2 && cms.about.heading) aboutH2.textContent = cms.about.heading;
      if (aboutP && cms.about.description) aboutP.textContent = cms.about.description;
    }

    // Video
    if (cms.video) {
      const titleEl = document.getElementById("videoModalTitle");
      if (titleEl && cms.video.title) titleEl.textContent = cms.video.title;
      const ytId = extractYouTubeId(cms.video.youtubeUrl);
      if (campusTourVideo && ytId) {
        campusTourVideo.dataset.src = `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;
        if (cms.video.title) campusTourVideo.title = cms.video.title;
      }
    }

    // Stats
    if (Array.isArray(cms.stats)) {
      const items = document.querySelectorAll(".stats-grid .stat-item");
      cms.stats.forEach((stat, idx) => {
        const item = items[idx];
        if (!item) return;
        const valEl = item.querySelector(".stat-value");
        const labelEl = item.querySelector(".stat-label");
        if (valEl && typeof stat.target === "number") {
          const suffix = stat.suffix || "";
          valEl.dataset.target = String(stat.target);
          valEl.dataset.suffix = suffix;
          valEl.textContent = `${stat.target.toLocaleString("en-US")}${suffix}`;
        }
        if (labelEl && stat.label) labelEl.textContent = stat.label;
      });
    }

    // Events
    if (Array.isArray(cms.events) && cms.events.length) {
      const eventsGrid = document.querySelector("#events .events-grid");
      if (eventsGrid) {
        eventsGrid.textContent = "";
        eventsGrid.dataset.count = String(cms.events.length >= 3 ? 3 : cms.events.length);
        cms.events.forEach((ev) => {
          const article = document.createElement("article");
          article.className = "event-card";

          const thumb = document.createElement("div");
          thumb.className = "event-thumb";
          const img = document.createElement("img");
          img.src = ev.image || "assets/images/event-pongal-2027.jpg";
          img.alt = ev.alt || ev.title || "School event";
          img.loading = "lazy";
          img.decoding = "async";
          thumb.appendChild(img);

          const badge = document.createElement("div");
          badge.className = "date-badge";
          const strong = document.createElement("strong");
          strong.textContent = ev.day || "";
          const span = document.createElement("span");
          span.textContent = ev.monthYear || "";
          badge.appendChild(strong);
          badge.appendChild(span);
          thumb.appendChild(badge);

          const body = document.createElement("div");
          body.className = "event-body";
          const h3 = document.createElement("h3");
          h3.textContent = ev.title || "";
          const meta = document.createElement("p");
          meta.className = "event-meta";
          meta.textContent = ev.meta || "";
          body.appendChild(h3);
          body.appendChild(meta);

          article.appendChild(thumb);
          article.appendChild(body);
          eventsGrid.appendChild(article);
        });

        // Refresh Events entries inside SEARCH_INDEX
        for (let i = SEARCH_INDEX.length - 1; i >= 0; i--) {
          if (SEARCH_INDEX[i].section === "Events") SEARCH_INDEX.splice(i, 1);
        }
        cms.events.forEach((ev) => {
          SEARCH_INDEX.push({
            label: `${ev.title} (${ev.day} ${ev.monthYear})`,
            section: "Events",
            href: "#events",
          });
        });
      }
    }

    // Testimonials
    if (Array.isArray(cms.testimonials) && cms.testimonials.length) {
      const grid = document.querySelector("#testimonials .testimonials-grid");
      if (grid) {
        grid.textContent = "";
        cms.testimonials.forEach((t) => {
          const card = document.createElement("article");
          card.className = "testimonial-card";

          const img = document.createElement("img");
          img.className = "avatar";
          img.src = t.avatar || "assets/images/avatar-priya.svg";
          img.alt = `${t.name || "Community Member"}, ${t.role || ""}`.trim();
          img.loading = "lazy";
          img.decoding = "async";

          const content = document.createElement("div");
          content.className = "testimonial-content";

          const quote = document.createElement("p");
          quote.className = "quote";
          const rawQuote = String(t.quote || "").replace(/^["“]|["”]$/g, "");
          quote.textContent = `"${rawQuote}"`;

          const meta = document.createElement("div");
          meta.className = "author-meta";
          const strong = document.createElement("strong");
          strong.textContent = t.name || "";
          const role = document.createElement("span");
          role.textContent = t.role || "";
          meta.appendChild(strong);
          meta.appendChild(role);

          const starsCount = Math.min(5, Math.max(1, Number(t.stars) || 5));
          const stars = document.createElement("div");
          stars.className = "stars";
          stars.setAttribute("aria-label", `${starsCount} out of 5 stars`);
          stars.textContent = "★".repeat(starsCount);

          content.appendChild(quote);
          content.appendChild(meta);
          content.appendChild(stars);

          card.appendChild(img);
          card.appendChild(content);
          grid.appendChild(card);
        });
      }
    }

    // Contact
    if (cms.contact) {
      const phoneLink = document.querySelector('#contact .contact-list a[href^="tel:"]');
      if (phoneLink && cms.contact.phoneDisplay) {
        phoneLink.textContent = cms.contact.phoneDisplay;
        if (cms.contact.phoneTel) phoneLink.href = `tel:${cms.contact.phoneTel}`;
      }

      const emailLink = document.querySelector('#contact .contact-list a[href^="mailto:"]');
      if (emailLink && cms.contact.email) {
        emailLink.textContent = cms.contact.email;
        emailLink.href = `mailto:${cms.contact.email}`;
      }

      const addrSpan = document.querySelector("#contact .contact-list li:last-child span:last-child");
      if (addrSpan && (cms.contact.addressLine1 || cms.contact.addressLine2)) {
        addrSpan.textContent = "";
        addrSpan.appendChild(document.createTextNode(cms.contact.addressLine1 || ""));
        if (cms.contact.addressLine2) {
          addrSpan.appendChild(document.createElement("br"));
          addrSpan.appendChild(document.createTextNode(cms.contact.addressLine2));
        }
      }

      if (cms.contact.whatsappNumber) {
        const cleanDigits = String(cms.contact.whatsappNumber).replace(/\D/g, "");
        if (cleanDigits) {
          schoolWhatsappNumber = cleanDigits;
          const waRetryLink = document.getElementById("waRetryLink");
          if (waRetryLink) waRetryLink.href = `https://wa.me/${cleanDigits}`;
        }
      }
    }

    // Social Links
    if (cms.social) {
      const map = [
        ["Facebook", cms.social.facebook],
        ["YouTube", cms.social.youtube],
        ["Instagram", cms.social.instagram],
        ["LinkedIn", cms.social.linkedin],
      ];
      map.forEach(([label, url]) => {
        const link = document.querySelector(`#contact .social-links a[aria-label="${label}"]`);
        if (!link) return;
        const clean = String(url || "").trim();
        if (clean && /^https?:\/\//i.test(clean)) {
          link.href = clean;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        } else {
          link.href = "#contact";
          link.removeAttribute("target");
          link.removeAttribute("rel");
        }
      });
    }
  }

  fetch("data/content.json", { cache: "no-cache" })
    .then((res) => (res.ok ? res.json() : null))
    .then((cms) => applyCmsContent(cms))
    .catch(() => {
      // Fall back silently to static HTML content when offline or opened via file://
    });
})();
