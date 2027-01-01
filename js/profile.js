/**
 * ALUMON — Profile Dialog & Standalone Page Module (js/profile.js)
 *
 * Displays every field of an alumni record inside #alumni-profile-dialog or on
 * pages/profile.html?id=<id>. Gracefully handles missing optional values and
 * never uses innerHTML for untrusted data.
 */

import { CURRENT_USER, getAlumniById } from "./data.js";
import { getFavouriteIds, syncFavouriteButtons } from "./favourites.js";
import {
  getStoredMentorshipRequests,
  getStoredReferralRequests
} from "./storage.js";
import {
  ALLOWED_RARITIES,
  buildAvatarFallbackUrl,
  cleanString,
  clearElement,
  createElement,
  formatRarity,
  hasValidCoordinates,
  isValidEmail,
  normalizeText,
  setSafeLink,
  setText
} from "./utils.js";

function normalizeRarity(value) {
  const key = normalizeText(value);
  return ALLOWED_RARITIES.includes(key) ? key : "common";
}

function formatLocationWithStatus(alumni) {
  const city = cleanString(alumni.city);
  const country = cleanString(alumni.country);
  const base =
    city && country
      ? city.toLowerCase() === country.toLowerCase()
        ? city
        : `${city}, ${country}`
      : city || country || "Location unavailable";

  if (!hasValidCoordinates(alumni.latitude, alumni.longitude)) {
    return `${base} (coordinates unavailable)`;
  }
  return base;
}

function renderBadgesList(container, items, badgeClass, emptyText) {
  if (!container) return;
  clearElement(container);

  if (!Array.isArray(items) || items.length === 0) {
    container.append(
      createElement("li", {
        className: "badge badge--skill",
        text: emptyText
      })
    );
    return;
  }

  for (const item of items) {
    container.append(
      createElement("li", {
        className: `badge ${badgeClass}`,
        text: item
      })
    );
  }
}

function renderExperienceSummary(container, alumni) {
  if (!container) return;
  clearElement(container);

  const years = Number(alumni.experience);
  const hasExp = Number.isFinite(years) && years > 0;
  const periodLabel = alumni.graduationYear
    ? `Class of ${alumni.graduationYear} – Present`
    : "Period unavailable";

  container.append(
    createElement("li", {
      className: "timeline__item",
      children: [
        createElement("p", {
          className: "timeline__role",
          text: alumni.designation || "Role unavailable"
        }),
        createElement("p", {
          className: "timeline__org",
          text: `${alumni.company || "Company unavailable"} · ${alumni.city || alumni.country || "Location unavailable"}`
        }),
        createElement("p", {
          className: "timeline__period",
          text: hasExp ? `${years} ${years === 1 ? "year" : "years"} experience · ${periodLabel}` : periodLabel
        }),
        createElement("p", {
          className: "timeline__summary",
          text: hasExp
            ? `Currently contributing at ${alumni.company || "their organisation"}.`
            : "Detailed experience timeline not provided."
        })
      ]
    })
  );
}

/**
 * Ensures an optional detail row exists inside a hero identity container
 * for displaying Email & Coordinates status without editing HTML heavily.
 */
function upsertMetaRow(container, id, label, value, mailto = false) {
  if (!container) return;
  let row = document.getElementById(id);

  if (!value) {
    if (row) row.hidden = true;
    return;
  }

  if (!row) {
    row = createElement("p", {
      className: "profile-detail__company",
      attrs: { id }
    });
    container.append(row);
  }

  clearElement(row);
  row.hidden = false;
  row.append(document.createTextNode(`${label}: `));

  if (mailto) {
    row.append(
      createElement("a", {
        className: "breadcrumb__link",
        text: value,
        attrs: { href: `mailto:${encodeURIComponent(value)}` }
      })
    );
  } else {
    row.append(document.createTextNode(value));
  }
}

/**
 * Populates and opens #alumni-profile-dialog for the given alumni ID.
 * Closes cleanly via close button, Escape key, or backdrop click.
 *
 * @param {string|number} alumniId
 * @returns {boolean} True if dialog opened.
 */
