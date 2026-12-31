/**
 * ALUMON — Admin Control Centre Module (js/admin.js)
 *
 * Powers Excel import (preview -> confirm -> import), template download,
 * and full alumni directory CRUD (add, search, edit, delete with confirmation).
 *
 * Note: Browser-only admin controls are for capstone demonstration and are NOT
 * real authentication or access control.
 */

import {
  addAlumni,
  bulkAddAlumni,
  deleteAlumni,
  getAllAlumni,
  getAlumniById,
  subscribeAlumniChange,
  updateAlumni
} from "./data.js";
import {
  downloadAlumniTemplate,
  isExcelFile,
  isSheetJsReady,
  parseExcelFile
} from "./excelParser.js";
import { searchAlumni } from "./search.js";
import {
  ALLOWED_RARITIES,
  cleanString,
  clearElement,
  createElement,
  debounce,
  formatRarity,
  normalizeText,
  reportMissingLibrary,
  setText,
  showNotice
} from "./utils.js";

function normalizeRarity(value) {
  const key = normalizeText(value);
  return ALLOWED_RARITIES.includes(key) ? key : "common";
}

function formatLocation(record) {
  const city = cleanString(record.city);
  const country = cleanString(record.country);
  if (city && country) {
    return city.toLowerCase() === country.toLowerCase() ? city : `${city}, ${country}`;
  }
  return city || country || "—";
}

function showInlineErrors(container, errors) {
  if (!container) return;
  clearElement(container);

  if (!Array.isArray(errors) || errors.length === 0) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.append(
    createElement("p", {
      text: errors.join(" "),
      attrs: { role: "alert" }
    })
  );
}

/**
 * Initializes the Admin Control Centre on pages/admin.html.
 */
