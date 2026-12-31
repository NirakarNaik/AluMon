/**
 * ALUMON — Application Entry Point (js/app.js)
 *
 * Detects the current page via body[data-page], initializes shared data and
 * dialog controls, and dynamically loads only the modules needed by that page.
 */

import { initData, getDataNotice, getAllAlumni } from "./data.js";
import { getStoredTheme, saveStoredTheme } from "./storage.js";
import { setText, showNotice } from "./utils.js";

/**
 * Maps user-facing theme names ("light" | "dark") to the CSS theme attribute.
 * CSS default (:root) is Day Route (light/bright), and [data-theme="twilight"]
 * is the dark/night palette.
 */
function resolveCssTheme(value) {
  if (value === "dark" || value === "twilight") return "twilight";
  return "day";
}

function resolveThemeOption(cssTheme) {
  return cssTheme === "twilight" ? "dark" : "light";
}

function applyInitialTheme() {
  const root = document.documentElement;
  const saved = getStoredTheme();
  const cssTheme = saved ? resolveCssTheme(saved) : "day";
  root.setAttribute("data-theme", cssTheme);

  const syncButtons = () => {
    const isDark = root.getAttribute("data-theme") === "twilight";
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(isDark));
      const label = btn.querySelector("span");
      if (label) label.textContent = isDark ? "Day Route" : "Night Route";
    });
    const select = document.getElementById("settings-theme-select");
    if (select) select.value = resolveThemeOption(root.getAttribute("data-theme"));
  };

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "twilight" ? "day" : "twilight";
      root.setAttribute("data-theme", next);
      saveStoredTheme(resolveThemeOption(next));
      syncButtons();
    });
  });

  const settingsForm = document.getElementById("settings-form");
  if (settingsForm) {
    settingsForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const select = document.getElementById("settings-theme-select");
      if (select) {
        const nextCss = resolveCssTheme(select.value);
        root.setAttribute("data-theme", nextCss);
        saveStoredTheme(resolveThemeOption(nextCss));
        syncButtons();
      }
      const collegeInput = document.getElementById("settings-college-input");
      if (collegeInput && collegeInput.value.trim()) {
        document.querySelectorAll(".sidebar__college-name").forEach((el) => {
          el.textContent = collegeInput.value.trim();
        });
      }
      closeDialog("settings-dialog");
      showNotice("Preferences saved.", "success");
    });
  }

  syncButtons();
}

/* --------------------------------------------------------------------------
 * Shared Accessible Dialog Helpers
 * -------------------------------------------------------------------------- */

export function openDialog(dialogId) {
  const dialog = typeof dialogId === "string" ? document.getElementById(dialogId) : dialogId;
  if (!dialog || typeof dialog.showModal !== "function") return false;
  if (!dialog.open) dialog.showModal();
  if (dialog.id === "mobile-nav-dialog") {
    const trigger = document.getElementById("mobile-menu-open-btn");
    if (trigger) trigger.setAttribute("aria-expanded", "true");
  }
  return true;
}

export function closeDialog(dialogId) {
  const dialog = typeof dialogId === "string" ? document.getElementById(dialogId) : dialogId;
  if (!dialog || typeof dialog.close !== "function") return false;
  if (dialog.open) dialog.close();
  return true;
}

function wireSharedDialogs() {
  document.addEventListener("click", (event) => {
    const openBtn = event.target.closest("[data-dialog-open]");
    if (openBtn) {
      const targetId = openBtn.getAttribute("data-dialog-open");
      if (targetId) openDialog(targetId);
      return;
    }

    const closeBtn = event.target.closest("[data-dialog-close]");
    if (closeBtn) {
      const targetId = closeBtn.getAttribute("data-dialog-close");
      if (targetId) closeDialog(targetId);
      return;
    }

    // Close dialog when clicking outside its visible box (on the backdrop).
    if (event.target instanceof HTMLDialogElement && event.target.open) {
      const rect = event.target.getBoundingClientRect();
      const clickedOutside =
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom;
      if (clickedOutside) {
        event.target.close();
      }
    }
  });

  // Keep mobile menu trigger aria-expanded in sync (including Escape key close).
  const mobileDialog = document.getElementById("mobile-nav-dialog");
  const mobileBtn = document.getElementById("mobile-menu-open-btn");
  if (mobileDialog && mobileBtn) {
    mobileDialog.addEventListener("close", () => {
      mobileBtn.setAttribute("aria-expanded", "false");
    });
  }
}

