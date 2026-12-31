/**
 * ALUMON — Mentorship & Referral Module (js/mentorship.js)
 *
 * Manages MentorGym discovery cards, mentorship & referral request submission,
 * duplicate active request blocking, and clearly labelled demo status controls.
 *
 * Important: All requests are stored locally in the browser (`alumon_v1_mentorship`
 * and `alumon_v1_referrals`). No real email or external message is ever sent.
 */

import { getAllAlumni, getAlumniById, subscribeAlumniChange } from "./data.js";
import {
  getStoredMentorshipRequests,
  getStoredReferralRequests,
  saveStoredMentorshipRequests,
  saveStoredReferralRequests
} from "./storage.js";
import {
  ALLOWED_RARITIES,
  buildAvatarFallbackUrl,
  cleanString,
  clearElement,
  createElement,
  formatDate,
  generateId,
  isValidUrl,
  normalizeText,
  setSafeLink,
  setText,
  showNotice,
  toSlug
} from "./utils.js";

const ACTIVE_STATUSES = new Set(["pending", "accepted"]);
const VALID_STATUSES = new Set(["pending", "accepted", "declined", "cancelled"]);

function normalizeRarity(value) {
  const key = normalizeText(value);
  return ALLOWED_RARITIES.includes(key) ? key : "common";
}

function getStore(type) {
  return type === "referral" ? getStoredReferralRequests() : getStoredMentorshipRequests();
}

function saveStore(type, list) {
  return type === "referral"
    ? saveStoredReferralRequests(list)
    : saveStoredMentorshipRequests(list);
}

/**
 * Checks whether an active (pending or accepted) request of the same type
 * already exists for the given alumni ID.
 *
 * @param {"mentorship"|"referral"} type
 * @param {string|number} alumniId
 * @returns {boolean}
 */
export function hasActiveRequest(type, alumniId) {
  const target = cleanString(alumniId);
  return getStore(type).some(
    (req) => String(req.alumniId) === target && ACTIVE_STATUSES.has(req.status)
  );
}

/**
 * Validates and saves a new mentorship request.
 * @param {object} input
 * @returns {{ ok: boolean, request?: object, errors?: string[] }}
 */