export function initAdminPage() {
  const directoryBody = document.getElementById("admin-directory-body");
  if (!directoryBody) return;

  // Header & counts
  const totalBadge = document.getElementById("admin-total-alumni");
  const manageTotalCount = document.getElementById("manage-total-count");

  // Upload & preview elements
  const uploadForm = document.getElementById("admin-upload-form");
  const uploadInput = document.getElementById("admin-upload-input");
  const dropzone = document.getElementById("admin-dropzone");
  const selectedFileEl = document.getElementById("admin-selected-file");
  const validationSummaryEl = document.getElementById("admin-validation-summary");
  const downloadTemplateBtn = document.getElementById("admin-download-template-btn");
  const previewBody = document.getElementById("admin-upload-preview-body");
  const importSuccessEl = document.getElementById("import-count-success");
  const importDuplicatesEl = document.getElementById("import-count-duplicates");
  const importInvalidEl = document.getElementById("import-count-invalid");
  const confirmImportBtn = document.getElementById("admin-confirm-import-btn");

  // Result dialog elements
  const resultDialog = document.getElementById("admin-upload-result-dialog");
  const resultImportedEl = document.getElementById("result-imported-count");
  const resultDuplicateEl = document.getElementById("result-duplicate-count");
  const resultInvalidEl = document.getElementById("result-invalid-count");

  // Manage directory elements
  const searchForm = document.getElementById("admin-manage-search-form");
  const searchInput = document.getElementById("admin-manage-search-input");
  const addBtn = document.getElementById("admin-add-alumni-btn");

  // Add / Edit dialog elements
  const alumniDialog = document.getElementById("admin-alumni-dialog");
  const alumniDialogTitle = document.getElementById("admin-alumni-dialog-title");
  const alumniForm = document.getElementById("admin-alumni-form");
  const formFields = {
    name: document.getElementById("admin-field-name"),
    company: document.getElementById("admin-field-company"),
    designation: document.getElementById("admin-field-designation"),
    graduationYear: document.getElementById("admin-field-year"),
    techStack: document.getElementById("admin-field-stack"),
    linkedin: document.getElementById("admin-field-linkedin"),
    city: document.getElementById("admin-field-city"),
    country: document.getElementById("admin-field-country"),
    latitude: document.getElementById("admin-field-lat"),
    longitude: document.getElementById("admin-field-lng"),
    email: document.getElementById("admin-field-email"),
    rarity: document.getElementById("admin-field-rarity"),
    experience: document.getElementById("admin-field-experience"),
    mentorshipAvailable: document.getElementById("admin-field-mentorship"),
    about: document.getElementById("admin-field-about"),
    achievements: document.getElementById("admin-field-achievements")
  };

  // Inline error banner inside Add/Edit dialog
  let formErrorBox = document.getElementById("admin-form-errors");
  if (!formErrorBox && alumniForm) {
    formErrorBox = createElement("div", {
      className: "badge badge--status badge--declined",
      attrs: { id: "admin-form-errors", hidden: true }
    });
    formErrorBox.style.cssText =
      "display:block;white-space:normal;border-radius:10px;padding:10px 12px;line-height:1.4;";
    alumniForm.prepend(formErrorBox);
  }

  // Delete confirmation dialog elements
  const confirmDialog = document.getElementById("admin-confirm-dialog");
  const confirmMessageEl = document.getElementById("admin-confirm-message");
  const confirmDeleteBtn = document.getElementById("admin-confirm-delete-btn");

  // Module state
  let selectedFile = null;
  let pendingPreview = null;
  let editingId = null;
  let pendingDeleteId = null;

  /* ------------------------------------------------------------------------
   * 1. Directory Counts & Table Rendering
   * ------------------------------------------------------------------------ */

  function updateCounts() {
    const total = getAllAlumni().length;
    setText(totalBadge, total);
    setText(manageTotalCount, total);
  }

  function renderDirectoryTable() {
    const query = searchInput?.value || "";
    const filtered = searchAlumni(getAllAlumni(), query);

    clearElement(directoryBody);
    updateCounts();

    if (filtered.length === 0) {
      directoryBody.dataset.state = "empty";
      directoryBody.append(
        createElement("tr", {
          children: [
            createElement("td", {
              text: query.trim()
                ? `No alumni matched "${query.trim()}".`
                : "No alumni records stored yet. Add one or upload an Excel file.",
              attrs: { colspan: 7 }
            })
          ]
        })
      );
      return;
    }

    directoryBody.dataset.state = "ready";
    const fragment = document.createDocumentFragment();

    for (const person of filtered) {
      const rarity = normalizeRarity(person.rarity);
      const row = createElement("tr", {
        dataset: { alumniId: person.id, rarity },
        children: [
          createElement("td", { text: person.name || "—" }),
          createElement("td", { text: person.company || "—" }),
          createElement("td", { text: person.designation || "—" }),
          createElement("td", { text: person.graduationYear ? String(person.graduationYear) : "—" }),
          createElement("td", { text: formatLocation(person) }),
          createElement("td", {
            children: [
              createElement("span", {
                className: `badge badge--rarity badge--${rarity}`,
                text: formatRarity(rarity)
              })
            ]
          }),
          createElement("td", {
            className: "data-table__actions",
            children: [
              createElement("button", {
                className: "btn btn--ghost",
                text: "Edit",
                attrs: {
                  type: "button",
                  "aria-label": `Edit ${person.name || "alumni"}`
                },
                dataset: {
                  action: "edit-alumni",
                  alumniId: person.id
                }
              }),
              createElement("button", {
                className: "btn btn--danger",
                text: "Delete",
                attrs: {
                  type: "button",
                  "aria-label": `Delete ${person.name || "alumni"}`
                },
                dataset: {
                  action: "delete-alumni",
                  alumniId: person.id
                }
              })
            ]
          })
        ]
      });
      fragment.append(row);
    }

    directoryBody.append(fragment);
  }

  /* ------------------------------------------------------------------------
   * 2. Excel Upload, Preview & Confirm Import
   * ------------------------------------------------------------------------ */

  function setPreviewMessage(message, state = "idle") {
    if (validationSummaryEl) {
      validationSummaryEl.dataset.state = state;
      clearElement(validationSummaryEl);
      validationSummaryEl.append(
        createElement("p", {
          className: "validation-summary__text",
          text: message
        })
      );
    }
  }

  function resetPreviewCounts() {
    setText(importSuccessEl, 0);
    setText(importDuplicatesEl, 0);
    setText(importInvalidEl, 0);
    if (confirmImportBtn) {
      confirmImportBtn.disabled = true;
    }
  }

  function renderPreviewPlaceholder(text) {
    if (!previewBody) return;
    clearElement(previewBody);
    previewBody.dataset.state = "idle";
    previewBody.append(
      createElement("tr", {
        children: [
          createElement("td", {
            text,
            attrs: { colspan: 7 }
          })
        ]
      })
    );
  }

  function renderPreviewTable(result) {
    if (!previewBody) return;
    clearElement(previewBody);

    setText(importSuccessEl, result.counts.valid);
    setText(importDuplicatesEl, result.counts.duplicate);
    setText(importInvalidEl, result.counts.invalid);

    if (confirmImportBtn) {
      confirmImportBtn.disabled = result.counts.valid === 0;
    }

    if (!result.ok) {
      previewBody.dataset.state = "error";
      renderPreviewPlaceholder(result.error || "Could not preview this file.");
      setPreviewMessage(result.error || "Could not preview this file.", "error");
      return;
    }

    previewBody.dataset.state = "ready";
    const badgeClasses = {
      valid: "badge--accepted",
      duplicate: "badge--pending",
      invalid: "badge--declined"
    };
    const badgeLabels = {
      valid: "Valid",
      duplicate: "Duplicate",
      invalid: "Invalid"
    };

    const fragment = document.createDocumentFragment();
    for (const item of result.rows) {
      const detailsText =
        item.status === "valid"
          ? "Ready to import"
          : item.errors.join(" ");

      fragment.append(
        createElement("tr", {
          dataset: { validationStatus: item.status },
          children: [
            createElement("td", { text: item.record.name || "—" }),
            createElement("td", { text: item.record.company || "—" }),
            createElement("td", { text: item.record.designation || "—" }),
            createElement("td", {
              text: item.record.graduationYear ? String(item.record.graduationYear) : "—"
            }),
            createElement("td", { text: formatLocation(item.record) }),
            createElement("td", {
              children: [
                createElement("span", {
                  className: `badge badge--status ${badgeClasses[item.status] || "badge--declined"}`,
                  text: badgeLabels[item.status] || "Invalid"
                })
              ]
            }),
            createElement("td", {
              text: `Row ${item.rowNumber}: ${detailsText}`
            })
          ]
        })
      );
    }

    previewBody.append(fragment);
    setPreviewMessage(
      `Previewed ${result.counts.total} row(s): ${result.counts.valid} valid, ${result.counts.duplicate} duplicate, ${result.counts.invalid} invalid. Click "Confirm Import" to save valid rows.`,
      "ready"
    );
  }

  async function runPreview(file) {
    if (!file) {
      setPreviewMessage("Please choose an .xlsx or .xls file first.", "error");
      return;
    }

    if (!isExcelFile(file)) {
      pendingPreview = null;
      resetPreviewCounts();
      renderPreviewPlaceholder("Unsupported file format. Only .xlsx and .xls files are accepted.");
      setPreviewMessage("Please choose a valid .xlsx or .xls file.", "error");
      showNotice("Only .xlsx and .xls files are accepted.", "error");
      return;
    }

    setPreviewMessage("Parsing spreadsheet preview...", "loading");
    const result = await parseExcelFile(file, getAllAlumni());
    pendingPreview = result.ok ? result : null;
    renderPreviewTable(result);
  }

  function handleSelectedFile(file) {
    if (!file) return;
    selectedFile = file;
    setText(selectedFileEl, `Selected: ${file.name}`);
    runPreview(file);
  }

  // Inform user non-destructively if SheetJS CDN failed to load.
  if (!isSheetJsReady()) {
    reportMissingLibrary("SheetJS (Excel import/template)", null);
    setPreviewMessage(
      "SheetJS could not be loaded right now. Excel import/template download are disabled, but Add, Edit, Search, and Delete still work.",
      "error"
    );
  } else {
    resetPreviewCounts();
    renderPreviewPlaceholder("Select an Excel file above to preview and validate rows before importing.");
  }

  if (uploadInput) {
    uploadInput.addEventListener("change", () => {
      const file = uploadInput.files?.[0] || null;
      if (file) handleSelectedFile(file);
    });
  }

  if (dropzone) {
    ["dragenter", "dragover"].forEach((evt) => {
      dropzone.addEventListener(evt, (event) => {
        event.preventDefault();
        dropzone.dataset.state = "dragging";
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      dropzone.addEventListener(evt, (event) => {
        event.preventDefault();
        dropzone.dataset.state = "idle";
      });
    });

    dropzone.addEventListener("drop", (event) => {
      const file = event.dataTransfer?.files?.[0] || null;
      if (file) handleSelectedFile(file);
    });
  }

  if (uploadForm) {
    uploadForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!selectedFile) {
        showNotice("Please choose an Excel file (.xlsx or .xls) first.", "warning");
        setPreviewMessage("No file selected. Choose an .xlsx or .xls spreadsheet to preview.", "error");
        return;
      }
      runPreview(selectedFile);
    });
  }

  if (confirmImportBtn) {
    confirmImportBtn.addEventListener("click", () => {
      if (!pendingPreview || !pendingPreview.ok) {
        showNotice("No validated rows are ready to import.", "warning");
        return;
      }

      const validRecords = pendingPreview.rows
        .filter((row) => row.status === "valid")
        .map((row) => row.record);

      if (validRecords.length === 0) {
        showNotice("There are no valid rows to import.", "warning");
        return;
      }

      const summary = bulkAddAlumni(validRecords);
      const totalDuplicates = pendingPreview.counts.duplicate + summary.skippedDuplicates;
      const totalInvalid = pendingPreview.counts.invalid + summary.invalid;

      setText(resultImportedEl, summary.imported);
      setText(resultDuplicateEl, totalDuplicates);
      setText(resultInvalidEl, totalInvalid);

      pendingPreview = null;
      selectedFile = null;
      if (uploadInput) uploadInput.value = "";
      setText(selectedFileEl, "No file selected yet.");
      resetPreviewCounts();
      renderPreviewPlaceholder("Import complete. Upload another file anytime.");
      setPreviewMessage(
        `Imported ${summary.imported} record(s), skipped ${totalDuplicates} duplicate(s), ignored ${totalInvalid} invalid row(s).`,
        "ready"
      );

      if (resultDialog && typeof resultDialog.showModal === "function") {
        resultDialog.showModal();
      }
      showNotice(`Imported ${summary.imported} alumni record(s).`, "success");
    });
  }

  if (downloadTemplateBtn) {
    downloadTemplateBtn.addEventListener("click", () => {
      const outcome = downloadAlumniTemplate();
      if (!outcome.ok) {
        showNotice(outcome.error || "Could not download template.", "error");
      } else {
        showNotice("Template downloaded: ALUMON_Alumni_Template.xlsx", "success");
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 3. Add / Edit / Search / Delete Directory CRUD
   * ------------------------------------------------------------------------ */

  function openAddDialog() {
    editingId = null;
    if (alumniForm) alumniForm.reset();
    showInlineErrors(formErrorBox, []);
    setText(alumniDialogTitle, "Add Alumni");
    if (formFields.rarity) formFields.rarity.value = "common";
    if (formFields.experience) formFields.experience.value = "0";
    if (formFields.mentorshipAvailable) formFields.mentorshipAvailable.value = "false";
    if (alumniDialog && typeof alumniDialog.showModal === "function") {
      alumniDialog.showModal();
    }
  }

  function openEditDialog(alumniId) {
    const person = getAlumniById(alumniId);
    if (!person) {
      showNotice("Could not find that alumni record.", "error");
      return;
    }

    editingId = person.id;
    showInlineErrors(formErrorBox, []);
    setText(alumniDialogTitle, `Edit ${person.name}`);

    if (formFields.name) formFields.name.value = person.name || "";
    if (formFields.company) formFields.company.value = person.company || "";
    if (formFields.designation) formFields.designation.value = person.designation || "";
    if (formFields.graduationYear) formFields.graduationYear.value = person.graduationYear ?? "";
    if (formFields.techStack) formFields.techStack.value = (person.techStack || []).join(", ");
    if (formFields.linkedin) formFields.linkedin.value = person.linkedin || "";
    if (formFields.city) formFields.city.value = person.city || "";
    if (formFields.country) formFields.country.value = person.country || "";
    if (formFields.latitude) formFields.latitude.value = person.latitude ?? "";
    if (formFields.longitude) formFields.longitude.value = person.longitude ?? "";
    if (formFields.email) formFields.email.value = person.email || "";
    if (formFields.rarity) formFields.rarity.value = normalizeRarity(person.rarity);
    if (formFields.experience) formFields.experience.value = person.experience ?? 0;
    if (formFields.mentorshipAvailable) {
      formFields.mentorshipAvailable.value = String(Boolean(person.mentorshipAvailable));
    }
    if (formFields.about) formFields.about.value = person.about || "";
    if (formFields.achievements) {
      formFields.achievements.value = (person.achievements || []).join("; ");
    }

    if (alumniDialog && typeof alumniDialog.showModal === "function") {
      alumniDialog.showModal();
    }
  }

  function openDeleteConfirm(alumniId) {
    const person = getAlumniById(alumniId);
    if (!person) return;

    pendingDeleteId = person.id;
    setText(
      confirmMessageEl,
      `Are you sure you want to remove ${person.name} (${person.company})? This will also remove any saved favourites and requests linked to this profile.`
    );
    if (confirmDialog && typeof confirmDialog.showModal === "function") {
      confirmDialog.showModal();
    }
  }

  if (addBtn) {
    addBtn.addEventListener("click", openAddDialog);
  }

  if (alumniForm) {
    alumniForm.addEventListener("submit", (event) => {
      event.preventDefault();
      showInlineErrors(formErrorBox, []);

      const payload = {
        name: formFields.name?.value || "",
        company: formFields.company?.value || "",
        designation: formFields.designation?.value || "",
        graduationYear: formFields.graduationYear?.value || "",
        techStack: formFields.techStack?.value || "",
        linkedin: formFields.linkedin?.value || "",
        city: formFields.city?.value || "",
        country: formFields.country?.value || "",
        latitude: formFields.latitude?.value || "",
        longitude: formFields.longitude?.value || "",
        email: formFields.email?.value || "",
        rarity: formFields.rarity?.value || "common",
        experience: formFields.experience?.value || "0",
        mentorshipAvailable: formFields.mentorshipAvailable?.value === "true",
        about: formFields.about?.value || "",
        achievements: formFields.achievements?.value || ""
      };

      const outcome = editingId
        ? updateAlumni(editingId, payload)
        : addAlumni(payload);

      if (!outcome.ok) {
        showInlineErrors(formErrorBox, outcome.errors || ["Please check the form fields."]);
        return;
      }

      if (alumniDialog && alumniDialog.open) alumniDialog.close();
      showNotice(
        editingId
          ? `Updated ${outcome.record.name}.`
          : `Added ${outcome.record.name} to the directory.`,
        "success"
      );
      editingId = null;
    });
  }

  // Event delegation for Edit & Delete actions inside the directory table.
  directoryBody.addEventListener("click", (event) => {
    const editBtn = event.target.closest("[data-action='edit-alumni']");
    if (editBtn) {
      openEditDialog(editBtn.getAttribute("data-alumni-id"));
      return;
    }

    const deleteBtn = event.target.closest("[data-action='delete-alumni']");
    if (deleteBtn) {
      openDeleteConfirm(deleteBtn.getAttribute("data-alumni-id"));
    }
  });

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", () => {
      if (!pendingDeleteId) return;
      const outcome = deleteAlumni(pendingDeleteId);
      pendingDeleteId = null;

      if (confirmDialog && confirmDialog.open) confirmDialog.close();

      if (outcome.ok) {
        showNotice(`Deleted ${outcome.deleted.name} and cleaned up related data.`, "info");
      } else {
        showNotice(outcome.error || "Could not delete record.", "error");
      }
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      renderDirectoryTable();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", debounce(renderDirectoryTable, 160));
  }

  subscribeAlumniChange(renderDirectoryTable);
  renderDirectoryTable();
}
