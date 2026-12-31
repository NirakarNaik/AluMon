/**
 * ALUMON — Excel Parsing, Validation & Template Module (js/excelParser.js)
 *
 * Uses pinned SheetJS 0.20.3 (`window.XLSX`) loaded from cdn.sheetjs.com.
 * If SheetJS fails to load, every entry point returns a friendly message so
 * the rest of the Admin page continues working normally.
 */

import {
  cleanString,
  isDuplicateAlumni,
  isLibraryAvailable,
  normalizeText,
  validateAlumniRecord
} from "./utils.js";

export const REQUIRED_COLUMNS = Object.freeze([
  "Name",
  "Company",
  "Designation",
  "Graduation Year",
  "City",
  "Country"
]);

export const TEMPLATE_COLUMNS = Object.freeze([
  "Name",
  "Company",
  "Designation",
  "Graduation Year",
  "Tech Stack",
  "LinkedIn",
  "Email",
  "City",
  "Country",
  "Latitude",
  "Longitude",
  "Experience",
  "Mentorship Availability",
  "Rarity",
  "About",
  "Achievements"
]);

const HEADER_MAP = Object.freeze({
  name: "name",
  "full name": "name",
  company: "company",
  organisation: "company",
  organization: "company",
  designation: "designation",
  role: "designation",
  "job title": "designation",
  "graduation year": "graduationYear",
  "grad year": "graduationYear",
  year: "graduationYear",
  batch: "graduationYear",
  "tech stack": "techStack",
  skills: "techStack",
  linkedin: "linkedin",
  "linkedin url": "linkedin",
  email: "email",
  "email address": "email",
  city: "city",
  country: "country",
  latitude: "latitude",
  lat: "latitude",
  longitude: "longitude",
  lng: "longitude",
  lon: "longitude",
  experience: "experience",
  "experience years": "experience",
  "years of experience": "experience",
  "mentorship availability": "mentorshipAvailable",
  mentorship: "mentorshipAvailable",
  "mentor available": "mentorshipAvailable",
  rarity: "rarity",
  "card rarity": "rarity",
  about: "about",
  bio: "about",
  achievements: "achievements"
});

const ALLOWED_EXTENSIONS = [".xlsx", ".xls"];

/**
 * Checks whether SheetJS (`window.XLSX`) is loaded and usable.
 * @returns {boolean}
 */
export function isSheetJsReady() {
  return isLibraryAvailable("XLSX") && typeof window.XLSX.read === "function";
}

/**
 * Checks whether a File object has an accepted .xlsx or .xls extension.
 * @param {File|null} file
 * @returns {boolean}
 */