export function createMentorshipRequest(input = {}) {
  const errors = [];
  const alumniId = cleanString(input.alumniId);
  const studentName = cleanString(input.studentName);
  const purpose = cleanString(input.purpose);
  const preferredContact = cleanString(input.preferredContact);
  const message = cleanString(input.message);

  if (!alumniId || !getAlumniById(alumniId)) errors.push("Please select a valid mentor.");
  if (!studentName) errors.push("Your name is required.");
  if (!purpose) errors.push("Please select a request purpose.");
  if (!preferredContact) errors.push("Please choose a preferred contact method.");
  if (!message || message.length < 10) {
    errors.push("Please enter a brief message (at least 10 characters).");
  }

  if (errors.length === 0 && hasActiveRequest("mentorship", alumniId)) {
    errors.push("You already have an active mentorship request with this alumnus.");
  }

  if (errors.length > 0) return { ok: false, errors };

  const request = {
    id: generateId("mnt"),
    alumniId,
    studentName,
    purpose,
    preferredContact,
    message,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  const list = getStoredMentorshipRequests();
  list.unshift(request);
  saveStoredMentorshipRequests(list);
  return { ok: true, request };
}

/**
 * Validates and saves a new referral request.
 * @param {object} input
 * @returns {{ ok: boolean, request?: object, errors?: string[] }}
 */
export function createReferralRequest(input = {}) {
  const errors = [];
  const alumniId = cleanString(input.alumniId);
  const studentName = cleanString(input.studentName);
  const targetRole = cleanString(input.targetRole);
  const targetCompany = cleanString(input.targetCompany);
  const resumeUrl = cleanString(input.resumeUrl);
  const message = cleanString(input.message);

  if (!alumniId || !getAlumniById(alumniId)) errors.push("Please select a valid alumnus.");
  if (!studentName) errors.push("Your name is required.");
  if (!targetRole) errors.push("Target role is required.");
  if (!targetCompany) errors.push("Target company is required.");
  if (resumeUrl && !isValidUrl(resumeUrl)) {
    errors.push("Resume URL must start with http:// or https://.");
  }
  if (!message || message.length < 10) {
    errors.push("Please enter a brief message (at least 10 characters).");
  }

  if (errors.length === 0 && hasActiveRequest("referral", alumniId)) {
    errors.push("You already have an active referral request with this alumnus.");
  }

  if (errors.length > 0) return { ok: false, errors };

  const request = {
    id: generateId("ref"),
    alumniId,
    studentName,
    targetRole,
    targetCompany,
    resumeUrl,
    message,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  const list = getStoredReferralRequests();
  list.unshift(request);
  saveStoredReferralRequests(list);
  return { ok: true, request };
}

/**
 * Updates the status of a pending request (cancel, or demo accept/decline).
 * @param {"mentorship"|"referral"} type
 * @param {string} requestId
 * @param {"cancelled"|"accepted"|"declined"} nextStatus
 * @returns {{ ok: boolean, error?: string }}
 */
export function updateRequestStatus(type, requestId, nextStatus) {
  if (!VALID_STATUSES.has(nextStatus)) {
    return { ok: false, error: "Invalid request status." };
  }

  const list = getStore(type);
  const item = list.find((req) => String(req.id) === cleanString(requestId));
  if (!item) return { ok: false, error: "Request not found." };
  if (item.status !== "pending") {
    return { ok: false, error: "Only pending requests can be updated." };
  }

  item.status = nextStatus;
  saveStore(type, list);
  return { ok: true };
}

/* --------------------------------------------------------------------------
 * UI Helpers
 * -------------------------------------------------------------------------- */

function getFormErrorBanner(form) {
  if (!form) return null;
  let box = form.querySelector("[data-form-errors]");
  if (!box) {
    box = createElement("div", {
      className: "badge badge--status badge--declined",
      attrs: { "data-form-errors": "true", role: "alert", hidden: true }
    });
    box.style.cssText =
      "display:block;white-space:normal;border-radius:10px;padding:10px 12px;line-height:1.4;";
    form.prepend(box);
  }
  return box;
}

function showFormErrors(form, errors) {
  const box = getFormErrorBanner(form);
  if (!box) return;
  if (!errors || errors.length === 0) {
    box.hidden = true;
    box.textContent = "";
    return;
  }
  box.hidden = false;
  box.textContent = errors.join(" ");
}

function inferCategories(alumni) {
  const text = normalizeText(
    `${alumni.designation} ${(alumni.techStack || []).join(" ")} ${alumni.about || ""}`
  );
  const categories = new Set(["all", "career-guidance"]);

  if (/software|backend|sre|reliability|security|embedded|staff|manager|architect|go|java|rust/.test(text)) {
    categories.add("software-engineering");
  }
  if (/full stack|frontend|react|javascript|typescript|node|ux/.test(text)) {
    categories.add("full-stack-development");
  }
  if (/ai|ml|pytorch|cuda|data scien|deep/.test(text)) {
    categories.add("artificial-intelligence");
  }
  if (/product/.test(text)) {
    categories.add("product-management");
  }
  if (/founder|startup|entrepreneur/.test(text)) {
    categories.add("entrepreneurship");
  }
  if (alumni.experience >= 4) {
    categories.add("interview-preparation");
  }
  return categories;
}

function createIcon(name) {
  return createElement("i", {
    attrs: { "data-lucide": name, "aria-hidden": "true" }
  });
}

function createDiscoveryCard(alumni, type) {
  const rarity = normalizeRarity(alumni.rarity);
  const isReferral = type === "referral";
  const skills = Array.isArray(alumni.techStack) ? alumni.techStack.slice(0, 3) : [];
  const active = hasActiveRequest(type, alumni.id);

  const linkedinLink = createElement("a", {
    className: "btn btn--ghost",
    children: [createIcon("linkedin"), createElement("span", { text: "LinkedIn" })]
  });
  setSafeLink(linkedinLink, alumni.linkedin, { newTab: true, hideIfInvalid: true });

  const actionBtn = createElement("button", {
    className: isReferral ? "btn btn--secondary" : "btn btn--primary",
    text: active
      ? "Request Active"
      : isReferral
        ? "Request Referral"
        : "Request Mentorship",
    attrs: {
      type: "button",
      disabled: active
    },
    dataset: {
      action: isReferral ? "open-referral-modal" : "open-mentor-modal",
      alumniId: alumni.id
    }
  });

  const skillsList = createElement("ul", {
    className: "badge-list mentor-card__expertise",
    attrs: { "aria-label": `${alumni.name} expertise` }
  });
  for (const skill of skills) {
    skillsList.append(createElement("li", { className: "badge badge--skill", text: skill }));
  }

  return createElement("article", {
    className: `mentor-card${isReferral ? " mentor-card--referral" : ""}`,
    attrs: { role: "listitem" },
    dataset: { alumniId: alumni.id, rarity },
    children: [
      createElement("div", {
        className: "mentor-card__header",
        children: [
          createElement("img", {
            className: "avatar avatar--md mentor-card__avatar",
            attrs: {
              src: buildAvatarFallbackUrl(alumni.name, rarity),
              alt: `${alumni.name} portrait`,
              width: 64,
              height: 64,
              loading: "lazy"
            }
          }),
          createElement("div", {
            className: "mentor-card__identity",
            children: [
              createElement("h3", { className: "mentor-card__name", text: alumni.name }),
              createElement("p", {
                className: "mentor-card__role",
                text: `${alumni.designation} · ${alumni.company}`
              }),
              createElement("p", {
                className: "mentor-card__meta",
                text: `${alumni.experience || 0} yrs exp · Class of ${alumni.graduationYear || "—"}`
              })
            ]
          }),
          createElement("span", {
            className: `badge badge--availability ${isReferral || alumni.mentorshipAvailable ? "badge--available" : "badge--unavailable"}`,
            text: isReferral ? "Referrals Demo" : alumni.mentorshipAvailable ? "Available" : "Unavailable"
          })
        ]
      }),
      skillsList,
      createElement("div", {
        className: "mentor-card__footer",
        children: [linkedinLink, actionBtn]
      })
    ]
  });
}

function populateAlumniSelect(selectEl, list, placeholder) {
  if (!selectEl) return;
  const previous = selectEl.value;
  clearElement(selectEl);
  selectEl.append(createElement("option", { text: placeholder, attrs: { value: "" } }));
  for (const person of list) {
    selectEl.append(
      createElement("option", {
        text: `${person.name} — ${person.designation}, ${person.company}`,
        attrs: { value: person.id }
      })
    );
  }
  if (list.some((p) => String(p.id) === previous)) {
    selectEl.value = previous;
  }
}

/* --------------------------------------------------------------------------
 * Page Initializer: MentorGym (pages/mentorship.html)
 * -------------------------------------------------------------------------- */

export function initMentorshipPage() {
  const mentorGrid = document.getElementById("mentor-cards-grid");
  const referralGrid = document.getElementById("referral-cards-grid");
  const requestsListEl = document.getElementById("requests-list");
  const requestsEmptyEl = document.getElementById("requests-empty-state");

  const availableCountEl = document.getElementById("mentor-available-count");
  const sentCountEl = document.getElementById("mentor-sent-count");
  const acceptedCountEl = document.getElementById("mentor-accepted-count");

  const mentorDialog = document.getElementById("mentor-request-dialog");
  const mentorForm = document.getElementById("mentor-request-form");
  const mentorSelect = document.getElementById("mentor-request-selected");
  const mentorStudent = document.getElementById("mentor-request-student");
  const mentorPurpose = document.getElementById("mentor-request-purpose");
  const mentorChannel = document.getElementById("mentor-request-channel");
  const mentorMessage = document.getElementById("mentor-request-message");

  const referralDialog = document.getElementById("referral-request-dialog");
  const referralForm = document.getElementById("referral-request-form");
  const referralSelect = document.getElementById("referral-request-selected");
  const referralStudent = document.getElementById("referral-request-student");
  const referralRole = document.getElementById("referral-request-role");
  const referralCompany = document.getElementById("referral-request-company");
  const referralResume = document.getElementById("referral-request-resume");
  const referralMessage = document.getElementById("referral-request-message");

  if (!mentorGrid && !requestsListEl) return;

  let activeCategory = "all";
  let activeStatusFilter = "all";

  function renderDiscoveryAndSelects() {
    const all = getAllAlumni();
    const mentors = all.filter((person) => person.mentorshipAvailable);
    const filteredMentors =
      activeCategory === "all"
        ? mentors
        : mentors.filter((person) => inferCategories(person).has(activeCategory));

    setText(availableCountEl, mentors.length);
    populateAlumniSelect(mentorSelect, mentors, "Choose a mentor");
    populateAlumniSelect(referralSelect, all, "Choose an alumnus");

    if (mentorGrid) {
      clearElement(mentorGrid);
      if (filteredMentors.length === 0) {
        mentorGrid.append(
          createElement("p", {
            className: "empty-state__description",
            text: "No mentors match this category yet. Try choosing All Categories."
          })
        );
      } else {
        const frag = document.createDocumentFragment();
        filteredMentors.forEach((person) => frag.append(createDiscoveryCard(person, "mentorship")));
        mentorGrid.append(frag);
      }
    }

    if (referralGrid) {
      clearElement(referralGrid);
      const referralSample = all.slice(0, 6);
      const frag = document.createDocumentFragment();
      referralSample.forEach((person) => frag.append(createDiscoveryCard(person, "referral")));
      referralGrid.append(frag);
    }
  }

  function renderRequests() {
    const mentorshipReqs = getStoredMentorshipRequests().map((r) => ({ ...r, type: "mentorship" }));
    const referralReqs = getStoredReferralRequests().map((r) => ({ ...r, type: "referral" }));
    const combined = [...mentorshipReqs, ...referralReqs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const acceptedTotal = combined.filter((r) => r.status === "accepted").length;
    setText(sentCountEl, combined.length);
    setText(acceptedCountEl, acceptedTotal);

    const visible =
      activeStatusFilter === "all"
        ? combined
        : combined.filter((r) => r.status === activeStatusFilter);

    if (!requestsListEl) return;
    clearElement(requestsListEl);

    if (visible.length === 0) {
      requestsListEl.hidden = true;
      requestsListEl.dataset.state = "empty";
      if (requestsEmptyEl) requestsEmptyEl.hidden = false;
      return;
    }

    requestsListEl.hidden = false;
    requestsListEl.dataset.state = "ready";
    if (requestsEmptyEl) requestsEmptyEl.hidden = true;

    const statusClassMap = {
      pending: "badge--pending",
      accepted: "badge--accepted",
      declined: "badge--declined",
      cancelled: "badge--unavailable"
    };

    const fragment = document.createDocumentFragment();
    for (const req of visible) {
      const person = getAlumniById(req.alumniId);
      const alumniName = person ? person.name : "Removed Alumnus";
      const titleText =
        req.type === "referral"
          ? `${req.targetRole} (${req.targetCompany}) — ${alumniName}`
          : `${req.purpose} — ${alumniName}`;

      const metaText =
        req.type === "referral"
          ? `Referral · From ${req.studentName} · ${formatDate(req.createdAt)}`
          : `Mentorship · via ${req.preferredContact} · From ${req.studentName} · ${formatDate(req.createdAt)}`;

      const actions = createElement("div", {
        className: "data-table__actions",
        children: [
          createElement("span", {
            className: `badge badge--status ${statusClassMap[req.status] || "badge--pending"}`,
            text: req.status.charAt(0).toUpperCase() + req.status.slice(1)
          })
        ]
      });

      if (req.status === "pending") {
        actions.append(
          createElement("button", {
            className: "btn btn--ghost",
            text: "Cancel",
            attrs: { type: "button" },
            dataset: { action: "cancel-request", requestId: req.id, requestType: req.type }
          }),
          createElement("button", {
            className: "btn btn--secondary",
            text: "Demo: Accept",
            attrs: { type: "button", title: "Demo control only — no real message is sent" },
            dataset: { action: "demo-accept-request", requestId: req.id, requestType: req.type }
          }),
          createElement("button", {
            className: "btn btn--danger",
            text: "Demo: Decline",
            attrs: { type: "button", title: "Demo control only — no real message is sent" },
            dataset: { action: "demo-decline-request", requestId: req.id, requestType: req.type }
          })
        );
      }

      const info = createElement("div", {
        className: "request-card__info",
        children: [
          createElement("h3", { className: "request-card__title", text: titleText }),
          createElement("p", { className: "request-card__meta", text: metaText }),
          createElement("p", { className: "request-card__meta", text: req.message })
        ]
      });

      fragment.append(
        createElement("article", {
          className: "request-card",
          attrs: { role: "listitem" },
          dataset: {
            requestId: req.id,
            requestType: req.type,
            requestStatus: req.status
          },
          children: [info, actions]
        })
      );
    }

    requestsListEl.append(fragment);
  }

  function refreshAll() {
    renderDiscoveryAndSelects();
    renderRequests();
  }

  // Category filter chips
  document.querySelectorAll(".category-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeCategory = toSlug(chip.dataset.category || "all") || "all";
      document.querySelectorAll(".category-chip").forEach((item) => {
        const isSelected = item === chip;
        item.classList.toggle("is-active", isSelected);
        item.classList.toggle("btn--primary", isSelected);
        item.classList.toggle("btn--ghost", !isSelected);
        item.setAttribute("aria-pressed", String(isSelected));
      });
      renderDiscoveryAndSelects();
    });
  });

  // Status filter buttons
  document.querySelectorAll("[data-status-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeStatusFilter = normalizeText(btn.dataset.statusFilter || "all");
      document.querySelectorAll("[data-status-filter]").forEach((item) => {
        const isSelected = item === btn;
        item.classList.toggle("is-active", isSelected);
        item.classList.toggle("btn--secondary", isSelected);
        item.classList.toggle("btn--ghost", !isSelected);
        item.setAttribute("aria-pressed", String(isSelected));
      });
      renderRequests();
    });
  });

  // Delegated open-modal buttons on mentor/referral cards
  document.addEventListener("click", (event) => {
    const mentorBtn = event.target.closest("[data-action='open-mentor-modal']");
    if (mentorBtn && mentorDialog) {
      const id = mentorBtn.getAttribute("data-alumni-id") || "";
      showFormErrors(mentorForm, []);
      if (mentorSelect) mentorSelect.value = id;
      if (typeof mentorDialog.showModal === "function") mentorDialog.showModal();
      return;
    }

    const referralBtn = event.target.closest("[data-action='open-referral-modal']");
    if (referralBtn && referralDialog) {
      const id = referralBtn.getAttribute("data-alumni-id") || "";
      const person = getAlumniById(id);
      showFormErrors(referralForm, []);
      if (referralSelect) referralSelect.value = id;
      if (referralCompany && person) referralCompany.value = person.company || "";
      if (typeof referralDialog.showModal === "function") referralDialog.showModal();
      return;
    }

    const cancelBtn = event.target.closest("[data-action='cancel-request']");
    if (cancelBtn) {
      const res = updateRequestStatus(
        cancelBtn.getAttribute("data-request-type"),
        cancelBtn.getAttribute("data-request-id"),
        "cancelled"
      );
      if (res.ok) {
        showNotice("Demo request cancelled.", "info");
        refreshAll();
      }
      return;
    }

    const acceptBtn = event.target.closest("[data-action='demo-accept-request']");
    if (acceptBtn) {
      const res = updateRequestStatus(
        acceptBtn.getAttribute("data-request-type"),
        acceptBtn.getAttribute("data-request-id"),
        "accepted"
      );
      if (res.ok) {
        showNotice("Demo status updated to Accepted (no real message sent).", "success");
        refreshAll();
      }
      return;
    }

    const declineBtn = event.target.closest("[data-action='demo-decline-request']");
    if (declineBtn) {
      const res = updateRequestStatus(
        declineBtn.getAttribute("data-request-type"),
        declineBtn.getAttribute("data-request-id"),
        "declined"
      );
      if (res.ok) {
        showNotice("Demo status updated to Declined (no real message sent).", "info");
        refreshAll();
      }
    }
  });

  // Pre-fill target company when alumnus dropdown changes
  if (referralSelect && referralCompany) {
    referralSelect.addEventListener("change", () => {
      const person = getAlumniById(referralSelect.value);
      if (person && !referralCompany.value.trim()) {
        referralCompany.value = person.company || "";
      }
    });
  }

  // Form submissions
  if (mentorForm) {
    mentorForm.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormErrors(mentorForm, []);
      const res = createMentorshipRequest({
        alumniId: mentorSelect?.value || "",
        studentName: mentorStudent?.value || "",
        purpose: mentorPurpose?.options[mentorPurpose.selectedIndex]?.text || mentorPurpose?.value || "",
        preferredContact: mentorChannel?.value || "",
        message: mentorMessage?.value || ""
      });
      if (!res.ok) {
        showFormErrors(mentorForm, res.errors);
        return;
      }
      mentorForm.reset();
      if (mentorDialog && mentorDialog.open) mentorDialog.close();
      showNotice("Mentorship request saved (demo only — no real message sent).", "success");
      refreshAll();
    });
  }

  if (referralForm) {
    referralForm.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormErrors(referralForm, []);
      const res = createReferralRequest({
        alumniId: referralSelect?.value || "",
        studentName: referralStudent?.value || "",
        targetRole: referralRole?.value || "",
        targetCompany: referralCompany?.value || "",
        resumeUrl: referralResume?.value || "",
        message: referralMessage?.value || ""
      });
      if (!res.ok) {
        showFormErrors(referralForm, res.errors);
        return;
      }
      referralForm.reset();
      if (referralDialog && referralDialog.open) referralDialog.close();
      showNotice("Referral request saved (demo only — no real message sent).", "success");
      refreshAll();
    });
  }

  refreshAll();

  // Support deep link from Profile / Directory: mentorship.html?alumniId=105&type=referral
  const params = new URLSearchParams(window.location.search);
  const preselectId = cleanString(params.get("alumniId"));
  const preselectType = normalizeText(params.get("type"));
  if (preselectId && getAlumniById(preselectId)) {
    if (preselectType === "referral" && referralDialog) {
      if (referralSelect) referralSelect.value = preselectId;
      const person = getAlumniById(preselectId);
      if (referralCompany && person) referralCompany.value = person.company || "";
      if (typeof referralDialog.showModal === "function") referralDialog.showModal();
    } else if (preselectType === "mentorship" && mentorDialog) {
      if (mentorSelect) mentorSelect.value = preselectId;
      if (typeof mentorDialog.showModal === "function") mentorDialog.showModal();
    }
  }

  subscribeAlumniChange(refreshAll);
}

