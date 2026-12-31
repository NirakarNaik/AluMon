/**
 * ALUMON — Alumni Directory & Card Rendering Module (js/alumni.js)
 *
 * Renders collectible alumni trading cards safely using textContent and
 * DOM creation (never innerHTML for user/alumni data). Uses event delegation
 * for card actions so dynamically rendered cards work without re-binding.
 */

import { isFavourite, toggleFavourite } from "./favourites.js";
import {
  ALLOWED_RARITIES,
  buildAvatarFallbackUrl,
  cleanString,
  clearElement,
  createElement,
  formatRarity,
  getInitials,
  normalizeText,
  setSafeLink,
  showNotice
} from "./utils.js";

function normalizeRarity(value) {
  const key = normalizeText(value);
  return ALLOWED_RARITIES.includes(key) ? key : "common";
}

function formatLocation(alumni) {
  const city = cleanString(alumni.city);
  const country = cleanString(alumni.country);
  if (city && country) {
    return city.toLowerCase() === country.toLowerCase() ? city : `${city}, ${country}`;
  }
  return city || country || "Location unavailable";
}

/**
 * Builds an accessible icon element matching the CSS [data-lucide] glyphs.
 * @param {string} iconName
 * @returns {HTMLElement}
 */
function createIcon(iconName) {
  return createElement("i", {
    attrs: {
      "data-lucide": iconName,
      "aria-hidden": "true"
    }
  });
}

/**
 * Builds a full collectible ALUMON trading card element.
 *
 * @param {object} alumni
 * @param {{ idPrefix?: string }} [options]
 * @returns {HTMLElement}
 */
export function createAlumniCard(alumni, options = {}) {
  const idPrefix = options.idPrefix || "alumni-card";
  const rarity = normalizeRarity(alumni.rarity);
  const rarityLabel = formatRarity(rarity);
  const isMentorOpen = Boolean(alumni.mentorshipAvailable);
  const favourited = isFavourite(alumni.id);
  const locationText = formatLocation(alumni);
  const skills = Array.isArray(alumni.techStack) ? alumni.techStack : [];

  const card = createElement("article", {
    className: `alumni-card alumni-card--${rarity}`,
    attrs: {
      id: `${idPrefix}-${alumni.id}`,
      role: "listitem"
    },
    dataset: {
      alumniId: alumni.id,
      rarity,
      company: alumni.company || "",
      designation: alumni.designation || "",
      graduationYear: alumni.graduationYear || "",
      techStack: skills.join(","),
      city: alumni.city || "",
      country: alumni.country || "",
      mentorAvailable: String(isMentorOpen)
    }
  });

  // Header: Rarity + Mentorship availability
  const header = createElement("div", {
    className: "alumni-card__header",
    children: [
      createElement("span", {
        className: `badge badge--rarity badge--${rarity}`,
        text: rarityLabel
      }),
      createElement("span", {
        className: `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`,
        text: isMentorOpen ? "Mentor Open" : "Mentor Full"
      })
    ]
  });

  // Media: Offline-safe SVG initials avatar
  const avatarUrl = buildAvatarFallbackUrl(alumni.name, rarity);
  const avatarImg = createElement("img", {
    className: "alumni-card__avatar",
    attrs: {
      src: avatarUrl,
      alt: `${alumni.name || "Alumni"} portrait`,
      width: 120,
      height: 120,
      loading: "lazy"
    }
  });
  const media = createElement("div", {
    className: "alumni-card__media",
    children: [avatarImg]
  });

  // Body: Identity, company, year/location, skills
  const identity = createElement("div", {
    className: "alumni-card__identity",
    children: [
      createElement("h3", {
        className: "alumni-card__name",
        text: alumni.name || "Unnamed Alumnus"
      }),
      createElement("p", {
        className: "alumni-card__designation",
        text: alumni.designation || "Role unavailable"
      })
    ]
  });

  const companyLogo = createElement("img", {
    className: "alumni-card__company-logo",
    attrs: {
      src: buildAvatarFallbackUrl(getInitials(alumni.company), rarity),
      alt: "",
      width: 24,
      height: 24,
      "aria-hidden": "true"
    }
  });

  const companyRow = createElement("div", {
    className: "alumni-card__company",
    children: [
      companyLogo,
      createElement("span", {
        className: "alumni-card__company-name",
        text: alumni.company || "Company unavailable"
      })
    ]
  });

  const metaRow = createElement("div", {
    className: "alumni-card__meta",
    children: [
      createElement("span", {
        className: "alumni-card__year",
        text: alumni.graduationYear ? `Class of ${alumni.graduationYear}` : "Year unavailable"
      }),
      createElement("span", {
        className: "alumni-card__location",
        text: locationText
      })
    ]
  });

  const skillsList = createElement("ul", {
    className: "alumni-card__skills",
    attrs: { "aria-label": `${alumni.name || "Alumni"} tech stack` }
  });

  if (skills.length > 0) {
    for (const skill of skills.slice(0, 4)) {
      skillsList.append(
        createElement("li", {
          className: "badge badge--skill",
          text: skill
        })
      );
    }
    if (skills.length > 4) {
      skillsList.append(
        createElement("li", {
          className: "badge badge--skill",
          text: `+${skills.length - 4}`
        })
      );
    }
  } else {
    skillsList.append(
      createElement("li", {
        className: "badge badge--skill",
        text: "No skills listed"
      })
    );
  }

  const body = createElement("div", {
    className: "alumni-card__body",
    children: [identity, companyRow, metaRow, skillsList]
  });

  // Footer: LinkedIn (hidden if missing/invalid), Favourite toggle, View Profile
  const linkedinLink = createElement("a", {
    className: "btn btn--icon alumni-card__linkedin",
    attrs: {
      "aria-label": `Visit ${alumni.name || "alumni"} LinkedIn profile`
    },
    children: [createIcon("linkedin")]
  });
  setSafeLink(linkedinLink, alumni.linkedin, { newTab: true, hideIfInvalid: true });

  const favBtn = createElement("button", {
    className: `btn btn--icon alumni-card__fav-btn${favourited ? " is-active" : ""}`,
    attrs: {
      type: "button",
      "aria-pressed": String(favourited),
      "aria-label": favourited
        ? `Remove ${alumni.name} from favourites`
        : `Add ${alumni.name} to favourites`
    },
    dataset: {
      action: "toggle-favourite",
      alumniId: alumni.id
    },
    children: [createIcon("bookmark")]
  });

  const viewBtn = createElement("button", {
    className: "btn btn--primary alumni-card__view-btn",
    text: "View Profile",
    attrs: {
      type: "button",
      "aria-haspopup": "dialog",
      "aria-controls": "alumni-profile-dialog"
    },
    dataset: {
      action: "view-profile",
      alumniId: alumni.id
    }
  });

  const footer = createElement("div", {
    className: "alumni-card__footer",
    children: [linkedinLink, favBtn, viewBtn]
  });

  card.append(header, media, body, footer);
  return card;
}

