/**
 * ALUMON — Trainer Dashboard & Analytics Module (js/dashboard.js)
 *
 * Calculates live totals, featured alumni, recent activity, XP progress, and
 * 4 Chart.js 4.4.1 visualisations directly from stored data:
 *   1. Alumni by Graduation Year
 *   2. Popular Tech Stacks
 *   3. Top Companies
 *   4. Alumni by Location (Country)
 *
 * Never creates a chart instance twice and handles empty data or CDN failures
 * gracefully.
 */

import { getAllAlumni, getAlumniById, subscribeAlumniChange } from "./data.js";
import { createCompactAlumniCard } from "./alumni.js";
import { getFavouriteIds, subscribeFavouritesChange, syncFavouriteButtons } from "./favourites.js";
import { getStoredMentorshipRequests, getStoredReferralRequests } from "./storage.js";
import {
  ALLOWED_RARITIES,
  RARITY_RANK,
  buildAvatarFallbackUrl,
  cleanString,
  clearElement,
  createElement,
  formatDate,
  formatRarity,
  isLibraryAvailable,
  normalizeText,
  setText
} from "./utils.js";

const chartInstances = new Map();

function countEntries(values, limit = 8) {
  const counts = new Map();
  for (const raw of values) {
    const label = cleanString(raw);
    if (!label) continue;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

/**
 * Computes all dashboard totals and chart datasets from the alumni array.
 * Pure helper (easy to test without a browser).
 *
 * @param {object[]} alumni
 */
export function computeDashboardStats(alumni = []) {
  const list = Array.isArray(alumni) ? alumni : [];
  const availableMentors = list.filter((p) => p.mentorshipAvailable).length;
  const companiesSet = new Set(list.map((p) => cleanString(p.company)).filter(Boolean));
  const countriesSet = new Set(list.map((p) => cleanString(p.country)).filter(Boolean));

  const yearMap = new Map();
  for (const person of list) {
    if (!person.graduationYear) continue;
    const year = String(person.graduationYear);
    yearMap.set(year, (yearMap.get(year) || 0) + 1);
  }
  const byYear = [...yearMap.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));

  const bySkill = countEntries(
    list.flatMap((p) => (Array.isArray(p.techStack) ? p.techStack : [])),
    8
  );
  const byCompany = countEntries(list.map((p) => p.company), 7);
  const byLocation = countEntries(list.map((p) => p.country), 8);

  return {
    totalAlumni: list.length,
    availableMentors,
    companies: companiesSet.size,
    countries: countriesSet.size,
    byYear,
    bySkill,
    byCompany,
    byLocation
  };
}

function getChartColors() {
  const isDark = document.documentElement.getAttribute("data-theme") === "twilight";
  return {
    text: isDark ? "#f8fafc" : "#1c2333",
    grid: isDark ? "rgba(148, 163, 184, 0.2)" : "rgba(28, 35, 51, 0.14)",
    palette: [
      "#2a75bb",
      "#ffcb05",
      "#4dad5b",
      "#e3350d",
      "#8b3dff",
      "#30a7d7",
      "#f59e0b",
      "#ec4899"
    ]
  };
}

function destroyChart(canvasId) {
  const existing = chartInstances.get(canvasId);
  if (existing && typeof existing.destroy === "function") {
    existing.destroy();
  }
  chartInstances.delete(canvasId);

  const canvas = document.getElementById(canvasId);
  if (canvas && isLibraryAvailable("Chart") && typeof window.Chart.getChart === "function") {
    const registered = window.Chart.getChart(canvas);
    if (registered) registered.destroy();
  }
}

function showChartFallback(canvasId, message) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  canvas.hidden = true;

  const body = canvas.parentElement;
  if (!body) return;
  let note = body.querySelector("[data-chart-fallback]");
  if (!note) {
    note = createElement("p", {
      className: "chart-card__subtitle",
      attrs: { "data-chart-fallback": "true" }
    });
    body.append(note);
  }
  note.hidden = false;
  note.textContent = message;
}

function clearChartFallback(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  canvas.hidden = false;
  const note = canvas.parentElement?.querySelector("[data-chart-fallback]");
  if (note) note.hidden = true;
}

/**
 * Safely destroys any previous chart on `canvasId` before drawing a new one.
 */