/* --------------------------------------------------------------------------
 * Shared Card Foil Tilt (delegated, respects prefers-reduced-motion)
 * -------------------------------------------------------------------------- */

function wireCardTilt(page) {
  if (page === "admin") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let activeCard = null;

  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest(".alumni-card");
    if (activeCard && activeCard !== card) {
      activeCard.style.transform = "";
      activeCard = null;
    }
    if (!card || card.classList.contains("alumni-card--skeleton")) return;

    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty("--bx", `${x * 100}%`);
    card.style.setProperty("--by", `${y * 100}%`);
    card.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 10}deg) translateY(-4px)`;
    activeCard = card;
  });

  document.addEventListener("pointerleave", () => {
    if (activeCard) {
      activeCard.style.transform = "";
      activeCard = null;
    }
  });
}

/* --------------------------------------------------------------------------
 * Ambient Tall-Grass Route Background (paused when hidden or reduced motion)
 * Note: Calm admin pages skip the animated background.
 * -------------------------------------------------------------------------- */

function initAmbientCanvas(page) {
  if (page === "admin") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.id = "alumon-world-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const root = document.documentElement;
  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mouseX = 0.5;
  let time = 0;
  let rafId = null;

  const blades = [];
  const sparkles = [];
  const clouds = [];

  const getVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

  function setupScene() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    blades.length = 0;
    const bladeCount = Math.min(200, Math.floor(width / 7));
    for (let i = 0; i < bladeCount; i += 1) {
      blades.push({
        x: (i / bladeCount) * width + (Math.random() - 0.5) * 14,
        h: 44 + Math.random() * 82,
        w: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 0.85,
        alpha: 0.65 + Math.random() * 0.35
      });
    }

    sparkles.length = 0;
    for (let i = 0; i < 30; i += 1) {
      sparkles.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.9,
        r: 1.4 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -0.18 - Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2
      });
    }

    clouds.length = 0;
    for (let i = 0; i < 5; i += 1) {
      clouds.push({
        x: Math.random() * width,
        y: 40 + Math.random() * (height * 0.32),
        w: 90 + Math.random() * 80,
        h: 28 + Math.random() * 16,
        speed: 0.14 + Math.random() * 0.16
      });
    }
  }

  function drawHill(baseY, amp, freq, shift, color) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 24) {
      const y = baseY + Math.sin(x * freq + shift) * amp + Math.cos(x * freq * 0.4 - shift) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawFrame() {
    if (document.hidden) {
      rafId = null;
      return;
    }

    time += 0.016;

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, getVar("--world-sky-top"));
    sky.addColorStop(0.58, getVar("--world-sky-mid"));
    sky.addColorStop(1, getVar("--world-sky-horizon"));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = getVar("--world-cloud");
    const isNight = getVar("--world-is-night") === "1";
    for (const c of clouds) {
      c.x += c.speed;
      if (c.x - c.w > width) c.x = -c.w;
      ctx.globalAlpha = isNight ? 0.35 : 0.85;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, 999);
      ctx.roundRect(c.x + c.w * 0.2, c.y - c.h * 0.45, c.w * 0.52, c.h * 0.9, 999);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const px = (mouseX - 0.5) * 0.5;
    drawHill(height * 0.72, 34, 0.0028, 1.1 + px, getVar("--world-hill-1"));
    drawHill(height * 0.8, 26, 0.0038, 2.6 + px * 1.4, getVar("--world-hill-2"));
    drawHill(height * 0.88, 18, 0.0048, 4.0 + px * 1.8, getVar("--world-hill-3"));

    const cursorX = mouseX * width;
    const gDark = getVar("--world-grass-dark");
    const gMid = getVar("--world-grass-mid");
    const gTip = getVar("--world-grass-tip");
    for (const b of blades) {
      const dist = (b.x - cursorX) / 140;
      const push = Math.abs(dist) < 1.1 ? Math.sign(dist) * (1.1 - Math.abs(dist)) * 26 : 0;
      const sway = Math.sin(time * b.speed + b.phase) * 10 + push;
      const tipX = b.x + sway;
      const tipY = height + 8 - b.h;
      const grad = ctx.createLinearGradient(b.x, height + 8, tipX, tipY);
      grad.addColorStop(0, gDark);
      grad.addColorStop(0.6, gMid);
      grad.addColorStop(1, gTip);
      ctx.beginPath();
      ctx.moveTo(b.x - b.w, height + 8);
      ctx.quadraticCurveTo(b.x + sway * 0.35, height - b.h * 0.5, tipX, tipY);
      ctx.quadraticCurveTo(b.x + sway * 0.35 + b.w * 0.55, height - b.h * 0.42, b.x + b.w, height + 8);
      ctx.closePath();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const spColor = getVar("--world-sparkle");
    for (const s of sparkles) {
      s.x += s.vx + Math.sin(time + s.phase) * 0.25;
      s.y += s.vy;
      if (s.y < -16) {
        s.y = height + 12;
        s.x = Math.random() * width;
      }
      const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.4 + s.phase));
      const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
      grad.addColorStop(0, spColor);
      grad.addColorStop(1, "transparent");
      ctx.globalAlpha = pulse * 0.85;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    rafId = window.requestAnimationFrame(drawFrame);
  }

  function startLoop() {
    if (rafId === null && !document.hidden) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  }

  window.addEventListener("resize", setupScene);
  window.addEventListener("mousemove", (event) => {
    mouseX = event.clientX / Math.max(window.innerWidth, 1);
  });
  document.addEventListener("visibilitychange", startLoop);

  setupScene();
  startLoop();
}

/* --------------------------------------------------------------------------
 * Update Common Live Counts & Landing Stats from the Single Alumni Collection
 * -------------------------------------------------------------------------- */

function updateSharedCounts() {
  const alumni = getAllAlumni();
  const countries = new Set(alumni.map((a) => a.country).filter(Boolean)).size;
  const companies = new Set(alumni.map((a) => a.company).filter(Boolean)).size;
  const mentors = alumni.filter((a) => a.mentorshipAvailable).length;

  const landingAlumni = document.querySelector("#landing-stat-alumni .stat-card__value");
  const landingCountries = document.querySelector("#landing-stat-countries .stat-card__value");
  const landingCompanies = document.querySelector("#landing-stat-companies .stat-card__value");
  const landingMentors = document.querySelector("#landing-stat-mentors .stat-card__value");

  if (landingAlumni) setText(landingAlumni, alumni.length);
  if (landingCountries) setText(landingCountries, countries);
  if (landingCompanies) setText(landingCompanies, companies);
  if (landingMentors) setText(landingMentors, mentors);
}

/* --------------------------------------------------------------------------
 * Page-Specific Initializer (Phase 1 stub; expanded in Phases 2–5)
 * -------------------------------------------------------------------------- */

async function initCurrentPage(page) {
  // Feature modules are loaded dynamically per page in Phases 2–5.
  switch (page) {
    case "landing":
    case "dashboard":
    case "directory":
    case "map":
    case "mentorship":
    case "profile":
    case "admin":
    default:
      break;
  }
}

async function bootstrap() {
  const page = document.body.dataset.page || "landing";

  initData();
  applyInitialTheme();
  wireSharedDialogs();
  wireCardTilt(page);
  initAmbientCanvas(page);
  updateSharedCounts();

  const notice = getDataNotice();
  if (notice) {
    showNotice(notice, "warning");
  }

  await initCurrentPage(page);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
  bootstrap();
}