export function openProfileDialog(alumniId) {
  const dialog = document.getElementById("alumni-profile-dialog");
  const alumni = getAlumniById(alumniId);
  if (!dialog || !alumni) return false;

  const rarity = normalizeRarity(alumni.rarity);
  const isMentorOpen = Boolean(alumni.mentorshipAvailable);
  const detailBody = dialog.querySelector(".profile-detail");

  if (detailBody) {
    detailBody.dataset.alumniId = alumni.id;
    detailBody.dataset.rarity = rarity;
  }

  // Header badges
  const rarityBadge = document.getElementById("profile-dialog-rarity");
  if (rarityBadge) {
    rarityBadge.className = `badge badge--rarity badge--${rarity}`;
    rarityBadge.dataset.rarity = rarity;
    rarityBadge.textContent = formatRarity(rarity);
  }

  const availBadge = document.getElementById("profile-dialog-availability");
  if (availBadge) {
    availBadge.className = `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`;
    availBadge.textContent = isMentorOpen ? "Mentor Open" : "Mentor Full";
  }

  // Avatar & identity
  const avatar = document.getElementById("profile-dialog-avatar");
  if (avatar) {
    avatar.setAttribute("src", buildAvatarFallbackUrl(alumni.name, rarity));
    avatar.setAttribute("alt", `${alumni.name || "Alumni"} portrait`);
  }

  setText("#profile-dialog-name", alumni.name || "Unnamed Alumnus");
  setText("#profile-dialog-designation", alumni.designation || "Role unavailable");
  setText("#profile-dialog-company", alumni.company || "Company unavailable");

  const yearSpan = document.querySelector("#profile-dialog-year span");
  if (yearSpan) {
    yearSpan.textContent = alumni.graduationYear
      ? `Class of ${alumni.graduationYear}`
      : "Graduation year unavailable";
  }

  const locationSpan = document.querySelector("#profile-dialog-location span");
  if (locationSpan) {
    locationSpan.textContent = formatLocationWithStatus(alumni);
  }

  const identityBox = dialog.querySelector(".profile-detail__identity");
  upsertMetaRow(
    identityBox,
    "profile-dialog-experience-meta",
    "Experience",
    Number.isFinite(Number(alumni.experience)) && Number(alumni.experience) > 0
      ? `${Number(alumni.experience)} years`
      : "Not specified"
  );
  upsertMetaRow(
    identityBox,
    "profile-dialog-email-meta",
    "Email",
    isValidEmail(alumni.email) ? alumni.email : "",
    true
  );

  // About, experience, skills, achievements
  setText(
    "#profile-dialog-about",
    cleanString(alumni.about) || "No bio provided yet for this alumnus."
  );

  renderExperienceSummary(document.getElementById("profile-dialog-experience"), alumni);
  renderBadgesList(
    document.getElementById("profile-dialog-skills"),
    alumni.techStack,
    "badge--skill",
    "No skills listed"
  );
  renderBadgesList(
    document.getElementById("profile-dialog-achievements"),
    alumni.achievements,
    "badge--achievement",
    "No achievements listed yet"
  );

  // Action buttons / links
  const mentorBtn = document.getElementById("profile-dialog-mentorship-btn");
  if (mentorBtn) {
    mentorBtn.setAttribute("href", `mentorship.html?alumniId=${encodeURIComponent(alumni.id)}&type=mentorship`);
    mentorBtn.dataset.alumniId = alumni.id;
  }

  const referralBtn = document.getElementById("profile-dialog-referral-btn");
  if (referralBtn) {
    referralBtn.setAttribute("href", `mentorship.html?alumniId=${encodeURIComponent(alumni.id)}&type=referral`);
    referralBtn.dataset.alumniId = alumni.id;
  }

  const favBtn = document.getElementById("profile-dialog-fav-btn");
  if (favBtn) {
    favBtn.dataset.alumniId = alumni.id;
  }

  setSafeLink(document.getElementById("profile-dialog-linkedin-btn"), alumni.linkedin, {
    newTab: true,
    hideIfInvalid: true
  });

  const fullLink = document.getElementById("profile-dialog-full-link");
  if (fullLink) {
    fullLink.setAttribute("href", `profile.html?id=${encodeURIComponent(alumni.id)}`);
  }

  syncFavouriteButtons();

  if (!dialog.open && typeof dialog.showModal === "function") {
    dialog.showModal();
  }
  return true;
}

