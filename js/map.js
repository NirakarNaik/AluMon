/**
 * ALUMON — WorldQuest Global Alumni Map Module (js/map.js)
 *
 * Uses pinned Leaflet 1.9.4 + OpenStreetMap tiles (with attribution) and
 * Leaflet.markercluster 1.5.3. Never invents coordinates — alumni missing
 * valid latitude/longitude are listed explicitly as "location unavailable".
 */

import { getAllAlumni, getUniqueValues, subscribeAlumniChange } from "./data.js";
import { populateSelectOptions } from "./filters.js";
import {
  ALLOWED_RARITIES,
  buildAvatarFallbackUrl,
  cleanString,
  clearElement,
  createElement,
  debounce,
  formatRarity,
  hasValidCoordinates,
  isLibraryAvailable,
  normalizeText,
  reportMissingLibrary
} from "./utils.js";

const RARITY_COLOR = Object.freeze({
  common: "#64748b",
  rare: "#2a75bb",
  epic: "#8b3dff",
  legendary: "#f59e0b"
});

const DEFAULT_CENTER = [20.5937, 78.9629];
const DEFAULT_ZOOM = 2;

const LOCATION_ALIASES = Object.freeze({
  bengaluru: ["bangalore", "blr"],
  mumbai: ["bombay"],
  chennai: ["madras"],
  gurugram: ["gurgaon"],
  usa: ["united states", "united states of america", "us", "america"],
  uk: ["united kingdom", "britain", "great britain", "england"],
  uae: ["united arab emirates"]
});

function cleanSearchText(value) {
  return normalizeText(String(value ?? "").replace(/[,./-]+/g, " "));
}

function getLocationSearchText(person) {
  const city = cleanSearchText(person.city);
  const country = cleanSearchText(person.country);
  const extras = [
    ...(LOCATION_ALIASES[city] || []),
    ...(LOCATION_ALIASES[country] || [])
  ];
  return [city, country, ...extras].filter(Boolean).join(" ");
}

function matchesLocationQuery(person, rawQuery) {
  const query = cleanSearchText(rawQuery);
  if (!query) return true;
  const haystack = getLocationSearchText(person);
  if (haystack.includes(query)) return true;
  const tokens = query.split(" ").filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

let mapInitialized = false;
let leafletMap = null;
let clusterLayer = null;

function normalizeRarity(value) {
  const key = normalizeText(value);
  return ALLOWED_RARITIES.includes(key) ? key : "common";
}

function getCityKey(city, country) {
  return `${normalizeText(city)}|${normalizeText(country)}`;
}

/**
 * Counts occurrences of string values and returns the top N sorted descending.
 * @param {string[]} values
 * @param {number} [limit=5]
 * @returns {string[]}
 */
function topValues(values, limit = 5) {
  const counts = new Map();
  for (const raw of values) {
    const cleaned = cleanString(raw);
    if (!cleaned) continue;
    counts.set(cleaned, (counts.get(cleaned) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label]) => label);
}

/**
 * Groups mapped alumni records by city + country using their real coordinates.
 * @param {object[]} mappedList
 * @returns {Array<{ key: string, city: string, country: string, lat: number, lng: number, alumni: object[] }>}
 */
function groupByCity(mappedList) {
  const groups = new Map();

  for (const person of mappedList) {
    const city = cleanString(person.city) || "Unknown City";
    const country = cleanString(person.country) || "Unknown Country";
    const key = getCityKey(city, country);

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        city,
        country,
        lat: Number(person.latitude),
        lng: Number(person.longitude),
        alumni: []
      });
    }
    groups.get(key).alumni.push(person);
  }

  return [...groups.values()].sort(
    (a, b) => b.alumni.length - a.alumni.length || a.city.localeCompare(b.city)
  );
}

/**
 * Initializes the WorldQuest page once, ONLY if `#alumni-world-map` exists.
 */
