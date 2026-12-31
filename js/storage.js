/**
 * ALUMON — Browser Storage Module (js/storage.js)
 *
 * The ONLY module allowed to read or write localStorage.
 * Handles unavailable storage, quota errors, and corrupted JSON safely
 * with try/catch so valid data is never overwritten unexpectedly.
 */

export const STORAGE_KEYS = Object.freeze({
  alumni: "alumon_v1_alumni",
  favourites: "alumon_v1_favourites",
  mentorship: "alumon_v1_mentorship",
  referrals: "alumon_v1_referrals",
  theme: "alumon_v1_theme"
});

const PROBE_KEY = "__alumon_storage_probe__";

/**
 * Checks whether localStorage is available and writable in the current browser.
 * @returns {boolean}
 */
export function isStorageAvailable() {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(PROBE_KEY, "1");
    window.localStorage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads a key and reports whether it was ok, missing, corrupt, or unavailable.
 * Never modifies or deletes existing stored values.
 *
 * @param {string} key
 * @returns {{ status: "ok"|"missing"|"corrupt"|"unavailable", value: unknown }}
 */
export function readKeyDetailed(key) {
  if (!isStorageAvailable()) {
    return { status: "unavailable", value: null };
  }

  let raw;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return { status: "unavailable", value: null };
  }

  if (raw === null) {
    return { status: "missing", value: null };
  }

  try {
    return { status: "ok", value: JSON.parse(raw) };
  } catch (err) {
    console.warn(`[ALUMON storage] Invalid JSON found for "${key}". Existing data was left untouched.`, err);
    return { status: "corrupt", value: null };
  }
}

/**
 * Reads and parses a JSON value from localStorage, returning fallback on error.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function readKey(key, fallback) {
  const result = readKeyDetailed(key);
  return result.status === "ok" && result.value !== null ? result.value : fallback;
}

/**
 * Serializes and writes a value to localStorage safely.
 * @param {string} key
 * @param {unknown} value
 * @returns {boolean} True when saved successfully.
 */
export function writeKey(key, value) {
  if (!isStorageAvailable()) {
    console.warn(`[ALUMON storage] Storage unavailable; could not save "${key}".`);
    return false;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[ALUMON storage] Failed to save "${key}" (quota or privacy restriction).`, err);
    return false;
  }
}

/**
 * Safely removes a single key from localStorage.
 * @param {string} key
 * @returns {boolean}
 */
export function removeKey(key) {
  if (!isStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/* --------------------------------------------------------------------------
 * Typed Helpers for ALUMON's 5 Storage Keys
 * -------------------------------------------------------------------------- */

/**
 * Returns the full storage status for alumni so data.js only seeds when missing.
 * @returns {{ status: "ok"|"missing"|"corrupt"|"unavailable", value: object[]|null }}
 */
export function getAlumniStorageState() {
  const result = readKeyDetailed(STORAGE_KEYS.alumni);
  if (result.status === "ok" && !Array.isArray(result.value)) {
    console.warn(`[ALUMON storage] Expected an array for "${STORAGE_KEYS.alumni}". Leaving existing data untouched.`);
    return { status: "corrupt", value: null };
  }
  return result;
}

/** @returns {object[]} */
export function getStoredAlumni() {
  const state = getAlumniStorageState();
  return state.status === "ok" ? state.value : [];
}

/** @param {object[]} list @returns {boolean} */
export function saveStoredAlumni(list) {
  if (!Array.isArray(list)) return false;
  return writeKey(STORAGE_KEYS.alumni, list);
}

/** @returns {string[]} */
export function getStoredFavourites() {
  const value = readKey(STORAGE_KEYS.favourites, []);
  return Array.isArray(value) ? value.map(String) : [];
}

/** @param {string[]} ids @returns {boolean} */
export function saveStoredFavourites(ids) {
  if (!Array.isArray(ids)) return false;
  const uniqueIds = [...new Set(ids.map(String))];
  return writeKey(STORAGE_KEYS.favourites, uniqueIds);
}

/** @returns {object[]} */
export function getStoredMentorshipRequests() {
  const value = readKey(STORAGE_KEYS.mentorship, []);
  return Array.isArray(value) ? value : [];
}

/** @param {object[]} requests @returns {boolean} */
export function saveStoredMentorshipRequests(requests) {
  if (!Array.isArray(requests)) return false;
  return writeKey(STORAGE_KEYS.mentorship, requests);
}

/** @returns {object[]} */
export function getStoredReferralRequests() {
  const value = readKey(STORAGE_KEYS.referrals, []);
  return Array.isArray(value) ? value : [];
}

/** @param {object[]} requests @returns {boolean} */
export function saveStoredReferralRequests(requests) {
  if (!Array.isArray(requests)) return false;
  return writeKey(STORAGE_KEYS.referrals, requests);
}

/**
 * Reads the saved theme preference (handles both JSON-quoted and plain strings).
 * @returns {string|null}
 */
export function getStoredTheme() {
  if (!isStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === null) return null;
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === "string" ? parsed : null;
    } catch {
      return raw.trim() || null;
    }
  } catch {
    return null;
  }
}

/** @param {string} theme @returns {boolean} */
export function saveStoredTheme(theme) {
  if (typeof theme !== "string" || !theme.trim()) return false;
  return writeKey(STORAGE_KEYS.theme, theme.trim());
}

/**
 * Removes all five ALUMON storage keys (useful only for explicit user resets).
 * @returns {boolean}
 */
export function clearAllAlumonStorage() {
  return Object.values(STORAGE_KEYS).every((key) => removeKey(key));
}