/**
 * Renders the logged-in student's own profile when pages/profile.html is
 * opened without an alumni `?id=` query parameter.
 */
function renderSelfProfile(container) {
  const locationLabel = [CURRENT_USER.city, CURRENT_USER.country]
    .filter(Boolean)
    .join(", ");

  document.title = `${CURRENT_USER.name} | ALUMON Profile`;
  setText("#top-header-title", "My Profile");
  setText("#breadcrumb-nav .breadcrumb__current", "My Profile");

  const backLink = document.getElementById("profile-back-link");
  if (backLink) {
    backLink.setAttribute("href", "dashboard.html");
    const label = backLink.querySelector("span");
    if (label) label.textContent = "Back to Dashboard";
  }

  container.dataset.alumniId = CURRENT_USER.id;
  container.dataset.rarity = "rare";
  container.dataset.company = "";
  container.dataset.designation = CURRENT_USER.role;
  container.dataset.graduationYear = "";
  container.dataset.techStack = "";
  container.dataset.city = CURRENT_USER.city;
  container.dataset.country = CURRENT_USER.country;
  container.dataset.mentorAvailable = "false";
  container.dataset.demo = "false";

  const avatar = document.getElementById("profile-avatar");
  if (avatar) {
    avatar.setAttribute("src", buildAvatarFallbackUrl(CURRENT_USER.name, "rare"));
    avatar.setAttribute("alt", `${CURRENT_USER.name} portrait`);
  }

  const rarityBadge = document.getElementById("profile-rarity-badge");
  if (rarityBadge) {
    rarityBadge.className = "badge badge--rarity badge--rare";
    rarityBadge.dataset.rarity = "rare";
    rarityBadge.textContent = "Student Trainer";
  }

  const availBadge = document.getElementById("profile-availability-badge");
  if (availBadge) {
    availBadge.className = "badge badge--availability badge--available";
    availBadge.textContent = CURRENT_USER.role;
  }

  const demoBadge = container.querySelector(".profile-detail__badges .badge--skill");
  if (demoBadge) demoBadge.hidden = true;

  setText("#profile-name", CURRENT_USER.name);
  setText("#profile-designation", CURRENT_USER.role);

  const companyEl = document.getElementById("profile-company");
  if (companyEl) {
    companyEl.textContent = "";
    companyEl.hidden = true;
  }

  const yearEl = document.getElementById("profile-year");
  if (yearEl) yearEl.hidden = true;

  const locationSpan = document.querySelector("#profile-location span");
  if (locationSpan) {
    locationSpan.textContent = locationLabel || "Location unavailable";
  }

  const identityBox = container.querySelector(".profile-detail__identity");
  upsertMetaRow(identityBox, "profile-experience-meta", "Experience", "");
  upsertMetaRow(
    identityBox,
    "profile-email-meta",
    "Email",
    isValidEmail(CURRENT_USER.email) ? CURRENT_USER.email : "",
    true
  );

  // Hide alumni-only actions when viewing your own student profile.
  for (const id of [
    "profile-mentorship-btn",
    "profile-referral-btn",
    "profile-fav-btn",
    "profile-linkedin-link"
  ]) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  setText("#profile-about-text", CURRENT_USER.about);

  setText("#profile-experience-heading", "Status");
  const statusList = document.getElementById("profile-experience-list");
  if (statusList) {
    clearElement(statusList);
    statusList.append(
      createElement("li", {
        className: "timeline__item",
        children: [
          createElement("p", {
            className: "timeline__role",
            text: CURRENT_USER.role
          }),
          createElement("p", {
            className: "timeline__org",
            text: locationLabel || "Location unavailable"
          }),
          createElement("p", {
            className: "timeline__period",
            text: "Current"
          }),
          createElement("p", {
            className: "timeline__summary",
            text: "Exploring alumni journeys, mentors, and global opportunities on ALUMON."
          })
        ]
      })
    );
  }

  const skillsSection = document.getElementById("profile-skills-section");
  if (skillsSection) skillsSection.hidden = true;

  const favCount = getFavouriteIds().length;
  const mentorCount = getStoredMentorshipRequests().length;
  const referralCount = getStoredReferralRequests().length;
  setText("#profile-achievements-heading", "Activity Summary");
  renderBadgesList(
    document.getElementById("profile-achievements-list"),
    [
      `${favCount} Saved Alumni`,
      `${mentorCount} Mentorship ${mentorCount === 1 ? "Request" : "Requests"}`,
      `${referralCount} Referral ${referralCount === 1 ? "Request" : "Requests"}`
    ],
    "badge--achievement",
    "No activity yet"
  );

  setText("#profile-mentorship-heading", "Location");
  const mentorInfoBadge = document.querySelector("#profile-mentorship-section .badge--availability");
  if (mentorInfoBadge) {
    mentorInfoBadge.className = "badge badge--availability badge--available";
    mentorInfoBadge.textContent = locationLabel;
  }
  const mentorInfoText = document.querySelector("#profile-mentorship-section .info-card__text");
  if (mentorInfoText) {
    mentorInfoText.textContent = `Discover alumni connected to ${CURRENT_USER.city} on WorldQuest.`;
  }
  const mapLink = document.getElementById("profile-worldquest-link");
  if (mapLink) {
    const label = mapLink.querySelector("span");
    mapLink.hidden = false;
    mapLink.setAttribute("href", `map.html?city=${encodeURIComponent(CURRENT_USER.city)}`);
    if (label) label.textContent = `Explore ${CURRENT_USER.city} on WorldQuest`;
  }
}

