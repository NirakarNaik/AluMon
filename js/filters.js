/**
 * ALUMON — Filtering & Sorting Module (js/filters.js)
 *
 * Pure, non-mutating filter and sort helpers for AlumonDex and WorldQuest.
 * All returned arrays are fresh copies so source data is never altered.
 */

import {
  RARITY_RANK,
  cleanString,
  clearElement,
  createElement,
  normalizeText
} from "./utils.js";

export const DEFAULT_FILTERS = Object.freeze({
  name: "",
  company: "",
  graduationYear: "",
  techStack: "",
  designation: "",
  city: "",
  country: "",
  rarity: "",
  mentorshipAvailable: ""
});

/**
 * Applies all active directory filters together (AND logic).
 * Returns a new array without mutating the source list.
 *
 * @param {object[]} list
 * @param {Partial<typeof DEFAULT_FILTERS>} [filters]
 * @returns {object[]}
 */
export function filterAlumni(list, filters = {}) {
  if (!Array.isArray(list)) return [];

  const name = normalizeText(filters.name);
  const company = normalizeText(filters.company);
  const year = cleanString(filters.graduationYear);
  const skill = normalizeText(filters.techStack);
  const designation = normalizeText(filters.designation);
  const city = normalizeText(filters.city);
  const country = normalizeText(filters.country);
  const rarity = normalizeText(filters.rarity);
  const mentorship = normalizeText(filters.mentorshipAvailable);

  return list.filter((person) => {
    if (name && !normalizeText(person.name).includes(name)) return false;
    if (company && normalizeText(person.company) !== company) return false;
    if (year && cleanString(person.graduationYear) !== year) return false;
    if (designation && normalizeText(person.designation) !== designation) return false;
    if (city && normalizeText(person.city) !== city) return false;
    if (country && normalizeText(person.country) !== country) return false;
    if (rarity && normalizeText(person.rarity) !== rarity) return false;

    if (skill) {
      const skills = Array.isArray(person.techStack) ? person.techStack : [];
      const hasSkill = skills.some((item) => normalizeText(item) === skill);
      if (!hasSkill) return false;
    }

    if (mentorship === "true" && !person.mentorshipAvailable) return false;
    if (mentorship === "false" && person.mentorshipAvailable) return false;

    return true;
  });
}

/**
 * Counts how many filter fields currently have a non-empty value.
 * @param {Record<string, string>} filters
 * @returns {number}
 */
export function countActiveFilters(filters = {}) {
  return Object.values(filters).filter((value) => cleanString(value) !== "").length;
}

/**
 * Sorts an alumni array by the given sort key without mutating the source.
 *
 * Supported keys:
 *   featured, rarity-desc, name-asc, name-desc, year-desc, year-asc,
 *   experience-desc, experience-asc, company-asc
 *
 * @param {object[]} list
 * @param {string} [sortKey="featured"]
 * @returns {object[]}
 */
export function sortAlumni(list, sortKey = "featured") {
  if (!Array.isArray(list)) return [];
  const copy = [...list];

  const byRarityDesc = (a, b) =>
    (RARITY_RANK[normalizeText(b.rarity)] || 0) -
    (RARITY_RANK[normalizeText(a.rarity)] || 0);

  const byNameAsc = (a, b) =>
    cleanString(a.name).localeCompare(cleanString(b.name));

  copy.sort((a, b) => {
    switch (sortKey) {
      case "rarity-desc":
        return byRarityDesc(a, b) || byNameAsc(a, b);
      case "name-asc":
        return byNameAsc(a, b);
      case "name-desc":
        return byNameAsc(b, a);
      case "year-desc":
        return (Number(b.graduationYear) || 0) - (Number(a.graduationYear) || 0) || byNameAsc(a, b);
      case "year-asc":
        return (Number(a.graduationYear) || 0) - (Number(b.graduationYear) || 0) || byNameAsc(a, b);
      case "experience-desc":
        return (Number(b.experience) || 0) - (Number(a.experience) || 0) || byNameAsc(a, b);
      case "experience-asc":
        return (Number(a.experience) || 0) - (Number(b.experience) || 0) || byNameAsc(a, b);
      case "company-asc":
        return cleanString(a.company).localeCompare(cleanString(b.company)) || byNameAsc(a, b);
      case "featured":
      default:
        return (
          byRarityDesc(a, b) ||
          (Number(b.experience) || 0) - (Number(a.experience) || 0) ||
          byNameAsc(a, b)
        );
    }
  });

  return copy;
}

/**
 * Rebuilds a `<select>` element's options from dynamic values while preserving
 * the placeholder first option and the current selected value.
 *
 * @param {HTMLSelectElement|null} selectEl
 * @param {(string|number)[]} values
 * @param {string} placeholder
 */
export function populateSelectOptions(selectEl, values, placeholder) {
  if (!selectEl) return;
  const previous = selectEl.value;

  clearElement(selectEl);
  selectEl.append(
    createElement("option", {
      text: placeholder,
      attrs: { value: "" }
    })
  );

  for (const val of values) {
    const strVal = String(val);
    selectEl.append(
      createElement("option", {
        text: strVal,
        attrs: { value: strVal }
      })
    );
  }

  // Restore previous choice only if it still exists in the options.
  const hasPrevious = values.some((val) => String(val) === previous);
  selectEl.value = hasPrevious ? previous : "";
}