/* --------------------------------------------------------------------------
 * Profile Page Dialog Wiring (pages/profile.html)
 * -------------------------------------------------------------------------- */

export function initProfileRequestForms() {
  const mentorForm = document.getElementById("profile-mentorship-form");
  const referralForm = document.getElementById("profile-referral-form");
  const view = document.getElementById("alumni-profile-view");
  if (!view) return;

  if (mentorForm) {
    mentorForm.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormErrors(mentorForm, []);
      const alumniId = view.dataset.alumniId || "";
      const purposeSelect = document.getElementById("profile-mentor-purpose");
      const res = createMentorshipRequest({
        alumniId,
        studentName: document.getElementById("profile-mentor-student")?.value || "",
        purpose: purposeSelect?.options[purposeSelect.selectedIndex]?.text || purposeSelect?.value || "",
        preferredContact: document.getElementById("profile-mentor-channel")?.value || "",
        message: document.getElementById("profile-mentor-message")?.value || ""
      });
      if (!res.ok) {
        showFormErrors(mentorForm, res.errors);
        return;
      }
      mentorForm.reset();
      const dialog = document.getElementById("profile-mentorship-dialog");
      if (dialog && dialog.open) dialog.close();
      showNotice("Mentorship request saved (demo only — view it in MentorGym).", "success");
    });
  }

  if (referralForm) {
    referralForm.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormErrors(referralForm, []);
      const alumniId = view.dataset.alumniId || "";
      const person = getAlumniById(alumniId);
      const res = createReferralRequest({
        alumniId,
        studentName: document.getElementById("profile-referral-student")?.value || "",
        targetRole: document.getElementById("profile-referral-role")?.value || "",
        targetCompany: person?.company || "",
        resumeUrl: document.getElementById("profile-referral-resume")?.value || "",
        message: document.getElementById("profile-referral-note")?.value || ""
      });
      if (!res.ok) {
        showFormErrors(referralForm, res.errors);
        return;
      }
      referralForm.reset();
      const dialog = document.getElementById("profile-referral-dialog");
      if (dialog && dialog.open) dialog.close();
      showNotice("Referral request saved (demo only — view it in MentorGym).", "success");
    });
  }
}