export function initWorldQuestMap() {
  const mapContainer = document.getElementById("alumni-world-map");
  if (!mapContainer || mapInitialized) return;
  mapInitialized = true;

  // Controls & stats
  const totalAlumniEl = document.getElementById("map-total-alumni");
  const totalCitiesEl = document.getElementById("map-total-cities");
  const totalCountriesEl = document.getElementById("map-total-countries");
  const topCityEl = document.getElementById("map-top-city");

  const viewMapBtn = document.getElementById("map-view-map-btn");
  const viewListBtn = document.getElementById("map-view-list-btn");
  const zoomInBtn = document.getElementById("map-zoom-in-btn");
  const zoomOutBtn = document.getElementById("map-zoom-out-btn");
  const resetMapBtn = document.getElementById("map-reset-btn");

  const filterForm = document.getElementById("map-filter-form");
  const searchInput = document.getElementById("map-search-input");
  const yearSelect = document.getElementById("map-filter-year");
  const companySelect = document.getElementById("map-filter-company");
  const stackSelect = document.getElementById("map-filter-stack");
  const countrySelect = document.getElementById("map-filter-country");
  const mentorshipSelect = document.getElementById("map-filter-mentorship");

  const emptyState = document.getElementById("map-empty-state");
  const listViewEl = document.getElementById("map-list-view");
  const unmappedListEl = document.getElementById("map-unmapped-list");
  const unmappedCountEl = document.getElementById("map-unmapped-count");

  // City side panel
  const cityPanel = document.getElementById("map-city-panel");
  const cityHeadingEl = document.getElementById("city-panel-heading");
  const cityCountryEl = document.getElementById("city-panel-country");
  const cityCountEl = document.getElementById("city-panel-count");
  const cityCompaniesEl = document.getElementById("city-top-companies");
  const cityStacksEl = document.getElementById("city-top-stacks");
  const cityAlumniListEl = document.getElementById("city-alumni-list");

  const hotspotsGrid = document.getElementById("hotspots-grid");

  const hasLeaflet = isLibraryAvailable("L") && typeof window.L.map === "function";
  const hasCluster = hasLeaflet && typeof window.L.markerClusterGroup === "function";

  let selectedCityKey = null;

  // Create Leaflet map safely once (fallback message if CDN failed).
  if (hasLeaflet) {
    clearElement(mapContainer);
    const defaultLat = Number(mapContainer.dataset.defaultLat) || DEFAULT_CENTER[0];
    const defaultLng = Number(mapContainer.dataset.defaultLng) || DEFAULT_CENTER[1];
    const defaultZoom = Number(mapContainer.dataset.defaultZoom) || DEFAULT_ZOOM;

    leafletMap = window.L.map(mapContainer, {
      center: [defaultLat, defaultLng],
      zoom: defaultZoom,
      minZoom: 2,
      worldCopyJump: true
    });

    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18
    }).addTo(leafletMap);

    clusterLayer = hasCluster
      ? window.L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48 })
      : window.L.layerGroup();

    leafletMap.addLayer(clusterLayer);

    // Ensure Leaflet measures the visible container accurately after CSS layout.
    window.setTimeout(() => leafletMap?.invalidateSize(), 120);

    if (!hasCluster) {
      reportMissingLibrary("Leaflet.markercluster (markers will still show without clustering)");
    }
  } else {
    reportMissingLibrary("Leaflet map library", mapContainer);
  }

  /* ------------------------------------------------------------------------
   * Dynamic Filter Dropdowns & Filtering
   * ------------------------------------------------------------------------ */

  function refreshFilterDropdowns() {
    populateSelectOptions(yearSelect, getUniqueValues("graduationYear"), "All Years");
    populateSelectOptions(companySelect, getUniqueValues("company"), "All Companies");
    populateSelectOptions(stackSelect, getUniqueValues("techStack"), "All Technologies");
    populateSelectOptions(countrySelect, getUniqueValues("country"), "All Countries");
  }

  function getFilteredAlumni() {
    const query = searchInput?.value || "";
    const year = cleanString(yearSelect?.value || "");
    const company = normalizeText(companySelect?.value || "");
    const skill = normalizeText(stackSelect?.value || "");
    const country = normalizeText(countrySelect?.value || "");
    const mentorship = normalizeText(mentorshipSelect?.value || "");

    return getAllAlumni().filter((person) => {
      if (query && !matchesLocationQuery(person, query)) return false;
      if (year && cleanString(person.graduationYear) !== year) return false;
      if (company && normalizeText(person.company) !== company) return false;
      if (country && normalizeText(person.country) !== country) return false;
      if (skill) {
        const skills = Array.isArray(person.techStack) ? person.techStack : [];
        if (!skills.some((s) => normalizeText(s) === skill)) return false;
      }
      if (mentorship === "true" && !person.mentorshipAvailable) return false;
      if (mentorship === "false" && person.mentorshipAvailable) return false;
      return true;
    });
  }

  function hasActiveFilters() {
    return Boolean(
      cleanSearchText(searchInput?.value || "") ||
      cleanString(yearSelect?.value || "") ||
      cleanString(companySelect?.value || "") ||
      cleanString(stackSelect?.value || "") ||
      cleanString(countrySelect?.value || "") ||
      cleanString(mentorshipSelect?.value || "")
    );
  }

  function resetMapViewport() {
    if (!leafletMap || mapContainer.hidden) return;
    const lat = Number(mapContainer.dataset.defaultLat) || DEFAULT_CENTER[0];
    const lng = Number(mapContainer.dataset.defaultLng) || DEFAULT_CENTER[1];
    const zoom = Number(mapContainer.dataset.defaultZoom) || DEFAULT_ZOOM;
    leafletMap.setView([lat, lng], zoom, { animate: true });
  }

  function fitMapToGroups(cityGroups) {
    if (!leafletMap || mapContainer.hidden) return;
    if (!hasActiveFilters()) {
      resetMapViewport();
      return;
    }
    if (cityGroups.length === 0) return;
    if (cityGroups.length === 1) {
      leafletMap.setView([cityGroups[0].lat, cityGroups[0].lng], 6, { animate: true });
      return;
    }
    const bounds = cityGroups.map((g) => [g.lat, g.lng]);
    if (typeof window.L?.latLngBounds === "function") {
      leafletMap.fitBounds(window.L.latLngBounds(bounds), {
        padding: [48, 48],
        maxZoom: 6,
        animate: true
      });
    }
  }

  /* ------------------------------------------------------------------------
   * City Side Panel Rendering
   * ------------------------------------------------------------------------ */

  function renderCityPanel(cityGroup) {
    if (!cityPanel) return;

    if (!cityGroup) {
      if (cityHeadingEl) cityHeadingEl.textContent = "No City Selected";
      if (cityCountryEl) cityCountryEl.textContent = "Adjust filters or click a marker";
      if (cityCountEl) cityCountEl.textContent = "0 Alumni";
      if (cityCompaniesEl) clearElement(cityCompaniesEl);
      if (cityStacksEl) clearElement(cityStacksEl);
      if (cityAlumniListEl) {
        clearElement(cityAlumniListEl);
        cityAlumniListEl.append(
          createElement("p", {
            className: "city-panel__country",
            text: "No mapped alumni match the current filters."
          })
        );
      }
      return;
    }

    selectedCityKey = cityGroup.key;
    cityPanel.dataset.city = cityGroup.city;
    cityPanel.dataset.country = cityGroup.country;
    cityPanel.dataset.lat = String(cityGroup.lat);
    cityPanel.dataset.lng = String(cityGroup.lng);

    if (cityHeadingEl) cityHeadingEl.textContent = cityGroup.city;
    if (cityCountryEl) cityCountryEl.textContent = cityGroup.country;
    if (cityCountEl) {
      const count = cityGroup.alumni.length;
      cityCountEl.textContent = `${count} ${count === 1 ? "Alumnus" : "Alumni"}`;
    }

    if (cityCompaniesEl) {
      clearElement(cityCompaniesEl);
      for (const company of topValues(cityGroup.alumni.map((a) => a.company), 5)) {
        cityCompaniesEl.append(createElement("li", { className: "badge badge--skill", text: company }));
      }
    }

    if (cityStacksEl) {
      clearElement(cityStacksEl);
      const allSkills = cityGroup.alumni.flatMap((a) => a.techStack || []);
      for (const stack of topValues(allSkills, 6)) {
        cityStacksEl.append(createElement("li", { className: "badge badge--skill", text: stack }));
      }
    }

    if (cityAlumniListEl) {
      clearElement(cityAlumniListEl);
      const fragment = document.createDocumentFragment();

      for (const person of cityGroup.alumni) {
        const rarity = normalizeRarity(person.rarity);
        const isMentorOpen = Boolean(person.mentorshipAvailable);

        fragment.append(
          createElement("article", {
            className: `alumni-card alumni-card--compact alumni-card--${rarity}`,
            attrs: { role: "listitem" },
            dataset: { alumniId: person.id, rarity },
            children: [
              createElement("div", {
                className: "alumni-card__header",
                children: [
                  createElement("span", {
                    className: `badge badge--rarity badge--${rarity}`,
                    text: formatRarity(rarity)
                  }),
                  createElement("span", {
                    className: `badge badge--availability ${isMentorOpen ? "badge--available" : "badge--unavailable"}`,
                    text: isMentorOpen ? "Mentor Open" : "Mentor Full"
                  })
                ]
              }),
              createElement("div", {
                className: "alumni-card__body",
                children: [
                  createElement("img", {
                    className: "avatar avatar--sm",
                    attrs: {
                      src: buildAvatarFallbackUrl(person.name, rarity),
                      alt: `${person.name} portrait`,
                      width: 40,
                      height: 40
                    }
                  }),
                  createElement("div", {
                    className: "alumni-card__identity",
                    children: [
                      createElement("h5", { className: "alumni-card__name", text: person.name }),
                      createElement("p", {
                        className: "alumni-card__designation",
                        text: `${person.designation} · ${person.company}`
                      })
                    ]
                  })
                ]
              }),
              createElement("div", {
                className: "alumni-card__footer",
                children: [
                  createElement("span", {
                    className: "alumni-card__year",
                    text: person.graduationYear ? String(person.graduationYear) : "—"
                  }),
                  createElement("a", {
                    className: "btn btn--secondary",
                    text: "View Profile",
                    attrs: { href: `profile.html?id=${encodeURIComponent(person.id)}` }
                  })
                ]
              })
            ]
          })
        );
      }
      cityAlumniListEl.append(fragment);
    }
  }

  function focusCityGroup(cityGroup) {
    renderCityPanel(cityGroup);
    if (leafletMap && cityGroup) {
      leafletMap.setView([cityGroup.lat, cityGroup.lng], 6, { animate: true });
    }
  }

  /* ------------------------------------------------------------------------
   * Map Markers, List View, Hotspots & Unmapped Alumni
   * ------------------------------------------------------------------------ */

  function renderMarkers(cityGroups) {
    if (!leafletMap || !clusterLayer) return;
    clusterLayer.clearLayers();

    for (const group of cityGroups) {
      for (const person of group.alumni) {
        const rarity = normalizeRarity(person.rarity);
        const color = RARITY_COLOR[rarity] || RARITY_COLOR.common;

        const marker = window.L.circleMarker([group.lat, group.lng], {
          radius: rarity === "legendary" ? 11 : rarity === "epic" ? 9 : 8,
          fillColor: color,
          color: "#1c2333",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.92
        });

        // Build popup content safely via DOM node (never HTML strings with untrusted data).
        const popupNode = createElement("div", {
          children: [
            createElement("strong", { text: `${group.city}, ${group.country}` }),
            createElement("p", { text: `${person.name} — ${person.designation} (${person.company})` }),
            createElement("a", {
              text: "View Profile",
              attrs: { href: `profile.html?id=${encodeURIComponent(person.id)}` }
            })
          ]
        });

        marker.bindPopup(popupNode);
        marker.on("click", () => renderCityPanel(group));
        clusterLayer.addLayer(marker);
      }
    }
  }

  function renderListView(cityGroups) {
    if (!listViewEl) return;
    clearElement(listViewEl);

    if (cityGroups.length === 0) {
      listViewEl.append(
        createElement("div", {
          className: "empty-state",
          children: [
            createElement("h3", { className: "empty-state__title", text: "No mapped cities match" }),
            createElement("p", {
              className: "empty-state__description",
              text: "Try clearing or widening your WorldQuest filters."
            })
          ]
        })
      );
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const group of cityGroups) {
      const card = createElement("article", {
        className: "hotspot-card",
        attrs: { role: "listitem" },
        children: [
          createElement("div", {
            className: "hotspot-card__header",
            children: [
              createElement("h3", { className: "hotspot-card__city", text: group.city }),
              createElement("p", { className: "hotspot-card__country", text: group.country })
            ]
          }),
          createElement("dl", {
            className: "hotspot-card__stats",
            children: [
              createElement("div", {
                className: "hotspot-card__stat",
                children: [
                  createElement("dt", { text: "Alumni" }),
                  createElement("dd", { text: String(group.alumni.length) })
                ]
              }),
              createElement("div", {
                className: "hotspot-card__stat",
                children: [
                  createElement("dt", { text: "Top Company" }),
                  createElement("dd", { text: topValues(group.alumni.map((a) => a.company), 1)[0] || "—" })
                ]
              })
            ]
          }),
          createElement("button", {
            className: "btn btn--secondary",
            text: "View City Alumni",
            attrs: { type: "button" },
            dataset: { action: "explore-city-key", cityKey: group.key }
          })
        ]
      });
      fragment.append(card);
    }

    listViewEl.append(fragment);
  }

  function renderHotspots(cityGroups) {
    if (!hotspotsGrid) return;
    clearElement(hotspotsGrid);

    const topGroups = cityGroups.slice(0, 8);
    if (topGroups.length === 0) {
      hotspotsGrid.append(
        createElement("p", {
          className: "city-panel__country",
          text: "No hotspot cities available for the current filters."
        })
      );
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const group of topGroups) {
      fragment.append(
        createElement("article", {
          className: "hotspot-card",
          attrs: { role: "listitem" },
          dataset: { city: group.city, country: group.country },
          children: [
            createElement("div", {
              className: "hotspot-card__header",
              children: [
                createElement("h3", { className: "hotspot-card__city", text: group.city }),
                createElement("p", { className: "hotspot-card__country", text: group.country })
              ]
            }),
            createElement("dl", {
              className: "hotspot-card__stats",
              children: [
                createElement("div", {
                  className: "hotspot-card__stat",
                  children: [
                    createElement("dt", { text: "Alumni" }),
                    createElement("dd", { text: String(group.alumni.length) })
                  ]
                }),
                createElement("div", {
                  className: "hotspot-card__stat",
                  children: [
                    createElement("dt", { text: "Top Company" }),
                    createElement("dd", { text: topValues(group.alumni.map((a) => a.company), 1)[0] || "—" })
                  ]
                })
              ]
            }),
            createElement("button", {
              className: "btn btn--secondary",
              text: "Explore",
              attrs: { type: "button" },
              dataset: { action: "explore-city-key", cityKey: group.key }
            })
          ]
        })
      );
    }

    hotspotsGrid.append(fragment);
  }

  function renderUnmapped(unmappedList) {
    if (unmappedCountEl) {
      unmappedCountEl.textContent = `${unmappedList.length} unmapped`;
    }
    if (!unmappedListEl) return;

    clearElement(unmappedListEl);
    if (unmappedList.length === 0) {
      unmappedListEl.append(
        createElement("p", {
          className: "city-panel__country",
          text: "All matching alumni have valid map coordinates."
        })
      );
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const person of unmappedList) {
      fragment.append(
        createElement("article", {
          className: "request-card",
          attrs: { role: "listitem" },
          children: [
            createElement("div", {
              children: [
                createElement("h3", { className: "request-card__title", text: person.name }),
                createElement("p", {
                  className: "request-card__meta",
                  text: `${person.designation} · ${person.company} · ${person.city || person.country || "—"} — location unavailable`
                })
              ]
            }),
            createElement("a", {
              className: "btn btn--ghost",
              text: "View Profile",
              attrs: { href: `profile.html?id=${encodeURIComponent(person.id)}` }
            })
          ]
        })
      );
    }
    unmappedListEl.append(fragment);
  }

  /* ------------------------------------------------------------------------
   * Main Refresh Pipeline
   * ------------------------------------------------------------------------ */

  let currentCityGroups = [];

  function refreshMap(options = {}) {
    const { fitView = false } = options;
    const filtered = getFilteredAlumni();
    const mapped = filtered.filter((p) => hasValidCoordinates(p.latitude, p.longitude));
    const unmapped = filtered.filter((p) => !hasValidCoordinates(p.latitude, p.longitude));
    currentCityGroups = groupByCity(mapped);

    const countryCount = new Set(mapped.map((p) => cleanString(p.country)).filter(Boolean)).size;
    if (totalAlumniEl) totalAlumniEl.textContent = String(mapped.length);
    if (totalCitiesEl) totalCitiesEl.textContent = String(currentCityGroups.length);
    if (totalCountriesEl) totalCountriesEl.textContent = String(countryCount);
    if (topCityEl) topCityEl.textContent = currentCityGroups[0]?.city || "—";

    if (emptyState) {
      emptyState.hidden = mapped.length > 0 || mapContainer.hidden;
    }

    renderMarkers(currentCityGroups);
    renderListView(currentCityGroups);
    renderHotspots(currentCityGroups);
    renderUnmapped(unmapped);

    // Keep selected city if it still matches; otherwise pick the top city.
    const nextCity =
      currentCityGroups.find((g) => g.key === selectedCityKey) ||
      currentCityGroups[0] ||
      null;
    renderCityPanel(nextCity);

    if (fitView) {
      fitMapToGroups(currentCityGroups);
    }
  }

  /* ------------------------------------------------------------------------
   * Event Wiring
   * ------------------------------------------------------------------------ */

  function setViewMode(mode) {
    const isList = mode === "list";
    mapContainer.hidden = isList;
    if (listViewEl) listViewEl.hidden = !isList;
    if (emptyState) {
      emptyState.hidden = isList || currentCityGroups.length > 0;
    }

    if (viewMapBtn) {
      viewMapBtn.classList.toggle("is-active", !isList);
      viewMapBtn.classList.toggle("btn--secondary", !isList);
      viewMapBtn.classList.toggle("btn--ghost", isList);
      viewMapBtn.setAttribute("aria-pressed", String(!isList));
    }
    if (viewListBtn) {
      viewListBtn.classList.toggle("is-active", isList);
      viewListBtn.classList.toggle("btn--secondary", isList);
      viewListBtn.classList.toggle("btn--ghost", !isList);
      viewListBtn.setAttribute("aria-pressed", String(isList));
    }

    if (!isList && leafletMap) {
      window.setTimeout(() => leafletMap.invalidateSize(), 50);
    }
  }

  if (viewMapBtn) viewMapBtn.addEventListener("click", () => setViewMode("map"));
  if (viewListBtn) viewListBtn.addEventListener("click", () => setViewMode("list"));

  if (zoomInBtn) zoomInBtn.addEventListener("click", () => leafletMap?.zoomIn());
  if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => leafletMap?.zoomOut());
  if (resetMapBtn) {
    resetMapBtn.addEventListener("click", resetMapViewport);
  }

  const clearAllFilters = () => {
    if (filterForm) filterForm.reset();
    if (searchInput) searchInput.value = "";
    [yearSelect, companySelect, stackSelect, countrySelect, mentorshipSelect].forEach((el) => {
      if (el) el.value = "";
    });
    selectedCityKey = null;
    refreshMap({ fitView: true });
  };

  if (filterForm) {
    filterForm.addEventListener("submit", (event) => {
      event.preventDefault();
      refreshMap({ fitView: true });
    });
    filterForm.addEventListener("reset", () => {
      window.setTimeout(() => {
        selectedCityKey = null;
        refreshMap({ fitView: true });
      }, 0);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", debounce(() => refreshMap({ fitView: true }), 160));
  }

  [yearSelect, companySelect, stackSelect, countrySelect, mentorshipSelect].forEach((el) => {
    if (el) el.addEventListener("change", () => refreshMap({ fitView: true }));
  });

  document.querySelectorAll("[data-action='clear-map-filters']").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      clearAllFilters();
    });
  });

  // Delegated click handler for Hotspots and List View city cards
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action='explore-city-key']");
    if (!btn) return;
    const key = btn.getAttribute("data-city-key");
    const targetGroup = currentCityGroups.find((g) => g.key === key);
    if (targetGroup) {
      setViewMode("map");
      focusCityGroup(targetGroup);
      cityPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  refreshFilterDropdowns();
  refreshMap();

  // Support deep link from Profile page: map.html?city=Bengaluru
  const params = new URLSearchParams(window.location.search);
  const requestedCity = normalizeText(params.get("city"));
  if (requestedCity) {
    const match = currentCityGroups.find((g) => normalizeText(g.city) === requestedCity);
    if (match) focusCityGroup(match);
  }

  subscribeAlumniChange(() => {
    refreshFilterDropdowns();
    refreshMap();
  });
}
