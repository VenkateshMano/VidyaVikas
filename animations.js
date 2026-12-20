/* ==========================================================================
   Vidhya Vikas Matric Hr.Sec.School — GSAP + ScrollTrigger Animations
   ========================================================================== */

(() => {
  if (typeof gsap === "undefined") return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  if (typeof ScrollTrigger !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
  }

  // Expose modal entrance animation for script.js
  window.animateModalOpen = (modal) => {
    const card = modal && modal.querySelector(".modal-card");
    if (!card) return;
    gsap.fromTo(
      card,
      { opacity: 0, y: 22, scale: 0.93 },
      { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.45)", clearProps: "transform" }
    );
  };

  // Expose gallery rotation animation for script.js
  window.animateGalleryCycle = (direction) => {
    const visibleCards = document.querySelectorAll(".gallery-card:nth-child(-n+4)");
    if (!visibleCards.length) return;
    gsap.fromTo(
      visibleCards,
      { opacity: 0.35, x: direction > 0 ? 28 : -28, scale: 0.96 },
      {
        opacity: 1,
        x: 0,
        scale: 1,
        duration: 0.42,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform,opacity",
      }
    );
  };

  // 1. Header Scroll Progress Bar
  const progressBar = document.getElementById("scrollProgress");
  if (progressBar && typeof ScrollTrigger !== "undefined") {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: "none",
      scrollTrigger: {
        trigger: document.documentElement,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.25,
      },
    });
  }

  // 2. Hero Entrance Choreography
  const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });

  heroTl
    .from(".site-header", { y: -22, opacity: 0, duration: 0.55, clearProps: "transform,opacity" })
    .from(".welcome-pill", { y: 20, opacity: 0, scale: 0.94, duration: 0.5, clearProps: "transform,opacity" }, "-=0.25")
    .from(".hero-left h1", { y: 34, opacity: 0, duration: 0.65, clearProps: "transform,opacity" }, "-=0.3")
    .from(".hero-subtitle", { y: 22, opacity: 0, duration: 0.55, clearProps: "transform,opacity" }, "-=0.38")
    .from(
      ".hero-cta-group .btn",
      { y: 18, opacity: 0, scale: 0.94, duration: 0.45, stagger: 0.1, clearProps: "transform,opacity" },
      "-=0.35"
    )
    .from(
      ".hero-floating-badge",
      { x: 40, opacity: 0, duration: 0.6, ease: "back.out(1.4)", clearProps: "transform,opacity" },
      "-=0.4"
    );
  if (!window.matchMedia("(max-width: 820px)").matches) {
    heroTl
      .from(
        ".feature-strip",
        { y: 38, opacity: 0, duration: 0.65, clearProps: "transform,opacity" },
        "-=0.38"
      )
      .from(
        ".feature-item",
        { y: 18, opacity: 0, scale: 0.9, duration: 0.45, stagger: 0.07, ease: "back.out(1.5)", clearProps: "transform,opacity" },
        "-=0.4"
      );
  }

  // Ambient float on Hero floating badge (desktop only)
  if (!window.matchMedia("(max-width: 820px)").matches) {
    gsap.to(".hero-floating-badge", {
      y: -7,
      duration: 2.6,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: 1.4,
    });
  }

  // 3. Hero Image Parallax on Scroll (desktop only)
  if (typeof ScrollTrigger !== "undefined" && !window.matchMedia("(max-width: 820px)").matches) {
    gsap.fromTo(
      ".hero-media img",
      { scale: 1, yPercent: 0 },
      {
        scale: 1.05,
        yPercent: 6,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: 0.8,
        },
      }
    );
  }

  // Helper for ScrollTrigger section reveals
  function revealOnScroll(targets, fromVars, triggerEl, stagger = 0.1, delay = 0) {
    if (!document.querySelector(triggerEl)) return;
    gsap.from(targets, {
      ...fromVars,
      duration: fromVars.duration || 0.7,
      stagger,
      delay,
      ease: fromVars.ease || "power3.out",
      clearProps: "transform,opacity",
      scrollTrigger: {
        trigger: triggerEl,
        start: "top 88%",
        once: true,
      },
    });
  }

  if (typeof ScrollTrigger !== "undefined") {
    // 4. About Section
    revealOnScroll(".about-video-card", { x: -42, scale: 0.94, opacity: 0, duration: 0.8 }, ".about-section", 0);
    revealOnScroll(".about-copy > *", { y: 26, opacity: 0 }, ".about-copy", 0.1);
    revealOnScroll(".pillar-row", { x: 34, opacity: 0, duration: 0.55 }, ".about-pillars", 0.1);

    // Subtle organic blob float + parallax
    gsap.to(".blob-top", { y: -10, rotation: -12, duration: 3.4, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.to(".blob-left", { y: 12, rotation: 22, duration: 4.1, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.to(".video-play-btn", { scale: 1.07, duration: 1.5, repeat: -1, yoyo: true, ease: "sine.inOut" });

    // 5. Academics Section — 3D card rise on desktop, container reveal on mobile swiper
    revealOnScroll(".academics-section .section-intro > *", { y: 26, opacity: 0 }, ".academics-section", 0.09);
    if (window.matchMedia("(max-width: 820px)").matches) {
      revealOnScroll(".curriculum-showcase", { y: 28, opacity: 0, duration: 0.65 }, ".academics-section", 0);
    } else {
      revealOnScroll(
        ".curriculum-card",
        { y: 46, rotationX: 16, scale: 0.92, opacity: 0, duration: 0.72, ease: "back.out(1.4)" },
        ".curriculum-grid",
        0.08
      );
    }

    // 6. Facilities Section — staggered grid wave on desktop, container reveal on mobile carousel
    revealOnScroll(".facilities-section .section-intro > *", { y: 26, opacity: 0 }, ".facilities-section", 0.09);
    if (window.matchMedia("(max-width: 820px)").matches) {
      revealOnScroll(".facilities-showcase", { y: 28, opacity: 0, duration: 0.65 }, ".facilities-section", 0);
    } else {
      revealOnScroll(
        ".facility-card",
        { y: 38, scale: 0.9, opacity: 0, duration: 0.65 },
        ".facilities-grid",
        { amount: 0.42, from: "start" }
      );
    }

    // 7. Stats Banner — staggered reveal + GSAP count-up + ambient glows
    revealOnScroll(
      ".stat-item",
      { y: 30, scale: 0.88, opacity: 0, duration: 0.65, ease: "back.out(1.4)" },
      ".stats-banner",
      0.1
    );
    revealOnScroll(".stats-tagline", { x: 42, opacity: 0, duration: 0.85 }, ".stats-banner", 0, 0.2);

    gsap.to(".stats-glow-left", { x: 36, y: 18, scale: 1.15, duration: 5.5, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.to(".stats-glow-right", { x: -32, y: -16, scale: 1.18, duration: 6.2, repeat: -1, yoyo: true, ease: "sine.inOut" });

    // GSAP elastic count-up for stats
    const statEls = document.querySelectorAll(".stat-value[data-target]");
    if (statEls.length) {
      ScrollTrigger.create({
        trigger: ".stats-banner",
        start: "top 86%",
        once: true,
        onEnter: () => {
          statEls.forEach((el, idx) => {
            const target = Number(el.dataset.target) || 0;
            const suffix = el.dataset.suffix || "";
            const obj = { val: 0 };
            gsap.to(obj, {
              val: target,
              duration: 1.65,
              delay: idx * 0.1,
              ease: "power2.out",
              onUpdate: () => {
                el.textContent = `${Math.round(obj.val).toLocaleString("en-US")}${suffix}`;
              },
            });
          });
        },
      });
    }

    // 8. Admissions Section
    revealOnScroll(".admissions-photo", { x: -36, scale: 0.94, opacity: 0, duration: 0.75 }, ".admissions-section", 0);
    revealOnScroll(".admissions-copy > *", { y: 26, opacity: 0 }, ".admissions-copy", 0.09);
    revealOnScroll(
      ".step-card",
      { y: 36, scale: 0.9, opacity: 0, duration: 0.6, ease: "back.out(1.5)" },
      ".admission-steps",
      0.12
    );

    // 9. Events & News
    revealOnScroll(".events-section .section-intro > *", { y: 26, opacity: 0 }, ".events-section", 0.09);
    revealOnScroll(".event-card", { y: 38, opacity: 0, duration: 0.68 }, ".events-grid", 0.12);

    // 10. Our Gallery
    revealOnScroll(".gallery-section .section-intro > *", { y: 26, opacity: 0 }, ".gallery-section", 0.09);
    if (window.matchMedia("(max-width: 820px)").matches) {
      revealOnScroll(".gallery-showcase", { y: 28, opacity: 0, duration: 0.65 }, ".gallery-section", 0);
    } else {
      revealOnScroll(".gallery-card:nth-child(-n+4)", { y: 32, scale: 0.92, opacity: 0, duration: 0.6 }, ".gallery-track", 0.09);
    }

    // 11. Testimonials
    revealOnScroll(".testimonials-section .section-intro > *", { y: 26, opacity: 0 }, ".testimonials-section", 0.09);
    revealOnScroll(".testimonial-card", { y: 34, scale: 0.94, opacity: 0, duration: 0.65 }, ".testimonials-grid", 0.12);

    // 12. Footer columns
    revealOnScroll(".footer-grid > *", { y: 24, opacity: 0, duration: 0.55 }, ".site-footer", 0.08);
  }

  // 13. Interactive 3D Mouse Tilt on Curriculum Cards (desktop only)
  if (!window.matchMedia("(max-width: 820px)").matches) {
    document.querySelectorAll(".curriculum-card").forEach((card) => {
      const thumbImg = card.querySelector(".curriculum-thumb img");
      const rotX = gsap.quickTo(card, "rotationX", { duration: 0.35, ease: "power2.out" });
      const rotY = gsap.quickTo(card, "rotationY", { duration: 0.35, ease: "power2.out" });

      card.addEventListener("mousemove", (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        rotX(-py * 12);
        rotY(px * 12);
        if (thumbImg) gsap.to(thumbImg, { scale: 1.08, duration: 0.3, ease: "power2.out" });
      });

      card.addEventListener("mouseleave", () => {
        rotX(0);
        rotY(0);
        if (thumbImg) gsap.to(thumbImg, { scale: 1, duration: 0.35, ease: "power2.out" });
      });
    });
  }

  // 14. Subtle Magnetic Hover on Primary Buttons
  document.querySelectorAll(".btn-primary").forEach((btn) => {
    const moveX = gsap.quickTo(btn, "x", { duration: 0.3, ease: "power2.out" });
    const moveY = gsap.quickTo(btn, "y", { duration: 0.3, ease: "power2.out" });

    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      moveX(dx);
      moveY(dy);
    });

    btn.addEventListener("mouseleave", () => {
      moveX(0);
      moveY(0);
    });
  });

  // Refresh ScrollTrigger positions once fonts & images finish loading
  window.addEventListener("load", () => {
    if (typeof ScrollTrigger !== "undefined") {
      ScrollTrigger.refresh();
    }
  });
})();