/**
 * Builds a compact alumni card (used in Dashboard Featured row & WorldQuest panel).
 * @param {object} alumni
 * @param {{ useDialog?: boolean }} [options]
 * @returns {HTMLElement}
 */
export function createCompactAlumniCard(alumni, options = {}) {
  const { useDialog = false } = options;
  const rarity = normalizeRarity(alumni.rarity);
  const isMentorOpen = Boolean(alumni.mentorshipAvailable);
  const favourited = isFavourite(alumni.id);

  const card = createElement("article", {
    className: `alumni-card alumni-card--compact alumni-card--${rarity}`,
    attrs: { role: "listitem" },
    dataset: {
      alumniId: alumni.id,
      rarity
    }
  });

  const header = createElement("div", {
    className: "alumni-card__header",
    children: [
      createElement("span", {
        className: `badge badge--rarity badge--${rarity}`,
        text: formatRarity(rarity)
      }),
      createElement("button", {
        className: `btn btn--icon alumni-card__fav-btn${favourited ? " is-active" : ""}`,
        attrs: {
          type: "button",
          "aria-pressed": String(favourited),
          "aria-label": favourited
            ? `Remove ${alumni.name} from favourites`
            : `Add ${alumni.name} to favourites`
        },
        dataset: {
          action: "toggle-favourite",
          alumniId: alumni.id
        },
        children: [createIcon("bookmark")]
      })
    ]
  });

  const media = createElement("div", {
    className: "alumni-card__media",
    children: [
      createElement("img", {
        className: "alumni-card__avatar",
        attrs: {
          src: buildAvatarFallbackUrl(alumni.name, rarity),
          alt: `${alumni.name || "Alumni"} portrait`,
          width: 72,
          height: 72,
          loading: "lazy"
        }
      })
    ]
  });

  const body = createElement("div", {
    className: "alumni-card__body",
    children: [
      createElement("h3", { className: "alumni-card__name", text: alumni.name || "Unnamed" }),
      createElement("p", { className: "alumni-card__designation", text: alumni.designation || "Role unavailable" }),
      createElement("p", { className: "alumni-card__company", text: alumni.company || "Company unavailable" }),
      createElement("p", {
        className: "alumni-card__meta",
        children: [
          createElement("span", {
            className: "alumni-card__year",
            text: alumni.graduationYear ? `Class of ${alumni.graduationYear}` : "Year unavailable"
          }),
          createElement("span", {
            className: "alumni-card__location",
            text: alumni.city || alumni.country || "Location unavailable"
          })
        ]
      })
    ]
  });

  const actionEl = useDialog
    ? createElement("button", {
        className: "btn btn--secondary alumni-card__cta",
        text: "View Profile",
        attrs: { type: "button" },
        dataset: { action: "view-profile", alumniId: alumni.id }
      })
    : createElement("a", {
        className: "btn btn--secondary alumni-card__cta",
        text: "View Profile",
        attrs: {
          href: `profile.html?id=${encodeURIComponent(alumni.id)}`,
          "aria-label": `View profile of ${alumni.name || "alumni"}`
        }
      });

  const footer = createElement("div", {
    className: "alumni-card__footer",
    children: [
      createElement("span", {
        className: `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`,
        text: isMentorOpen ? "Mentor Open" : "Mentor Full"
      }),
      actionEl
    ]
  });

  card.append(header, media, body, footer);
  return card;
}

