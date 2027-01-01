/**
 * ALUMON — Application Entry Point (js/app.js)
 *
 * Detects the current page via body[data-page], initializes shared data, theme,
 * dialogs, and page-appropriate visual effects, then dynamically loads only
 * the feature modules required for the current page.
 */

import {
  CURRENT_USER,
  initData,
  getDataNotice,
  getAllAlumni,
  getUniqueValues,
  subscribeAlumniChange
} from "./data.js";
import { initTheme } from "./theme.js";
import { initEffects } from "./effects.js";
import { buildAvatarFallbackUrl, debounce, setText, showNotice } from "./utils.js";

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

  // Keep mobile menu trigger aria-expanded in sync (including Escape close).
  const mobileDialog = document.getElementById("mobile-nav-dialog");
  const mobileBtn = document.getElementById("mobile-menu-open-btn");
  if (mobileDialog && mobileBtn) {
    mobileDialog.addEventListener("close", () => {
      mobileBtn.setAttribute("aria-expanded", "false");
    });
  }
}

/* --------------------------------------------------------------------------
 * Sync Current Student Identity Across Shared Shell
 * -------------------------------------------------------------------------- */

function syncCurrentUserUI() {
  const avatarSrc = buildAvatarFallbackUrl(CURRENT_USER.name, "rare");
  const avatarAlt = `${CURRENT_USER.name} avatar`;
  const firstName = CURRENT_USER.name.split(/\s+/)[0] || CURRENT_USER.name;

  const sidebarProfile = document.getElementById("sidebar-user-profile");
  if (sidebarProfile) {
    const img = sidebarProfile.querySelector("img");
    if (img) {
      img.setAttribute("src", avatarSrc);
      img.setAttribute("alt", avatarAlt);
    }
    setText(sidebarProfile.querySelector(".sidebar__profile-name"), CURRENT_USER.name);
    setText(sidebarProfile.querySelector(".sidebar__profile-role"), CURRENT_USER.role);
  }

  const headerProfile = document.getElementById("header-user-profile");
  if (headerProfile) {
    const img = headerProfile.querySelector("img");
    if (img) {
      img.setAttribute("src", avatarSrc);
      img.setAttribute("alt", avatarAlt);
    }
    setText(headerProfile.querySelector(".user-menu__name"), CURRENT_USER.name);
    setText(
      headerProfile.querySelector(".user-menu__role"),
      `${CURRENT_USER.role} · ${CURRENT_USER.city}`
    );
  }

  const welcomeHeading = document.getElementById("welcome-heading");
  if (welcomeHeading) {
    setText(welcomeHeading, `Welcome back, ${firstName}!`);
  }

  const trainerAvatar = document.getElementById("trainer-avatar");
  if (trainerAvatar) {
    trainerAvatar.setAttribute("src", avatarSrc);
    trainerAvatar.setAttribute("alt", avatarAlt);
  }
}

/* --------------------------------------------------------------------------
 * Update Landing Stats from the Single Alumni Collection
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
 * Page-Specific Initializers
 * -------------------------------------------------------------------------- */