export function isExcelFile(file) {
  if (!file || typeof file.name !== "string") return false;
  const lower = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Converts a spreadsheet row object (with arbitrary header casing/spacing)
 * into the normalized raw object expected by `validateAlumniRecord`.
 *
 * @param {Record<string, unknown>} row
 * @returns {Record<string, unknown>}
 */
export function mapSheetRowToRaw(row) {
  const mapped = {};
  for (const [key, value] of Object.entries(row || {})) {
    const field = HEADER_MAP[normalizeText(key)];
    if (field) {
      mapped[field] = value;
    }
  }
  return mapped;
}

/**
 * Validates parsed row objects against required columns, field rules,
 * existing stored records, AND duplicates within the same file.
 * Pure function (usable without SheetJS for testing).
 *
 * @param {Record<string, unknown>[]} rawRows
 * @param {object[]} existingAlumni
 * @returns {{
 *   ok: boolean,
 *   error?: string,
 *   missingColumns?: string[],
 *   rows: Array<{
 *     rowNumber: number,
 *     status: "valid"|"duplicate"|"invalid",
 *     errors: string[],
 *     record: object
 *   }>,
 *   counts: { total: number, valid: number, duplicate: number, invalid: number }
 * }}
 */
export function validateParsedRows(rawRows, existingAlumni = []) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return {
      ok: false,
      error: "The first sheet has no data rows to import.",
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  // Check required headers using the union of keys present across the sheet.
  const presentFields = new Set();
  for (const row of rawRows) {
    for (const key of Object.keys(row || {})) {
      const mappedField = HEADER_MAP[normalizeText(key)];
      if (mappedField) presentFields.add(mappedField);
    }
  }

  const requiredMap = {
    name: "Name",
    company: "Company",
    designation: "Designation",
    graduationYear: "Graduation Year",
    city: "City",
    country: "Country"
  };

  const missingColumns = Object.entries(requiredMap)
    .filter(([field]) => !presentFields.has(field))
    .map(([, label]) => label);

  if (missingColumns.length > 0) {
    return {
      ok: false,
      error: `Missing required column(s): ${missingColumns.join(", ")}.`,
      missingColumns,
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  const previewRows = [];
  const acceptedSoFar = [];
  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  rawRows.forEach((rawRow, index) => {
    const rowNumber = index + 2; // Row 1 is the header row in Excel.
    const normalizedInput = mapSheetRowToRaw(rawRow);
    const check = validateAlumniRecord(normalizedInput);

    if (!check.valid) {
      invalidCount += 1;
      previewRows.push({
        rowNumber,
        status: "invalid",
        errors: check.errors,
        record: check.record
      });
      return;
    }

    const dupInStore = isDuplicateAlumni(check.record, existingAlumni);
    const dupInFile = isDuplicateAlumni(check.record, acceptedSoFar);

    if (dupInStore || dupInFile) {
      duplicateCount += 1;
      previewRows.push({
        rowNumber,
        status: "duplicate",
        errors: [
          dupInStore
            ? "Matches an existing alumni record in the directory."
            : "Duplicate of an earlier row in this spreadsheet."
        ],
        record: check.record
      });
      return;
    }

    validCount += 1;
    acceptedSoFar.push(check.record);
    previewRows.push({
      rowNumber,
      status: "valid",
      errors: [],
      record: check.record
    });
  });

  return {
    ok: true,
    rows: previewRows,
    counts: {
      total: previewRows.length,
      valid: validCount,
      duplicate: duplicateCount,
      invalid: invalidCount
    }
  };
}

/**
 * Reads an uploaded .xlsx or .xls file using SheetJS, parses its first sheet,
 * and returns a full validation preview without modifying stored data.
 *
 * @param {File} file
 * @param {object[]} existingAlumni
 */
export async function parseExcelFile(file, existingAlumni = []) {
  if (!isSheetJsReady()) {
    return {
      ok: false,
      error: "SheetJS could not be loaded. Check your internet connection and reload the page.",
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  if (!isExcelFile(file)) {
    return {
      ok: false,
      error: "Unsupported file type. Please choose a .xlsx or .xls spreadsheet.",
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  let workbook;
  try {
    const buffer = await file.arrayBuffer();
    workbook = window.XLSX.read(buffer, { type: "array" });
  } catch (err) {
    console.warn("[ALUMON excelParser] Failed to read spreadsheet:", err);
    return {
      ok: false,
      error: "Could not read this Excel file. Make sure it is not corrupted or password-protected.",
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  const firstSheetName = workbook.SheetNames?.[0];
  if (!firstSheetName) {
    return {
      ok: false,
      error: "This workbook does not contain any sheets.",
      rows: [],
      counts: { total: 0, valid: 0, duplicate: 0, invalid: 0 }
    };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = window.XLSX.utils.sheet_to_json(sheet, { defval: "" });

  // Skip completely blank trailing rows.
  const nonEmptyRows = rawRows.filter((row) =>
    Object.values(row).some((value) => cleanString(value) !== "")
  );

  return validateParsedRows(nonEmptyRows, existingAlumni);
}

/**
 * Generates and downloads an .xlsx template matching every supported column.
 * Returns false with an error message if SheetJS is unavailable.
 *
 * @returns {{ ok: boolean, error?: string }}
 */
export function downloadAlumniTemplate() {
  if (!isSheetJsReady()) {
    return {
      ok: false,
      error: "SheetJS could not be loaded. Check your internet connection to download the Excel template."
    };
  }

  const sampleRows = [
    {
      Name: "Elena Fernandez",
      Company: "Vercel",
      Designation: "Frontend Engineer",
      "Graduation Year": 2022,
      "Tech Stack": "TypeScript, Next.js, CSS",
      LinkedIn: "https://www.linkedin.com/in/elena-fernandez-demo",
      Email: "elena@example.com",
      City: "Madrid",
      Country: "Spain",
      Latitude: 40.4168,
      Longitude: -3.7038,
      Experience: 4,
      "Mentorship Availability": "Yes",
      Rarity: "rare",
      About: "Fictional sample row for template demonstration.",
      Achievements: "Web Performance Award; Open Source Maintainer"
    },
    {
      Name: "Marcus Chen",
      Company: "Linear",
      Designation: "Product Designer",
      "Graduation Year": 2020,
      "Tech Stack": "Figma, CSS, Prototyping",
      LinkedIn: "",
      Email: "",
      City: "San Francisco",
      Country: "USA",
      Latitude: "",
      Longitude: "",
      Experience: 6,
      "Mentorship Availability": "No",
      Rarity: "common",
      About: "",
      Achievements: ""
    }
  ];

  const worksheet = window.XLSX.utils.json_to_sheet(sampleRows, {
    header: [...TEMPLATE_COLUMNS]
  });

  // Set readable column widths for convenience.
  worksheet["!cols"] = TEMPLATE_COLUMNS.map((col) => ({
    wch: Math.max(col.length + 4, 18)
  }));

  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, "Alumni");
  window.XLSX.writeFile(workbook, "ALUMON_Alumni_Template.xlsx");

  return { ok: true };
}
