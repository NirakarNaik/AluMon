/**
 * ALUMON — Theme Preference & Toggle Module (js/theme.js)
 *
 * Persists user theme choice under `alumon_v1_theme` via storage.js.
 * Maps friendly values ("light" / "dark") to CSS attributes:
 *   - "light" -> data-theme="day" (bright Day Route default in css/style.css)
 *   - "dark"  -> data-theme="twilight" (Twilight Route dark mode in css/style.css)
 */

import { getStoredTheme, saveStoredTheme } from "./storage.js";
import { showNotice } from "./utils.js";

/**
 * Converts stored/select theme string into the CSS data-theme value.
 * @param {string|null} value
 * @returns {"day"|"twilight"}
 */
export function resolveCssTheme(value) {
  return value === "dark" || value === "twilight" ? "twilight" : "day";
}

/**
 * Converts CSS data-theme attribute back to the select option value.
 * @param {string|null} cssTheme
 * @returns {"light"|"dark"}
 */
export function resolveThemeOption(cssTheme) {
  return cssTheme === "twilight" ? "dark" : "light";
}

/**
 * Returns the currently active CSS theme ("day" | "twilight").
 * @returns {"day"|"twilight"}
 */
export function getActiveCssTheme() {
  return resolveCssTheme(document.documentElement.getAttribute("data-theme"));
}

function syncThemeControls() {
  const isDark = getActiveCssTheme() === "twilight";
  const optionValue = isDark ? "dark" : "light";

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    const label = btn.querySelector("span");
    if (label) {
      label.textContent = isDark ? "Day Route" : "Night Route";
    }
  });

  const select = document.getElementById("settings-theme-select");
  if (select) {
    select.value = optionValue;
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", isDark ? "#0b1630" : "#2596d4");
  }
}

/**
 * Applies a theme, persists it, updates controls, and notifies listeners.
 * @param {"light"|"dark"|"day"|"twilight"} value
 * @param {boolean} [persist=true]
 */
export function applyTheme(value, persist = true) {
  const cssTheme = resolveCssTheme(value);
  document.documentElement.setAttribute("data-theme", cssTheme);

  if (persist) {
    saveStoredTheme(resolveThemeOption(cssTheme));
  }

  syncThemeControls();
  window.dispatchEvent(
    new CustomEvent("alumon:theme-changed", {
      detail: { cssTheme, option: resolveThemeOption(cssTheme) }
    })
  );
}

/**
 * Initializes theme from storage and binds toggle buttons & settings form.
 * @param {{ onCloseSettings?: () => void }} [options]
 */
export function initTheme(options = {}) {
  const saved = getStoredTheme();
  applyTheme(saved || "light", false);

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = getActiveCssTheme() === "twilight" ? "light" : "dark";
      applyTheme(next, true);
    });
  });

  const settingsForm = document.getElementById("settings-form");
  if (settingsForm) {
    settingsForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const select = document.getElementById("settings-theme-select");
      if (select) {
        applyTheme(select.value, true);
      }
      const collegeInput = document.getElementById("settings-college-input");
      if (collegeInput && collegeInput.value.trim()) {
        const collegeName = collegeInput.value.trim();
        document.querySelectorAll(".sidebar__college-name").forEach((el) => {
          el.textContent = collegeName;
        });
      }
      if (typeof options.onCloseSettings === "function") {
        options.onCloseSettings();
      }
      showNotice("Preferences saved.", "success");
    });
  }
}