/**
 * Renders the standalone pages/profile.html view from `?id=<alumniId>`,
 * or the logged-in student's own profile when no `?id=` is given.
 */
export function initStandaloneProfilePage() {
  const container = document.getElementById("alumni-profile-view");
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const requestedId = cleanString(params.get("id"));

  if (!requestedId || requestedId === CURRENT_USER.id) {
    renderSelfProfile(container);
    return;
  }

  const alumni = getAlumniById(requestedId);

  if (!alumni) {
    clearElement(container);
    container.append(
      createElement("div", {
        className: "empty-state",
        children: [
          createElement("h1", {
            className: "empty-state__title",
            text: "Profile not found"
          }),
          createElement("p", {
            className: "empty-state__description",
            text: `No alumni record exists with ID "${requestedId}". It may have been deleted.`
          }),
          createElement("a", {
            className: "btn btn--primary",
            text: "Back to AlumonDex",
            attrs: { href: "directory.html" }
          })
        ]
      })
    );
    return;
  }

  const rarity = normalizeRarity(alumni.rarity);
  const isMentorOpen = Boolean(alumni.mentorshipAvailable);
  document.title = `${alumni.name} | ALUMON Profile`;

  container.dataset.alumniId = alumni.id;
  container.dataset.rarity = rarity;
  container.dataset.mentorAvailable = String(isMentorOpen);

  const avatar = document.getElementById("profile-avatar");
  if (avatar) {
    avatar.setAttribute("src", buildAvatarFallbackUrl(alumni.name, rarity));
    avatar.setAttribute("alt", `${alumni.name} portrait`);
  }

  const rarityBadge = document.getElementById("profile-rarity-badge");
  if (rarityBadge) {
    rarityBadge.className = `badge badge--rarity badge--${rarity}`;
    rarityBadge.dataset.rarity = rarity;
    rarityBadge.textContent = formatRarity(rarity);
  }

  const availBadge = document.getElementById("profile-availability-badge");
  if (availBadge) {
    availBadge.className = `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`;
    availBadge.textContent = isMentorOpen ? "Mentor Open" : "Mentor Full";
  }

  setText("#profile-name", alumni.name || "Unnamed Alumnus");
  setText("#profile-designation", alumni.designation || "Role unavailable");
  setText("#profile-company", alumni.company || "Company unavailable");

  const yearSpan = document.querySelector("#profile-year span");
  if (yearSpan) {
    yearSpan.textContent = alumni.graduationYear
      ? `Class of ${alumni.graduationYear}`
      : "Graduation year unavailable";
  }

  const locationSpan = document.querySelector("#profile-location span");
  if (locationSpan) {
    locationSpan.textContent = formatLocationWithStatus(alumni);
  }

  const identityBox = container.querySelector(".profile-detail__identity");
  upsertMetaRow(
    identityBox,
    "profile-experience-meta",
    "Experience",
    Number.isFinite(Number(alumni.experience)) && Number(alumni.experience) > 0
      ? `${Number(alumni.experience)} years`
      : "Not specified"
  );
  upsertMetaRow(
    identityBox,
    "profile-email-meta",
    "Email",
    isValidEmail(alumni.email) ? alumni.email : "",
    true
  );

  setText(
    "#profile-about-text",
    cleanString(alumni.about) || "No bio provided yet for this alumnus."
  );

  renderExperienceSummary(document.getElementById("profile-experience-list"), alumni);
  renderBadgesList(
    document.getElementById("profile-skills-list"),
    alumni.techStack,
    "badge--skill",
    "No skills listed"
  );
  renderBadgesList(
    document.getElementById("profile-achievements-list"),
    alumni.achievements,
    "badge--achievement",
    "No achievements listed yet"
  );

  const favBtn = document.getElementById("profile-fav-btn");
  if (favBtn) favBtn.dataset.alumniId = alumni.id;

  const mentorBtn = document.getElementById("profile-mentorship-btn");
  if (mentorBtn) mentorBtn.dataset.alumniId = alumni.id;

  const referralBtn = document.getElementById("profile-referral-btn");
  if (referralBtn) referralBtn.dataset.alumniId = alumni.id;

  setSafeLink(document.getElementById("profile-linkedin-link"), alumni.linkedin, {
    newTab: true,
    hideIfInvalid: true
  });

  // Pre-fill mentorship & referral dialog fields on the standalone profile page.
  const mentorInput = document.getElementById("profile-mentor-selected");
  if (mentorInput) mentorInput.value = `${alumni.name} — ${alumni.company}`;
  const refInput = document.getElementById("profile-referral-alumni");
  if (refInput) refInput.value = `${alumni.name} — ${alumni.company}`;

  // Update WorldQuest link & mentorship availability info box.
  const mapLink = document.getElementById("profile-worldquest-link");
  const mentorInfoText = document.querySelector("#profile-mentorship-section .info-card__text");
  const mentorInfoBadge = document.querySelector("#profile-mentorship-section .badge--availability");

  if (mentorInfoBadge) {
    mentorInfoBadge.className = `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`;
    mentorInfoBadge.textContent = isMentorOpen ? "Open for Requests" : "Currently Unavailable";
  }
  if (mentorInfoText) {
    mentorInfoText.textContent = isMentorOpen
      ? "Open to mentorship and career conversations. Demo requests are saved in your browser."
      : "Currently not accepting new mentorship requests.";
  }
  if (mapLink) {
    const label = mapLink.querySelector("span");
    if (hasValidCoordinates(alumni.latitude, alumni.longitude) && alumni.city) {
      mapLink.hidden = false;
      mapLink.setAttribute("href", `map.html?city=${encodeURIComponent(alumni.city)}`);
      if (label) label.textContent = `Explore ${alumni.city} on WorldQuest`;
    } else {
      mapLink.hidden = true;
    }
  }

  syncFavouriteButtons();
}