/**
 * Renders a list of alumni cards into the given grid element.
 *
 * @param {HTMLElement|null} grid
 * @param {object[]} list
 * @param {{ emptyState?: HTMLElement|null, idPrefix?: string, cardBuilder?: Function }} [options]
 */
export function renderAlumniGrid(grid, list, options = {}) {
  if (!grid) return;
  const {
    emptyState = null,
    idPrefix = "alumni-card",
    cardBuilder = (person) => createAlumniCard(person, { idPrefix })
  } = options;

  clearElement(grid);

  if (!Array.isArray(list) || list.length === 0) {
    grid.dataset.state = "empty";
    grid.hidden = true;
    if (emptyState) emptyState.hidden = false;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const person of list) {
    fragment.append(cardBuilder(person));
  }

  grid.append(fragment);
  grid.dataset.state = "ready";
  grid.hidden = false;
  if (emptyState) emptyState.hidden = true;
}

let delegationBound = false;

/**
 * Binds delegated click handling for card favourite & view-profile actions.
 * Safe to call multiple times (only binds once).
 *
 * @param {{ onViewProfile?: (alumniId: string) => void }} [handlers]
 */
export function bindCardActions(handlers = {}) {
  if (delegationBound) return;
  delegationBound = true;

  document.addEventListener("click", (event) => {
    const favBtn = event.target.closest("[data-action='toggle-favourite']");
    if (favBtn) {
      const id = cleanString(favBtn.getAttribute("data-alumni-id"));
      if (!id) return;
      const nowSaved = toggleFavourite(id);
      showNotice(
        nowSaved ? "Added to your favourites." : "Removed from your favourites.",
        nowSaved ? "success" : "info"
      );
      return;
    }

    const viewBtn = event.target.closest("[data-action='view-profile']");
    if (viewBtn && typeof handlers.onViewProfile === "function") {
      const id = cleanString(viewBtn.getAttribute("data-alumni-id"));
      if (id) handlers.onViewProfile(id);
    }
  });
}

/**
 * Wires the Grid / List view toggle buttons on AlumonDex.
 */
export function bindDirectoryViewToggle() {
  const grid = document.getElementById("alumni-cards-grid");
  const toggleGroup = document.querySelector(".view-toggle");
  if (!grid || !toggleGroup) return;

  toggleGroup.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-view]");
    if (!btn) return;
    const view = btn.getAttribute("data-view");
    if (view !== "grid" && view !== "list") return;

    grid.setAttribute("data-view", view);
    toggleGroup.querySelectorAll("[data-view]").forEach((item) => {
      const active = item === btn;
      item.classList.toggle("is-active", active);
      item.classList.toggle("btn--secondary", active);
      item.classList.toggle("btn--ghost", !active);
      item.setAttribute("aria-pressed", String(active));
    });
  });
}
