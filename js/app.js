/* ==========================================================================
   ALUMON — Live Tall-Grass World Canvas + Foil Tilt + Dialog Wiring (js/app.js)
   Preview script (NOT committed yet).
   ========================================================================== */

(function () {
  "use strict";

  /* 1. Default to vibrant Pokémon Day Route on first preview unless user toggled */
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("alumon-preview-theme");
  root.setAttribute("data-theme", savedTheme || "day");

  function syncThemeButtons() {
    const isTwilight = root.getAttribute("data-theme") === "twilight";
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(isTwilight));
      const label = btn.querySelector("span");
      if (label) label.textContent = isTwilight ? "Day Route" : "Night Route";
    });
  }

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "twilight" ? "day" : "twilight";
      root.setAttribute("data-theme", next);
      localStorage.setItem("alumon-preview-theme", next);
      syncThemeButtons();
    });
  });
  syncThemeButtons();

  /* 2. Dialog Open / Close Wiring so every page works when previewing */
  document.addEventListener("click", (e) => {
    const openBtn = e.target.closest("[data-dialog-open]");
    if (openBtn) {
      const target = document.getElementById(openBtn.getAttribute("data-dialog-open"));
      if (target && typeof target.showModal === "function") {
        target.showModal();
      }
      return;
    }

    const closeBtn = e.target.closest("[data-dialog-close]");
    if (closeBtn) {
      const target = document.getElementById(closeBtn.getAttribute("data-dialog-close"));
      if (target && typeof target.close === "function") {
        target.close();
      }
      return;
    }

    if (e.target.tagName === "DIALOG" && e.target.open) {
      e.target.close();
    }
  });

  /* 3. Basic AlumonDex Grid / List toggle & Favourite visual feedback */
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-view");
      const group = btn.closest(".view-toggle");
      if (group) {
        group.querySelectorAll("[data-view]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
      }
      const grid = document.getElementById("alumni-cards-grid");
      if (grid && (view === "grid" || view === "list")) {
        grid.setAttribute("data-view", view);
      }
    });
  });

  document.querySelectorAll("[data-action='toggle-favourite']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(next));
      btn.classList.toggle("is-active", next);
    });
  });

  /* 4. Holographic Foil Tilt on .alumni-card */
  document.querySelectorAll(".alumni-card").forEach((card) => {
    if (card.classList.contains("alumni-card--skeleton")) return;
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--bx", `${x * 100}%`);
      card.style.setProperty("--by", `${y * 100}%`);
      card.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 12}deg) rotateY(${(x - 0.5) * 12}deg) translateY(-5px)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  });

  /* 5. Live Animated Tall-Grass Route Canvas (from alumon-world-v2) */
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.id = "alumon-world-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let W = 0;
  let H = 0;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let mouseX = 0.5;
  let time = 0;

  const blades = [];
  const sparkles = [];
  const clouds = [];

  function v(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
  }

  function init() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    blades.length = 0;
    const bladeCount = Math.min(240, Math.floor(W / 6));
    for (let i = 0; i < bladeCount; i++) {
      blades.push({
        x: (i / bladeCount) * W + (Math.random() - 0.5) * 14,
        h: 48 + Math.random() * 88,
        w: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 0.9,
        alpha: 0.65 + Math.random() * 0.35
      });
    }

    sparkles.length = 0;
    for (let i = 0; i < 36; i++) {
      sparkles.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.9,
        r: 1.4 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.2 - Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2
      });
    }

    clouds.length = 0;
    for (let i = 0; i < 5; i++) {
      clouds.push({
        x: Math.random() * W,
        y: 40 + Math.random() * (H * 0.32),
        w: 90 + Math.random() * 80,
        h: 28 + Math.random() * 16,
        speed: 0.14 + Math.random() * 0.16
      });
    }
  }

  function drawHill(baseY, amp, freq, shift, color) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 22) {
      const y = baseY + Math.sin(x * freq + shift) * amp + Math.cos(x * freq * 0.4 - shift) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function draw() {
    time += 0.016;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, v("--world-sky-top"));
    sky.addColorStop(0.58, v("--world-sky-mid"));
    sky.addColorStop(1, v("--world-sky-horizon"));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Drifting clouds
    ctx.fillStyle = v("--world-cloud");
    clouds.forEach((c) => {
      c.x += c.speed;
      if (c.x - c.w > W) c.x = -c.w;
      ctx.globalAlpha = v("--world-is-night") === "1" ? 0.35 : 0.85;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, 999);
      ctx.roundRect(c.x + c.w * 0.2, c.y - c.h * 0.45, c.w * 0.52, c.h * 0.9, 999);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Parallax hills
    const px = (mouseX - 0.5) * 0.5;
    drawHill(H * 0.72, 34, 0.0028, 1.1 + px, v("--world-hill-1"));
    drawHill(H * 0.8, 26, 0.0038, 2.6 + px * 1.4, v("--world-hill-2"));
    drawHill(H * 0.88, 18, 0.0048, 4.0 + px * 1.8, v("--world-hill-3"));

    // Tall grass blades swaying in wind + parting near cursor
    const cursorX = mouseX * W;
    const gDark = v("--world-grass-dark");
    const gMid = v("--world-grass-mid");
    const gTip = v("--world-grass-tip");
    blades.forEach((b) => {
      const dist = (b.x - cursorX) / 140;
      const push = Math.abs(dist) < 1.1 ? Math.sign(dist) * (1.1 - Math.abs(dist)) * 28 : 0;
      const sway = Math.sin(time * b.speed + b.phase) * 11 + push;
      const tipX = b.x + sway;
      const tipY = H + 8 - b.h;
      const grad = ctx.createLinearGradient(b.x, H + 8, tipX, tipY);
      grad.addColorStop(0, gDark);
      grad.addColorStop(0.6, gMid);
      grad.addColorStop(1, gTip);
      ctx.beginPath();
      ctx.moveTo(b.x - b.w, H + 8);
      ctx.quadraticCurveTo(b.x + sway * 0.35, H - b.h * 0.5, tipX, tipY);
      ctx.quadraticCurveTo(b.x + sway * 0.35 + b.w * 0.55, H - b.h * 0.42, b.x + b.w, H + 8);
      ctx.closePath();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = grad;
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Drifting golden sparkles / fireflies
    const spColor = v("--world-sparkle");
    sparkles.forEach((s) => {
      s.x += s.vx + Math.sin(time + s.phase) * 0.25;
      s.y += s.vy;
      if (s.y < -16) {
        s.y = H + 12;
        s.x = Math.random() * W;
      }
      const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.4 + s.phase));
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
      g.addColorStop(0, spColor);
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = pulse * 0.85;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    requestAnimationFrame(draw);
  }

  window.addEventListener("resize", init);
  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX / window.innerWidth;
  });

  init();
  requestAnimationFrame(draw);
})();
