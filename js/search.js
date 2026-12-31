/**
 * ALUMON — Search Module (js/search.js)
 *
 * Case-insensitive partial search over name, company, designation (role),
 * techStack (skills), city, and country. Also powers the shared Quick Search
 * dialog present across all inner pages.
 */

import { getAllAlumni } from "./data.js";
import {
  clearElement,
  createElement,
  debounce,
  normalizeText
} from "./utils.js";

/**
 * Checks whether an alumni record matches a search query.
 * @param {object} alumni
 * @param {string} query
 * @returns {boolean}
 */
export function matchesSearchQuery(alumni, query) {
  const needle = normalizeText(query);
  if (!needle) return true;

  const skills = Array.isArray(alumni.techStack) ? alumni.techStack.join(" ") : "";
  const haystack = [
    alumni.name,
    alumni.company,
    alumni.designation,
    skills,
    alumni.city,
    alumni.country
  ]
    .map(normalizeText)
    .join(" ");

  return haystack.includes(needle);
}

/**
 * Returns a new filtered array matching the query without mutating the source.
 * @param {object[]} list
 * @param {string} query
 * @returns {object[]}
 */
export function searchAlumni(list, query) {
  if (!Array.isArray(list)) return [];
  if (!normalizeText(query)) return [...list];
  return list.filter((person) => matchesSearchQuery(person, query));
}

/**
 * Wires live results inside the shared #global-search-dialog.
 * Safe to call on any inner page (exits quietly if the dialog is absent).
 */
export function initGlobalSearch() {
  const input = document.getElementById("global-search-input");
  const resultsEl = document.getElementById("global-search-results");
  if (!input || !resultsEl) return;

  // Resolve correct relative path to profile.html regardless of directory depth.
  const isInsidePages = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
  const profileBase = isInsidePages ? "profile.html" : "pages/profile.html";

  const renderResults = (query) => {
    clearElement(resultsEl);
    const trimmed = query.trim();

    if (!trimmed) {
      resultsEl.dataset.state = "idle";
      resultsEl.append(
        createElement("p", {
          className: "search-results__hint",
          text: "Start typing to search across AlumonDex, WorldQuest, and MentorGym."
        })
      );
      return;
    }

    const matches = searchAlumni(getAllAlumni(), trimmed).slice(0, 8);

    if (matches.length === 0) {
      resultsEl.dataset.state = "empty";
      resultsEl.append(
        createElement("p", {
          className: "search-results__hint",
          text: `No alumni matched "${trimmed}". Try a different name, company, skill, or city.`
        })
      );
      return;
    }

    resultsEl.dataset.state = "ready";
    const list = createElement("ul", { className: "notification-list" });

    for (const person of matches) {
      const link = createElement("a", {
        className: "activity-list__name",
        text: person.name,
        attrs: { href: `${profileBase}?id=${encodeURIComponent(person.id)}` }
      });

      const meta = createElement("p", {
        className: "notification-list__text",
        text: `${person.designation} · ${person.company} (${person.city}, ${person.country})`
      });

      list.append(
        createElement("li", {
          className: "notification-list__item",
          children: [link, meta]
        })
      );
    }

    resultsEl.append(list);
  };

  input.addEventListener(
    "input",
    debounce(() => renderResults(input.value), 160)
  );
}
