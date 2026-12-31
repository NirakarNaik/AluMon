/**
 * ALUMON — Shared Validation, Formatting & Safe DOM Helpers (js/utils.js)
 *
 * Pure ES6 module with no imports from other ALUMON modules so every file
 * can safely import from it without circular dependencies.
 *
 * Security rule: all typed or uploaded values are treated as untrusted.
 * Always use textContent (via setText / createElement) — never innerHTML.
 */

export const ALLOWED_RARITIES = Object.freeze([
  "common",
  "rare",
  "epic",
  "legendary"
]);

export const RARITY_RANK = Object.freeze({
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4
});

export const MIN_GRAD_YEAR = 1950;
export const MAX_GRAD_YEAR = 2035;
export const MAX_EXPERIENCE = 70;

/* --------------------------------------------------------------------------
 * String, Parsing & ID Helpers
 * -------------------------------------------------------------------------- */

/**
 * Safely converts a value to a trimmed string.
 * @param {unknown} value
 * @returns {string}
 */
export function cleanString(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/**
 * Normalizes text for case-insensitive search and duplicate checks.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeText(value) {
  return cleanString(value).toLowerCase().replace(/\s+/g, " ");
}

/**
 * Converts a display label into a URL/attribute-friendly slug.
 * @param {unknown} value
 * @returns {string}
 */
export function toSlug(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Extracts up to two uppercase initials from a name.
 * @param {unknown} name
 * @returns {string}
 */
export function getInitials(name) {
  const parts = cleanString(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Splits a delimited string (or cleans an existing array) into unique trimmed items.
 * @param {unknown} value
 * @param {string} [separator=","]
 * @returns {string[]}
 */
export function parseList(value, separator = ",") {
  const rawItems = Array.isArray(value)
    ? value
    : cleanString(value).split(separator);

  const seen = new Set();
  const result = [];

  for (const item of rawItems) {
    const cleaned = cleanString(item);
    const key = cleaned.toLowerCase();
    if (cleaned && !seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

/**
 * Generates a unique identifier with an optional readable prefix.
 * @param {string} [prefix="alu"]
 * @returns {string}
 */
export function generateId(prefix = "alu") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

/**
 * Formats an ISO date string into a concise readable date.
 * @param {string} isoString
 * @returns {string}
 */
export function formatDate(isoString) {
  if (!isoString) return "Date unavailable";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

/**
 * Formats a rarity value for display (e.g. "legendary" -> "Legendary").
 * @param {string} rarity
 * @returns {string}
 */
export function formatRarity(rarity) {
  const key = normalizeText(rarity);
  if (!ALLOWED_RARITIES.includes(key)) return "Common";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/**
 * Delays function execution until calls pause for `delay` ms.
 * @param {Function} fn
 * @param {number} [delay=200]
 * @returns {Function}
 */
export function debounce(fn, delay = 200) {
  let timerId = null;
  return function debounced(...args) {
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      fn.apply(this, args);
    }, delay);
  };
}

/* --------------------------------------------------------------------------
 * Validation Helpers
 * -------------------------------------------------------------------------- */

/**
 * Returns true only for valid http:// or https:// URLs.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidUrl(value) {
  const text = cleanString(value);
  if (!text) return false;
  try {
    const parsed = new URL(text);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Returns a trimmed http(s) URL string, or empty string if invalid.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeUrl(value) {
  const text = cleanString(value);
  return isValidUrl(text) ? text : "";
}

/**
 * Normalizes an http(s) URL for duplicate comparison (ignores trailing slash & case on host).
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeUrlForCompare(value) {
  const valid = sanitizeUrl(value);
  if (!valid) return "";
  try {
    const parsed = new URL(valid);
    const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return `${parsed.hostname.toLowerCase().replace(/^www\./, "")}${path}`;
  } catch {
    return "";
  }
}

/**
 * Checks whether an optional email looks valid.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidEmail(value) {
  const text = cleanString(value);
  if (!text) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
}

/**
 * Parses a numeric value safely without turning empty strings into 0.
 * @param {unknown} value
 * @returns {number|null}
 */
export function parseOptionalNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * Checks if a graduation year is a whole number within the allowed range.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidGraduationYear(value) {
  const num = parseOptionalNumber(value);
  return (
    num !== null &&
    Number.isInteger(num) &&
    num >= MIN_GRAD_YEAR &&
    num <= MAX_GRAD_YEAR
  );
}

/**
 * Checks whether a latitude is a finite number in [-90, 90].
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidLatitude(value) {
  const num = parseOptionalNumber(value);
  return num !== null && num >= -90 && num <= 90;
}

/**
 * Checks whether a longitude is a finite number in [-180, 180].
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidLongitude(value) {
  const num = parseOptionalNumber(value);
  return num !== null && num >= -180 && num <= 180;
}

/**
 * Checks whether both coordinates are valid and present (never invents defaults).
 * @param {unknown} lat
 * @param {unknown} lng
 * @returns {boolean}
 */
export function hasValidCoordinates(lat, lng) {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

/**
 * Checks whether a rarity value is one of the four allowed tiers.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidRarity(value) {
  return ALLOWED_RARITIES.includes(normalizeText(value));
}

/**
 * Checks whether experience years is a finite number between 0 and MAX_EXPERIENCE.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidExperience(value) {
  const num = parseOptionalNumber(value);
  return num !== null && num >= 0 && num <= MAX_EXPERIENCE;
}

/**
 * Parses common truthy/falsy representations for mentorship availability.
 * Defaults to false when omitted or unrecognized.
 * @param {unknown} value
 * @returns {boolean}
 */
export function parseAvailability(value) {
  if (typeof value === "boolean") return value;
  const text = normalizeText(value);
  return ["true", "yes", "y", "1", "open", "available"].includes(text);
}

/**
 * Validates and normalizes a raw alumni record (from admin form or Excel row).
 * Does not throw; returns `{ valid, errors, record }`.
 *
 * @param {Record<string, unknown>} raw
 * @returns {{ valid: boolean, errors: string[], record: object }}
 */
export function validateAlumniRecord(raw = {}) {
  const errors = [];

  const name = cleanString(raw.name);
  const company = cleanString(raw.company);
  const designation = cleanString(raw.designation);
  const city = cleanString(raw.city);
  const country = cleanString(raw.country);

  if (!name) errors.push("Name is required.");
  if (!company) errors.push("Company is required.");
  if (!designation) errors.push("Designation is required.");
  if (!city) errors.push("City is required.");
  if (!country) errors.push("Country is required.");

  const rawYear = raw.graduationYear;
  let graduationYear = null;
  if (rawYear === null || rawYear === undefined || cleanString(rawYear) === "") {
    errors.push("Graduation Year is required.");
  } else if (!isValidGraduationYear(rawYear)) {
    errors.push(`Graduation Year must be between ${MIN_GRAD_YEAR} and ${MAX_GRAD_YEAR}.`);
  } else {
    graduationYear = Number(rawYear);
  }

  // Optional coordinates: must both be blank, or both be valid numbers in range.
  const rawLat = raw.latitude;
  const rawLng = raw.longitude;
  const latBlank = rawLat === null || rawLat === undefined || cleanString(rawLat) === "";
  const lngBlank = rawLng === null || rawLng === undefined || cleanString(rawLng) === "";
  let latitude = null;
  let longitude = null;

  if (!latBlank || !lngBlank) {
    if (latBlank || lngBlank) {
      errors.push("Provide both Latitude and Longitude, or leave both blank.");
    } else {
      if (!isValidLatitude(rawLat)) {
        errors.push("Latitude must be a number between -90 and 90.");
      }
      if (!isValidLongitude(rawLng)) {
        errors.push("Longitude must be a number between -180 and 180.");
      }
      if (isValidLatitude(rawLat) && isValidLongitude(rawLng)) {
        latitude = Number(rawLat);
        longitude = Number(rawLng);
      }
    }
  }

  // Optional LinkedIn URL
  const rawLinkedin = cleanString(raw.linkedin);
  let linkedin = "";
  if (rawLinkedin) {
    if (!isValidUrl(rawLinkedin)) {
      errors.push("LinkedIn URL must start with http:// or https://.");
    } else {
      linkedin = rawLinkedin;
    }
  }

  // Optional Email
  const rawEmail = cleanString(raw.email);
  let email = "";
  if (rawEmail) {
    if (!isValidEmail(rawEmail)) {
      errors.push("Email address format is invalid.");
    } else {
      email = rawEmail;
    }
  }

  // Optional Rarity (defaults to "common")
  const rawRarity = cleanString(raw.rarity);
  let rarity = "common";
  if (rawRarity) {
    if (!isValidRarity(rawRarity)) {
      errors.push("Rarity must be common, rare, epic, or legendary.");
    } else {
      rarity = normalizeText(rawRarity);
    }
  }

  // Optional Experience (defaults to 0)
  const rawExp = raw.experience;
  let experience = 0;
  if (rawExp !== null && rawExp !== undefined && cleanString(rawExp) !== "") {
    if (!isValidExperience(rawExp)) {
      errors.push(`Experience must be a number between 0 and ${MAX_EXPERIENCE}.`);
    } else {
      experience = Number(rawExp);
    }
  }

  const record = {
    id: cleanString(raw.id) || generateId("alu"),
    name,
    company,
    designation,
    graduationYear,
    techStack: parseList(raw.techStack, ","),
    city,
    country,
    latitude,
    longitude,
    linkedin,
    email,
    rarity,
    mentorshipAvailable: parseAvailability(raw.mentorshipAvailable),
    experience,
    about: cleanString(raw.about),
    achievements: parseList(raw.achievements, ";")
  };

  return {
    valid: errors.length === 0,
    errors,
    record
  };
}

/**
 * Checks whether a candidate alumni matches an existing record by:
 *   1) Normalized LinkedIn URL (when non-empty), OR
 *   2) Normalized Name + Company + Graduation Year.
 *
 * @param {object} candidate
 * @param {object[]} existingList
 * @param {string|null} [excludeId=null] - Skip a record ID when editing.
 * @returns {boolean}
 */
export function isDuplicateAlumni(candidate, existingList, excludeId = null) {
  if (!candidate || !Array.isArray(existingList)) return false;

  const candUrl = normalizeUrlForCompare(candidate.linkedin);
  const candKey = [
    normalizeText(candidate.name),
    normalizeText(candidate.company),
    cleanString(candidate.graduationYear)
  ].join("|");

  return existingList.some((item) => {
    if (!item || (excludeId !== null && String(item.id) === String(excludeId))) {
      return false;
    }

    const itemUrl = normalizeUrlForCompare(item.linkedin);
    if (candUrl && itemUrl && candUrl === itemUrl) {
      return true;
    }

    const itemKey = [
      normalizeText(item.name),
      normalizeText(item.company),
      cleanString(item.graduationYear)
    ].join("|");

    return Boolean(candidate.name && candidate.company && candidate.graduationYear) && candKey === itemKey;
  });
}

/* --------------------------------------------------------------------------
 * Safe DOM Helpers
 * -------------------------------------------------------------------------- */

/**
 * Creates a DOM element safely using textContent and explicit attributes.
 * @param {string} tag
 * @param {object} [options]
 * @param {string} [options.className]
 * @param {string} [options.text]
 * @param {Record<string, string|number|boolean>} [options.attrs]
 * @param {Record<string, string|number|boolean>} [options.dataset]
 * @param {(Node|string|null|undefined|false)[]} [options.children]
 * @returns {HTMLElement}
 */
export function createElement(tag, options = {}) {
  const el = document.createElement(tag);

  if (options.className) {
    el.className = options.className;
  }

  if (options.text !== undefined && options.text !== null) {
    el.textContent = String(options.text);
  }

  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value === null || value === undefined || value === false) continue;
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }

  if (options.dataset) {
    for (const [key, value] of Object.entries(options.dataset)) {
      if (value === null || value === undefined) continue;
      el.dataset[key] = String(value);
    }
  }

  if (Array.isArray(options.children)) {
    for (const child of options.children) {
      if (child === null || child === undefined || child === false) continue;
      el.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }

  return el;
}

/**
 * Removes all child nodes from a container without using innerHTML.
 * @param {Element|null} container
 */
export function clearElement(container) {
  if (container && typeof container.replaceChildren === "function") {
    container.replaceChildren();
  }
}

/**
 * Sets textContent on an element (or selector) if found.
 * @param {Element|string|null} target
 * @param {unknown} value
 */
export function setText(target, value) {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (el) {
    el.textContent = value === null || value === undefined ? "" : String(value);
  }
}

/**
 * Safely configures an anchor link. Only allows http(s) URLs.
 * Adds `rel="noopener noreferrer"` when opening in a new tab.
 *
 * @param {HTMLAnchorElement|null} anchor
 * @param {unknown} url
 * @param {{ newTab?: boolean, hideIfInvalid?: boolean }} [options]
 * @returns {boolean} True if a valid link was set.
 */
export function setSafeLink(anchor, url, options = {}) {
  if (!anchor) return false;
  const { newTab = true, hideIfInvalid = true } = options;
  const safeUrl = sanitizeUrl(url);

  if (!safeUrl) {
    anchor.removeAttribute("href");
    if (hideIfInvalid) anchor.hidden = true;
    return false;
  }

  anchor.hidden = false;
  anchor.setAttribute("href", safeUrl);
  if (newTab) {
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
  }
  return true;
}

/**
 * Builds an inline SVG data-URI avatar fallback so cards work offline without
 * broken images or external placeholder dependencies.
 *
 * @param {string} name
 * @param {string} [rarity="common"]
 * @returns {string}
 */
export function buildAvatarFallbackUrl(name, rarity = "common") {
  const palette = {
    common: { bg: "#e2e8f0", fg: "#1c2333" },
    rare: { bg: "#2a75bb", fg: "#fffdf5" },
    epic: { bg: "#8b3dff", fg: "#fffdf5" },
    legendary: { bg: "#ffcb05", fg: "#1c2333" }
  };

  const key = normalizeText(rarity);
  const colors = palette[key] || palette.common;
  const initials = getInitials(name).replace(/[^A-Z0-9]/g, "") || "AL";

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">` +
    `<rect width="120" height="120" rx="60" fill="${colors.bg}"/>` +
    `<text x="60" y="62" text-anchor="middle" dominant-baseline="middle" ` +
    `font-family="Trebuchet MS, system-ui, sans-serif" font-size="44" font-weight="900" ` +
    `fill="${colors.fg}">${initials}</text></svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* --------------------------------------------------------------------------
 * Feedback & Library-Safety Helpers
 * -------------------------------------------------------------------------- */

/**
 * Displays a calm, accessible status notice without blocking dialogs (alert()).
 * @param {string} message
 * @param {"info"|"success"|"warning"|"error"} [type="info"]
 * @param {Element|null} [container=null]
 */
export function showNotice(message, type = "info", container = null) {
  let host = container || document.getElementById("alumon-notice-bar");

  if (!host) {
    host = createElement("div", {
      className: "alumon-notice-region",
      attrs: {
        id: "alumon-notice-bar",
        "aria-live": "polite",
        role: "status"
      }
    });
    host.style.cssText =
      "position:fixed;bottom:16px;right:16px;z-index:1000;display:flex;flex-direction:column;gap:8px;max-width:340px;pointer-events:none;";
    document.body.append(host);
  }

  const colors = {
    info: { bg: "#2a75bb", fg: "#fffdf5" },
    success: { bg: "#22a957", fg: "#fffdf5" },
    warning: { bg: "#ffcb05", fg: "#1c2333" },
    error: { bg: "#e3350d", fg: "#fffdf5" }
  };
  const palette = colors[type] || colors.info;

  const toast = createElement("div", {
    text: message,
    attrs: { "data-notice-type": type }
  });
  toast.style.cssText =
    `background:${palette.bg};color:${palette.fg};border:3px solid #1c2333;` +
    "box-shadow:0 4px 0 #1c2333;border-radius:10px;padding:10px 14px;" +
    "font-size:0.86rem;font-weight:800;pointer-events:auto;";

  host.append(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 4500);
}

/**
 * Checks whether a global browser library loaded successfully.
 * @param {string} globalName - e.g. "XLSX", "L", "Chart", "gsap"
 * @returns {boolean}
 */
export function isLibraryAvailable(globalName) {
  return typeof window !== "undefined" && window[globalName] !== undefined && window[globalName] !== null;
}

/**
 * Renders a non-crashing fallback notice when an optional CDN library fails to load.
 * @param {string} libraryName
 * @param {Element|null} [container=null]
 */
export function reportMissingLibrary(libraryName, container = null) {
  const message = `${libraryName} could not be loaded. Check your internet connection — the rest of the page will keep working.`;
  if (container) {
    clearElement(container);
    container.append(
      createElement("p", {
        className: "world-map__placeholder",
        text: message,
        attrs: { role: "alert" }
      })
    );
  } else {
    showNotice(message, "warning");
  }
}