function renderChart(canvasId, entries, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  if (!isLibraryAvailable("Chart")) {
    showChartFallback(canvasId, "Chart.js could not be loaded. Check your internet connection.");
    return;
  }

  if (!Array.isArray(entries) || entries.length === 0) {
    showChartFallback(canvasId, "No alumni data available yet for this chart.");
    return;
  }

  clearChartFallback(canvasId);
  destroyChart(canvasId);

  if (canvas.parentElement) {
    canvas.parentElement.style.position = "relative";
    canvas.parentElement.style.height = "240px";
  }

  const colors = getChartColors();
  const labels = entries.map(([label]) => label);
  const data = entries.map(([, count]) => count);

  const isDoughnut = config.type === "doughnut";
  const isHorizontal = Boolean(config.horizontal);

  const chart = new window.Chart(canvas, {
    type: config.type,
    data: {
      labels,
      datasets: [
        {
          label: config.label,
          data,
          backgroundColor: isDoughnut ? colors.palette : config.color || colors.palette[0],
          borderColor: "#1c2333",
          borderWidth: 2,
          borderRadius: isDoughnut ? 0 : 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: isHorizontal ? "y" : "x",
      plugins: {
        legend: {
          display: isDoughnut,
          position: "bottom",
          labels: {
            color: colors.text,
            font: { weight: "bold" }
          }
        }
      },
      scales: isDoughnut
        ? {}
        : {
            x: {
              ticks: { color: colors.text, precision: 0 },
              grid: { color: colors.grid }
            },
            y: {
              beginAtZero: true,
              ticks: { color: colors.text, precision: 0 },
              grid: { color: colors.grid }
            }
          }
    }
  });

  chartInstances.set(canvasId, chart);
}

/* --------------------------------------------------------------------------
 * Page Initializer
 * -------------------------------------------------------------------------- */

export function initDashboardPage() {
  const statsSection = document.getElementById("dashboard-stats");
  if (!statsSection) return;

  const badgeEl = document.querySelector("#dashboard-analytics .badge--busy");
  if (badgeEl) {
    badgeEl.textContent = isLibraryAvailable("Chart") ? "Live Charts" : "Chart.js Unavailable";
  }

  function renderStatsAndXp(stats, alumni) {
    setText("#stat-total-alumni [data-count-target='total-alumni']", stats.totalAlumni);
    setText("#stat-available-mentors [data-count-target='available-mentors']", stats.availableMentors);
    setText("#stat-companies [data-count-target='companies']", stats.companies);
    setText("#stat-countries [data-count-target='countries']", stats.countries);

    const favCount = getFavouriteIds().length;
    const reqCount = getStoredMentorshipRequests().length + getStoredReferralRequests().length;
    const xp = 100 + alumni.length * 10 + favCount * 50 + reqCount * 75;
    const level = Math.floor(xp / 500) + 1;
    const nextGoal = level * 500;
    const remaining = Math.max(0, nextGoal - xp);

    setText("#trainer-level", `Level ${level}`);
    setText("#trainer-xp-value", `${xp} / ${nextGoal} XP`);
    const progress = document.getElementById("trainer-xp-progress");
    if (progress) {
      progress.max = nextGoal;
      progress.value = xp;
    }
    setText(".trainer-xp__hint", `${remaining} XP remaining to reach Level ${level + 1}.`);
  }

  function renderFeaturedAlumni(alumni) {
    const row = document.getElementById("featured-alumni-row");
    if (!row) return;
    clearElement(row);

    if (alumni.length === 0) {
      row.append(
        createElement("p", {
          className: "empty-state__description",
          text: "No alumni records yet. Add records from the Admin Panel to feature them here."
        })
      );
      return;
    }

    const featured = [...alumni]
      .sort(
        (a, b) =>
          (RARITY_RANK[normalizeText(b.rarity)] || 0) - (RARITY_RANK[normalizeText(a.rarity)] || 0) ||
          (Number(b.experience) || 0) - (Number(a.experience) || 0)
      )
      .slice(0, 4);

    const fragment = document.createDocumentFragment();
    for (const person of featured) {
      fragment.append(createCompactAlumniCard(person, { useDialog: false }));
    }
    row.append(fragment);
    syncFavouriteButtons();
  }

  function renderActivity(alumni) {
    // 1. Recently Added / Latest Batch Alumni
    const alumniList = document.getElementById("recent-alumni-list");
    if (alumniList) {
      clearElement(alumniList);
      const latest = [...alumni].slice(-3).reverse();
      if (latest.length === 0) {
        alumniList.append(
          createElement("li", {
            className: "activity-list__item",
            text: "No alumni profiles added yet."
          })
        );
      } else {
        for (const person of latest) {
          const rarity = ALLOWED_RARITIES.includes(normalizeText(person.rarity))
            ? normalizeText(person.rarity)
            : "common";
          alumniList.append(
            createElement("li", {
              className: "activity-list__item",
              children: [
                createElement("img", {
                  className: "avatar avatar--sm",
                  attrs: {
                    src: buildAvatarFallbackUrl(person.name, rarity),
                    alt: `${person.name} avatar`,
                    width: 36,
                    height: 36
                  }
                }),
                createElement("div", {
                  className: "activity-list__content",
                  children: [
                    createElement("p", {
                      className: "activity-list__text",
                      children: [
                        createElement("a", {
                          className: "activity-list__name",
                          text: person.name,
                          attrs: { href: `profile.html?id=${encodeURIComponent(person.id)}` }
                        }),
                        document.createTextNode(` · ${person.company} (${person.graduationYear || "—"})`)
                      ]
                    })
                  ]
                }),
                createElement("span", {
                  className: `badge badge--rarity badge--${rarity}`,
                  text: formatRarity(rarity)
                })
              ]
            })
          );
        }
      }
    }

    // 2. Recent Requests (mentorship + referrals)
    const reqList = document.getElementById("recent-requests-list");
    if (reqList) {
      clearElement(reqList);
      const combined = [
        ...getStoredMentorshipRequests().map((r) => ({ ...r, type: "Mentorship" })),
        ...getStoredReferralRequests().map((r) => ({ ...r, type: "Referral" }))
      ]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3);

      if (combined.length === 0) {
        reqList.append(
          createElement("li", {
            className: "activity-list__item",
            children: [
              createElement("p", {
                className: "activity-list__text",
                text: "No requests sent yet. Visit MentorGym to send a demo request."
              })
            ]
          })
        );
      } else {
        const statusClass = {
          accepted: "badge--accepted",
          pending: "badge--pending",
          declined: "badge--declined",
          cancelled: "badge--unavailable"
        };
        for (const req of combined) {
          const person = getAlumniById(req.alumniId);
          reqList.append(
            createElement("li", {
              className: "activity-list__item",
              children: [
                createElement("div", {
                  className: "activity-list__content",
                  children: [
                    createElement("p", {
                      className: "activity-list__text",
                      text: `${req.type} to ${person ? person.name : "Alumni"}`
                    }),
                    createElement("time", {
                      className: "activity-list__time",
                      text: formatDate(req.createdAt)
                    })
                  ]
                }),
                createElement("span", {
                  className: `badge badge--status ${statusClass[req.status] || "badge--pending"}`,
                  text: req.status
                })
              ]
            })
          );
        }
      }
    }

    // 3. Dynamic Achievements
    const achList = document.getElementById("recent-achievements-list");
    if (achList) {
      clearElement(achList);
      const favCount = getFavouriteIds().length;
      const reqCount = getStoredMentorshipRequests().length + getStoredReferralRequests().length;
      const milestones = [
        {
          unlocked: alumni.length >= 20,
          label: "Network Scout",
          desc: `Explored ${alumni.length} alumni profiles in AlumonDex.`,
          xp: "+150 XP"
        },
        {
          unlocked: favCount >= 1,
          label: "Card Collector",
          desc: `Saved ${favCount} favourite alumni card(s).`,
          xp: "+100 XP"
        },
        {
          unlocked: reqCount >= 1,
          label: "Gym Challenger",
          desc: `Submitted ${reqCount} mentorship/referral demo request(s).`,
          xp: "+100 XP"
        }
      ];

      for (const item of milestones) {
        achList.append(
          createElement("li", {
            className: "activity-list__item",
            children: [
              createElement("div", {
                className: "activity-list__content",
                children: [
                  createElement("p", {
                    className: "activity-list__text",
                    text: `${item.label} — ${item.desc}`
                  })
                ]
              }),
              createElement("span", {
                className: item.unlocked ? "badge badge--achievement" : "badge badge--skill",
                text: item.unlocked ? item.xp : "Locked"
              })
            ]
          })
        );
      }
    }
  }

  function renderAllCharts(stats) {
    const colors = getChartColors();

    renderChart("chart-alumni-by-year", stats.byYear, {
      type: "bar",
      label: "Alumni",
      color: colors.palette[0]
    });

    renderChart("chart-popular-tech-stacks", stats.bySkill, {
      type: "bar",
      horizontal: true,
      label: "Alumni",
      color: colors.palette[2]
    });

    renderChart("chart-top-companies", stats.byCompany, {
      type: "doughnut",
      label: "Alumni"
    });

    renderChart("chart-alumni-by-location", stats.byLocation, {
      type: "bar",
      label: "Alumni",
      color: colors.palette[1]
    });
  }

  function refreshDashboard() {
    const alumni = getAllAlumni();
    const stats = computeDashboardStats(alumni);
    renderStatsAndXp(stats, alumni);
    renderFeaturedAlumni(alumni);
    renderActivity(alumni);
    renderAllCharts(stats);
  }

  refreshDashboard();
  subscribeAlumniChange(refreshDashboard);
  subscribeFavouritesChange(refreshDashboard);
  window.addEventListener("alumon:theme-changed", () => {
    renderAllCharts(computeDashboardStats(getAllAlumni()));
  });
}