async function initDirectoryPage() {
  const [
    { createAlumniCard, renderAlumniGrid, bindCardActions, bindDirectoryViewToggle },
    { renderFavouritesSection, subscribeFavouritesChange },
    { searchAlumni },
    { DEFAULT_FILTERS, filterAlumni, countActiveFilters, sortAlumni, populateSelectOptions },
    { openProfileDialog }
  ] = await Promise.all([
    import("./alumni.js"),
    import("./favourites.js"),
    import("./search.js"),
    import("./filters.js"),
    import("./profile.js")
  ]);

  const grid = document.getElementById("alumni-cards-grid");
  const emptyState = document.getElementById("dex-empty-state");
  const form = document.getElementById("dex-filter-form");
  const searchInput = document.getElementById("dex-search-input");
  const sortSelect = document.getElementById("dex-sort-select");
  const activeCountEl = document.getElementById("dex-active-filter-count");
  const resultsCountEl = document.getElementById("dex-results-count");
  const totalCountEl = document.getElementById("dex-total-count");
  const featuredCountEl = document.getElementById("dex-featured-count");

  const filterElements = {
    name: document.getElementById("filter-name"),
    company: document.getElementById("filter-company"),
    graduationYear: document.getElementById("filter-graduation-year"),
    techStack: document.getElementById("filter-tech-stack"),
    designation: document.getElementById("filter-designation"),
    city: document.getElementById("filter-city"),
    country: document.getElementById("filter-country"),
    rarity: document.getElementById("filter-rarity"),
    mentorshipAvailable: document.getElementById("filter-mentorship")
  };

  const refreshFilterDropdowns = () => {
    populateSelectOptions(filterElements.company, getUniqueValues("company"), "All Companies");
    populateSelectOptions(filterElements.graduationYear, getUniqueValues("graduationYear"), "All Years");
    populateSelectOptions(filterElements.techStack, getUniqueValues("techStack"), "All Technologies");
    populateSelectOptions(filterElements.designation, getUniqueValues("designation"), "All Designations");
    populateSelectOptions(filterElements.city, getUniqueValues("city"), "All Cities");
    populateSelectOptions(filterElements.country, getUniqueValues("country"), "All Countries");
  };

  const readCurrentFilters = () => ({
    ...DEFAULT_FILTERS,
    name: filterElements.name?.value || "",
    company: filterElements.company?.value || "",
    graduationYear: filterElements.graduationYear?.value || "",
    techStack: filterElements.techStack?.value || "",
    designation: filterElements.designation?.value || "",
    city: filterElements.city?.value || "",
    country: filterElements.country?.value || "",
    rarity: filterElements.rarity?.value || "",
    mentorshipAvailable: filterElements.mentorshipAvailable?.value || ""
  });

  const renderDirectory = () => {
    const allAlumni = getAllAlumni();
    const featuredCount = allAlumni.filter(
      (person) => person.rarity === "legendary" || person.rarity === "epic"
    ).length;

    if (totalCountEl) setText(totalCountEl, allAlumni.length);
    if (featuredCountEl) setText(featuredCountEl, featuredCount);

    const query = searchInput?.value || "";
    const filters = readCurrentFilters();
    const sortKey = sortSelect?.value || "featured";

    const searched = searchAlumni(allAlumni, query);
    const filtered = filterAlumni(searched, filters);
    const sorted = sortAlumni(filtered, sortKey);

    const activeCount = countActiveFilters(filters) + (query.trim() ? 1 : 0);
    if (activeCountEl) {
      setText(activeCountEl, `${activeCount} ${activeCount === 1 ? "filter" : "filters"} active`);
    }
    if (resultsCountEl) setText(resultsCountEl, sorted.length);

    renderAlumniGrid(grid, sorted, {
      emptyState,
      cardBuilder: (person) => createAlumniCard(person, { idPrefix: "alumni-card" })
    });
  };

  const refreshFavourites = () => {
    renderFavouritesSection((person) =>
      createAlumniCard(person, { idPrefix: "fav-alumni-card" })
    );
  };

  const clearAllFilters = () => {
    if (form) form.reset();
    if (searchInput) searchInput.value = "";
    Object.values(filterElements).forEach((el) => {
      if (el) el.value = "";
    });
    if (sortSelect) sortSelect.value = "featured";
    renderDirectory();
  };

  const params = new URLSearchParams(window.location.search);
  const initialQuery = params.get("q");
  if (initialQuery && searchInput) {
    searchInput.value = initialQuery;
  }

  refreshFilterDropdowns();
  bindCardActions({ onViewProfile: openProfileDialog });
  bindDirectoryViewToggle();

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      renderDirectory();
    });
    form.addEventListener("reset", () => {
      window.setTimeout(renderDirectory, 0);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", debounce(renderDirectory, 160));
  }

  if (filterElements.name) {
    filterElements.name.addEventListener("input", debounce(renderDirectory, 160));
  }

  Object.entries(filterElements).forEach(([key, el]) => {
    if (el && key !== "name") {
      el.addEventListener("change", renderDirectory);
    }
  });

  if (sortSelect) {
    sortSelect.addEventListener("change", renderDirectory);
  }

  document.querySelectorAll("[data-action='clear-filters']").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      clearAllFilters();
    });
  });

  subscribeFavouritesChange(refreshFavourites);
  subscribeAlumniChange(() => {
    refreshFilterDropdowns();
    renderDirectory();
    refreshFavourites();
  });

  renderDirectory();
  refreshFavourites();
}

async function initProfilePage() {
  const [
    { bindCardActions },
    { initStandaloneProfilePage },
    { initProfileRequestForms }
  ] = await Promise.all([
    import("./alumni.js"),
    import("./profile.js"),
    import("./mentorship.js")
  ]);
  bindCardActions();
  initStandaloneProfilePage();
  initProfileRequestForms();
}

async function initCurrentPage(page) {
  if (page !== "landing") {
    const { initGlobalSearch } = await import("./search.js");
    initGlobalSearch();
  }

  switch (page) {
    case "directory":
      await initDirectoryPage();
      break;
    case "profile":
      await initProfilePage();
      break;
    case "dashboard": {
      const [{ bindCardActions }, { initDashboardPage }] = await Promise.all([
        import("./alumni.js"),
        import("./dashboard.js")
      ]);
      bindCardActions();
      initDashboardPage();
      break;
    }
    case "map": {
      const { initWorldQuestMap } = await import("./map.js");
      initWorldQuestMap();
      break;
    }
    case "mentorship": {
      const { initMentorshipPage } = await import("./mentorship.js");
      initMentorshipPage();
      break;
    }
    case "admin": {
      const { initAdminPage } = await import("./admin.js");
      initAdminPage();
      break;
    }
    case "landing":
    default:
      break;
  }
}

async function bootstrap() {
  const page = document.body.dataset.page || "landing";

  initData();
  syncCurrentUserUI();
  initTheme({ onCloseSettings: () => closeDialog("settings-dialog") });
  wireSharedDialogs();
  initEffects(page);
  updateSharedCounts();
  subscribeAlumniChange(updateSharedCounts);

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
