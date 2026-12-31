/**
 * ALUMON — Favourites Collection Module (js/favourites.js)
 *
 * Manages adding, removing, toggling, listing, and rendering bookmarked alumni
 * stored under `alumon_v1_favourites`. Uses safe DOM helpers and never uses
 * innerHTML for alumni data.
 */

import { getStoredFavourites, saveStoredFavourites } from "./storage.js";
import { getAllAlumni, getAlumniById } from "./data.js";
import { cleanString, clearElement, setText } from "./utils.js";

const listeners = new Set();

function notifyFavouritesChange() {
  const ids = getFavouriteIds();
  syncFavouriteButtons();
  updateFavouriteCounts(ids.length);

  for (const listener of listeners) {
    try {
      listener(ids);
    } catch (err) {
      console.warn("[ALUMON favourites] Listener error:", err);
    }
  }
}

/**
 * Returns saved favourite IDs that still exist in the alumni collection.
 * @returns {string[]}
 */
export function getFavouriteIds() {
  const validIds = new Set(getAllAlumni().map((a) => String(a.id)));
  return getStoredFavourites().filter((id) => validIds.has(String(id)));
}

/**
 * Returns full alumni objects for all saved favourites.
 * @returns {object[]}
 */
export function getFavouriteAlumni() {
  const ids = getFavouriteIds();
  return ids.map((id) => getAlumniById(id)).filter(Boolean);
}

/**
 * Checks whether an alumni ID is currently favourited.
 * @param {string|number} alumniId
 * @returns {boolean}
 */
export function isFavourite(alumniId) {
  const target = cleanString(alumniId);
  return getStoredFavourites().includes(target);
}

/**
 * Adds an alumni ID to favourites if not already saved.
 * @param {string|number} alumniId
 * @returns {boolean} True when newly added.
 */
export function addFavourite(alumniId) {
  const target = cleanString(alumniId);
  if (!target || !getAlumniById(target)) return false;

  const current = getStoredFavourites();
  if (current.includes(target)) return false;

  current.push(target);
  saveStoredFavourites(current);
  notifyFavouritesChange();
  return true;
}

/**
 * Removes an alumni ID from favourites.
 * @param {string|number} alumniId
 * @returns {boolean} True when removed.
 */
export function removeFavourite(alumniId) {
  const target = cleanString(alumniId);
  const current = getStoredFavourites();
  const next = current.filter((id) => id !== target);

  if (next.length === current.length) return false;

  saveStoredFavourites(next);
  notifyFavouritesChange();
  return true;
}

/**
 * Toggles an alumni ID in favourites and returns the new state.
 * @param {string|number} alumniId
 * @returns {boolean} True if now favourited, false if removed.
 */
export function toggleFavourite(alumniId) {
  const target = cleanString(alumniId);
  if (isFavourite(target)) {
    removeFavourite(target);
    return false;
  }
  return addFavourite(target);
}

/**
 * Updates every favourite button in the document so icon state and ARIA labels
 * match storage across cards, profile dialog, and standalone profile view.
 */
export function syncFavouriteButtons() {
  const favSet = new Set(getFavouriteIds());

  document.querySelectorAll("[data-action='toggle-favourite']").forEach((btn) => {
    const id = cleanString(btn.getAttribute("data-alumni-id"));
    if (!id) return;

    const active = favSet.has(id);
    btn.setAttribute("aria-pressed", String(active));
    btn.classList.toggle("is-active", active);

    const alumni = getAlumniById(id);
    const labelName = alumni ? alumni.name : "alumni";
    btn.setAttribute(
      "aria-label",
      active
        ? `Remove ${labelName} from favourites`
        : `Add ${labelName} to favourites`
    );

    const textSpan = btn.querySelector("span");
    if (textSpan) {
      textSpan.textContent = active ? "Saved in Favourites" : "Add to Favourites";
    }
  });
}

/**
 * Updates any element displaying the total favourites count.
 * @param {number} [count]
 */
export function updateFavouriteCounts(count = getFavouriteIds().length) {
  document.querySelectorAll("[data-count-target='favourites']").forEach((el) => {
    setText(el, `${count} saved`);
  });
}

/**
 * Renders the directory page's Favourites section using a supplied card builder.
 * Shows the empty state when there are no saved favourites.
 *
 * @param {(alumni: object) => HTMLElement} renderCard
 */
export function renderFavouritesSection(renderCard) {
  const grid = document.getElementById("favourites-grid");
  const emptyState = document.getElementById("favourites-empty-state");
  const favourites = getFavouriteAlumni();

  updateFavouriteCounts(favourites.length);
  if (!grid) return;

  clearElement(grid);

  if (favourites.length === 0) {
    grid.hidden = true;
    grid.dataset.state = "empty";
    if (emptyState) emptyState.hidden = false;
    return;
  }

  for (const person of favourites) {
    grid.append(renderCard(person));
  }

  grid.hidden = false;
  grid.dataset.state = "ready";
  if (emptyState) emptyState.hidden = true;
}

/**
 * Subscribes to favourite changes and returns an unsubscribe function.
 * @param {(ids: string[]) => void} listener
 * @returns {() => void}
 */
export function subscribeFavouritesChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
