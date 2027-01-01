/**
 * ALUMON — Alumni Collection & CRUD Module (js/data.js)
 *
 * The SINGLE source of truth for all alumni records across every page.
 * Seeds 24 fictional alumni records only when nothing is stored yet,
 * and never overwrites corrupt or valid existing data.
 */

import {
  getAlumniStorageState,
  saveStoredAlumni,
  getStoredFavourites,
  saveStoredFavourites,
  getStoredMentorshipRequests,
  saveStoredMentorshipRequests,
  getStoredReferralRequests,
  saveStoredReferralRequests
} from "./storage.js";
import {
  cleanString,
  generateId,
  validateAlumniRecord,
  isDuplicateAlumni
} from "./utils.js";

/**
 * Current student profile shown in the navigation shell and on
 * pages/profile.html when opened without an alumni `?id=` parameter.
 */
export const CURRENT_USER = Object.freeze({
  id: "self",
  name: "Nirakar Naik",
  initials: "NN",
  role: "1st Year Student",
  city: "Bengaluru",
  country: "India",
  email: "connect.nirakar@gmail.com",
  github: "https://github.com/NirakarNaik",
  about:
    "1st year student based in Bengaluru exploring alumni stories, mentors, and career paths on ALUMON."
});

/**
 * 24 fictional alumni records for demo seeding.
 * IDs 101–106 match the static demo profiles referenced by the HTML pages.
 * IDs 123 and 124 intentionally omit coordinates to exercise WorldQuest's
 * "location unavailable" state.
 */
export const SEED_ALUMNI = Object.freeze([
  {
    id: "101",
    name: "Aarav Sharma",
    company: "Google",
    designation: "Software Engineer",
    graduationYear: 2021,
    techStack: ["Go", "Kubernetes", "TypeScript", "System Design"],
    city: "Bengaluru",
    country: "India",
    latitude: 12.9716,
    longitude: 77.5946,
    linkedin: "https://www.linkedin.com/in/aarav-sharma-demo",
    email: "aarav.sharma@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 5,
    about: "Fictional profile. Builds scalable cloud infrastructure services and enjoys coaching students on data structures, Go, and backend interviews.",
    achievements: ["Google Cloud Hackathon Winner", "Mentored 25+ campus students"]
  },
  {
    id: "102",
    name: "Riya Mehta",
    company: "Microsoft",
    designation: "Product Manager",
    graduationYear: 2019,
    techStack: ["Product Strategy", "SQL", "Azure", "Analytics"],
    city: "Hyderabad",
    country: "India",
    latitude: 17.385,
    longitude: 78.4867,
    linkedin: "https://www.linkedin.com/in/riya-mehta-demo",
    email: "riya.mehta@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 7,
    about: "Fictional profile. Leads productivity tooling initiatives and guides students transitioning from engineering into product management.",
    achievements: ["Microsoft Launch Excellence Award", "Guest Speaker at Product Con"]
  },
  {
    id: "103",
    name: "Kabir Rao",
    company: "Razorpay",
    designation: "Full Stack Developer",
    graduationYear: 2023,
    techStack: ["JavaScript", "Node.js", "PostgreSQL", "React"],
    city: "Bengaluru",
    country: "India",
    latitude: 12.9716,
    longitude: 77.5946,
    linkedin: "https://www.linkedin.com/in/kabir-rao-demo",
    email: "",
    rarity: "common",
    mentorshipAvailable: false,
    experience: 3,
    about: "Fictional profile. Works on payment checkout APIs and frontend reliability across high-traffic merchant dashboards.",
    achievements: ["FinTech Build Sprint Finalist"]
  },
  {
    id: "104",
    name: "Ananya Das",
    company: "NVIDIA",
    designation: "AI Engineer",
    graduationYear: 2020,
    techStack: ["Python", "PyTorch", "CUDA", "AI"],
    city: "San Francisco",
    country: "USA",
    latitude: 37.7749,
    longitude: -122.4194,
    linkedin: "https://www.linkedin.com/in/ananya-das-demo",
    email: "ananya.das@demo.alumon.edu",
    rarity: "epic",
    mentorshipAvailable: true,
    experience: 6,
    about: "Fictional profile. Optimizes deep-learning inference kernels on modern GPUs and reviews undergraduate AI research projects.",
    achievements: ["NeurIPS Workshop Contributor", "Women in AI Fellow"]
  },
  {
    id: "105",
    name: "Dev Malhotra",
    company: "NovaStack Labs",
    designation: "Founder",
    graduationYear: 2017,
    techStack: ["Python", "AI", "Cloud Architecture", "Distributed Systems"],
    city: "Singapore",
    country: "Singapore",
    latitude: 1.3521,
    longitude: 103.8198,
    linkedin: "https://www.linkedin.com/in/dev-malhotra-demo",
    email: "dev.malhotra@demo.alumon.edu",
    rarity: "legendary",
    mentorshipAvailable: true,
    experience: 9,
    about: "Fictional profile. Founder building developer-focused AI infrastructure after leading distributed cloud engineering teams.",
    achievements: ["Founder Tier Alumni", "Top Campus Mentor", "Series A Technical Founder"]
  },
  {
    id: "106",
    name: "Ishita Verma",
    company: "Amazon",
    designation: "Senior Backend Engineer",
    graduationYear: 2018,
    techStack: ["Java", "AWS", "Distributed Systems", "Microservices"],
    city: "London",
    country: "UK",
    latitude: 51.5072,
    longitude: -0.1276,
    linkedin: "https://www.linkedin.com/in/ishita-verma-demo",
    email: "ishita.verma@demo.alumon.edu",
    rarity: "epic",
    mentorshipAvailable: true,
    experience: 8,
    about: "Fictional profile. Designs fault-tolerant order fulfilment systems on AWS and mentors engineers preparing for senior roles.",
    achievements: ["AWS Community Builder", "Reduced p99 latency by 42%"]
  },
  {
    id: "107",
    name: "Siddharth Nair",
    company: "Stripe",
    designation: "Staff Engineer",
    graduationYear: 2016,
    techStack: ["Ruby", "Go", "Distributed Systems", "PostgreSQL"],
    city: "Seattle",
    country: "USA",
    latitude: 47.6062,
    longitude: -122.3321,
    linkedin: "https://www.linkedin.com/in/siddharth-nair-demo",
    email: "siddharth.nair@demo.alumon.edu",
    rarity: "legendary",
    mentorshipAvailable: true,
    experience: 10,
    about: "Fictional profile. Architecting high-availability ledger systems for global payment settlement.",
    achievements: ["Distinguished Alumni Speaker", "Author of internal reliability handbook"]
  },
  {
    id: "108",
    name: "Meera Joshi",
    company: "Atlassian",
    designation: "Frontend Architect",
    graduationYear: 2019,
    techStack: ["TypeScript", "React", "Accessibility", "CSS"],
    city: "Sydney",
    country: "Australia",
    latitude: -33.8688,
    longitude: 151.2093,
    linkedin: "https://www.linkedin.com/in/meera-joshi-demo",
    email: "meera.joshi@demo.alumon.edu",
    rarity: "epic",
    mentorshipAvailable: true,
    experience: 7,
    about: "Fictional profile. Champions accessible design systems and frontend performance across collaborative web apps.",
    achievements: ["WCAG 2.2 Champion Award", "Maintainer of open-source UI kit"]
  },
  {
    id: "109",
    name: "Vikram Patel",
    company: "SAP",
    designation: "Cloud Architect",
    graduationYear: 2018,
    techStack: ["AWS", "Kubernetes", "Terraform", "Java"],
    city: "Berlin",
    country: "Germany",
    latitude: 52.52,
    longitude: 13.405,
    linkedin: "https://www.linkedin.com/in/vikram-patel-demo",
    email: "",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 8,
    about: "Fictional profile. Designs multi-region enterprise cloud migrations and mentors students on DevOps foundations.",
    achievements: ["CNCF Certified Kubernetes Architect"]
  },
  {
    id: "110",
    name: "Priya Menon",
    company: "JPMorgan",
    designation: "Quantitative Developer",
    graduationYear: 2020,
    techStack: ["Python", "C++", "SQL", "AWS"],
    city: "Mumbai",
    country: "India",
    latitude: 19.076,
    longitude: 72.8777,
    linkedin: "https://www.linkedin.com/in/priya-menon-demo",
    email: "priya.menon@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: false,
    experience: 6,
    about: "Fictional profile. Builds low-latency risk analytics engines supporting institutional trading desks.",
    achievements: ["Global Markets Tech Innovation Prize"]
  },
  {
    id: "111",
    name: "Arjun Reddy",
    company: "Flipkart",
    designation: "Data Scientist",
    graduationYear: 2021,
    techStack: ["Python", "PyTorch", "SQL", "Machine Learning"],
    city: "Bengaluru",
    country: "India",
    latitude: 12.9716,
    longitude: 77.5946,
    linkedin: "https://www.linkedin.com/in/arjun-reddy-demo",
    email: "arjun.reddy@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 5,
    about: "Fictional profile. Develops demand forecasting and recommendation ranking models for e-commerce logistics.",
    achievements: ["Kaggle Silver Medalist", "Best Data Science Capstone 2021"]
  },
  {
    id: "112",
    name: "Neha Kulkarni",
    company: "Adobe",
    designation: "UX Engineer",
    graduationYear: 2022,
    techStack: ["JavaScript", "TypeScript", "CSS", "Figma"],
    city: "Pune",
    country: "India",
    latitude: 18.5204,
    longitude: 73.8567,
    linkedin: "https://www.linkedin.com/in/neha-kulkarni-demo",
    email: "neha.kulkarni@demo.alumon.edu",
    rarity: "common",
    mentorshipAvailable: true,
    experience: 4,
    about: "Fictional profile. Bridges design and engineering to craft crisp, interactive creative cloud web interfaces.",
    achievements: ["Adobe Design Jam Winner"]
  },
  {
    id: "113",
    name: "Rohan Iyer",
    company: "Cloudflare",
    designation: "Security Engineer",
    graduationYear: 2019,
    techStack: ["Rust", "Go", "Networking", "Linux"],
    city: "Austin",
    country: "USA",
    latitude: 30.2672,
    longitude: -97.7431,
    linkedin: "https://www.linkedin.com/in/rohan-iyer-demo",
    email: "",
    rarity: "epic",
    mentorshipAvailable: false,
    experience: 7,
    about: "Fictional profile. Hardens edge TLS services and investigates large-scale distributed denial-of-service threats.",
    achievements: ["Published 3 security advisories"]
  },
  {
    id: "114",
    name: "Sneha Banerjee",
    company: "Meta",
    designation: "ML Platform Engineer",
    graduationYear: 2017,
    techStack: ["Python", "PyTorch", "Kubernetes", "AI"],
    city: "New York",
    country: "USA",
    latitude: 40.7128,
    longitude: -74.006,
    linkedin: "https://www.linkedin.com/in/sneha-banerjee-demo",
    email: "sneha.banerjee@demo.alumon.edu",
    rarity: "legendary",
    mentorshipAvailable: true,
    experience: 9,
    about: "Fictional profile. Scales training pipelines across thousands of accelerators and advises early-career AI engineers.",
    achievements: ["Keynote at PyTorch Meetup NYC", "Patented scheduling optimization"]
  },
  {
    id: "115",
    name: "Aditya Deshmukh",
    company: "Shopify",
    designation: "Engineering Manager",
    graduationYear: 2015,
    techStack: ["Ruby", "TypeScript", "GraphQL", "Cloud Architecture"],
    city: "Toronto",
    country: "Canada",
    latitude: 43.6532,
    longitude: -79.3832,
    linkedin: "https://www.linkedin.com/in/aditya-deshmukh-demo",
    email: "aditya.deshmukh@demo.alumon.edu",
    rarity: "legendary",
    mentorshipAvailable: true,
    experience: 11,
    about: "Fictional profile. Leads three merchant-tooling engineering squads and loves helping graduates navigate career growth.",
    achievements: ["Alumni Mentorship Hall of Fame"]
  },
  {
    id: "116",
    name: "Tanvi Saxena",
    company: "Zomato",
    designation: "Mobile Engineer",
    graduationYear: 2022,
    techStack: ["Kotlin", "Android", "Java", "SQL"],
    city: "Gurugram",
    country: "India",
    latitude: 28.4595,
    longitude: 77.0266,
    linkedin: "https://www.linkedin.com/in/tanvi-saxena-demo",
    email: "",
    rarity: "common",
    mentorshipAvailable: true,
    experience: 4,
    about: "Fictional profile. Builds smooth real-time order tracking experiences on Android for millions of daily diners.",
    achievements: ["Google Play Best App Nominee Team"]
  },
  {
    id: "117",
    name: "Karan Bhatia",
    company: "Datadog",
    designation: "Site Reliability Engineer",
    graduationYear: 2020,
    techStack: ["Go", "Kubernetes", "Docker", "AWS"],
    city: "Dublin",
    country: "Ireland",
    latitude: 53.3498,
    longitude: -6.2603,
    linkedin: "https://www.linkedin.com/in/karan-bhatia-demo",
    email: "karan.bhatia@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 6,
    about: "Fictional profile. Automates observability pipelines and incident runbooks for European cloud clusters.",
    achievements: ["Zero-downtime cluster migration lead"]
  },
  {
    id: "118",
    name: "Divya Krishnan",
    company: "Spotify",
    designation: "Data Engineer",
    graduationYear: 2021,
    techStack: ["Python", "SQL", "Apache Spark", "Cloud Architecture"],
    city: "Stockholm",
    country: "Sweden",
    latitude: 59.3293,
    longitude: 18.0686,
    linkedin: "https://www.linkedin.com/in/divya-krishnan-demo",
    email: "divya.krishnan@demo.alumon.edu",
    rarity: "rare",
    mentorshipAvailable: false,
    experience: 5,
    about: "Fictional profile. Curates streaming event datasets that power audio personalization and creator dashboards.",
    achievements: ["Data Engineering Guild Speaker"]
  },
  {
    id: "119",
    name: "Harshvardhan Singh",
    company: "Infosys",
    designation: "Solutions Architect",
    graduationYear: 2016,
    techStack: ["Java", "Azure", "Microservices", "System Design"],
    city: "Mumbai",
    country: "India",
    latitude: 19.076,
    longitude: 72.8777,
    linkedin: "https://www.linkedin.com/in/harshvardhan-singh-demo",
    email: "h.singh@demo.alumon.edu",
    rarity: "common",
    mentorshipAvailable: true,
    experience: 10,
    about: "Fictional profile. Advises banking and retail clients on modernizing legacy monoliths into resilient cloud services.",
    achievements: ["Certified Azure Solutions Architect"]
  },
  {
    id: "120",
    name: "Aisha Siddiqui",
    company: "Booking.com",
    designation: "Backend Engineer",
    graduationYear: 2020,
    techStack: ["Java", "Go", "PostgreSQL", "Docker"],
    city: "Amsterdam",
    country: "Netherlands",
    latitude: 52.3676,
    longitude: 4.9041,
    linkedin: "https://www.linkedin.com/in/aisha-siddiqui-demo",
    email: "",
    rarity: "rare",
    mentorshipAvailable: true,
    experience: 6,
    about: "Fictional profile. Improves search latency and reservation reliability for international travel itineraries.",
    achievements: ["Booking Tech Excellence Honoree"]
  },
  {
    id: "121",
    name: "Nikhil Ghosh",
    company: "Rakuten",
    designation: "DevOps Engineer",
    graduationYear: 2023,
    techStack: ["Docker", "Kubernetes", "Terraform", "Linux"],
    city: "Tokyo",
    country: "Japan",
    latitude: 35.6762,
    longitude: 139.6503,
    linkedin: "https://www.linkedin.com/in/nikhil-ghosh-demo",
    email: "nikhil.ghosh@demo.alumon.edu",
    rarity: "common",
    mentorshipAvailable: false,
    experience: 3,
    about: "Fictional profile. Streamlines CI/CD workflows and container orchestration across multilingual engineering teams.",
    achievements: ["Cut build times by 35%"]
  },
  {
    id: "122",
    name: "Pooja Chawla",
    company: "Careem",
    designation: "Senior Product Manager",
    graduationYear: 2018,
    techStack: ["Product Strategy", "SQL", "Analytics", "Leadership"],
    city: "Dubai",
    country: "UAE",
    latitude: 25.2048,
    longitude: 55.2708,
    linkedin: "https://www.linkedin.com/in/pooja-chawla-demo",
    email: "pooja.chawla@demo.alumon.edu",
    rarity: "epic",
    mentorshipAvailable: true,
    experience: 8,
    about: "Fictional profile. Drives mobility growth features across the Middle East and mentors aspiring product leaders.",
    achievements: ["Middle East Product Leader 2025"]
  },
  {
    id: "123",
    name: "Omkar Sawant",
    company: "Freshworks",
    designation: "Full Stack Developer",
    graduationYear: 2024,
    techStack: ["JavaScript", "Node.js", "React", "PostgreSQL"],
    city: "Chennai",
    country: "India",
    latitude: null,
    longitude: null,
    linkedin: "",
    email: "",
    rarity: "common",
    mentorshipAvailable: false,
    experience: 1,
    about: "Fictional profile with intentionally missing coordinates to test unmapped alumni handling.",
    achievements: []
  },
  {
    id: "124",
    name: "Zoya Khan",
    company: "Siemens",
    designation: "Embedded Software Engineer",
    graduationYear: 2024,
    techStack: ["C++", "Python", "Linux"],
    city: "Munich",
    country: "Germany",
    latitude: null,
    longitude: null,
    linkedin: "https://www.linkedin.com/in/zoya-khan-demo",
    email: "zoya.khan@demo.alumon.edu",
    rarity: "common",
    mentorshipAvailable: true,
    experience: 2,
    about: "",
    achievements: ["Dean's List 2024"]
  }
]);

let alumniCache = [];
let initialized = false;
let dataNotice = null;
const changeListeners = new Set();

function cloneRecord(record) {
  return {
    ...record,
    techStack: Array.isArray(record.techStack) ? [...record.techStack] : [],
    achievements: Array.isArray(record.achievements) ? [...record.achievements] : []
  };
}

function notifyListeners() {
  const snapshot = getAllAlumni();
  for (const listener of changeListeners) {
    try {
      listener(snapshot);
    } catch (err) {
      console.warn("[ALUMON data] Change listener threw an error:", err);
    }
  }

  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent("alumon:alumni-changed", { detail: { count: snapshot.length } }));
  }
}

/**
 * Loads alumni from localStorage. Seeds sample data ONLY when nothing is stored.
 * If storage contains corrupt JSON or is unavailable, keeps session data in memory
 * without overwriting anything stored in the browser.
 *
 * @returns {object[]}
 */
export function initData() {
  if (initialized) return getAllAlumni();

  const state = getAlumniStorageState();

  if (state.status === "ok") {
    alumniCache = state.value.map(cloneRecord);
    dataNotice = null;
  } else if (state.status === "missing") {
    alumniCache = SEED_ALUMNI.map(cloneRecord);
    const saved = saveStoredAlumni(alumniCache);
    dataNotice = saved
      ? null
      : "Browser storage is unavailable. Changes will only last for this session.";
  } else if (state.status === "corrupt") {
    alumniCache = SEED_ALUMNI.map(cloneRecord);
    dataNotice = "Saved alumni data looked corrupted, so it was left untouched. Showing sample data for now.";
  } else {
    alumniCache = SEED_ALUMNI.map(cloneRecord);
    dataNotice = "Browser storage is unavailable. Showing sample data for this session only.";
  }

  initialized = true;
  return getAllAlumni();
}

/**
 * Returns any non-fatal storage notice generated during initialization.
 * @returns {string|null}
 */
export function getDataNotice() {
  return dataNotice;
}

/**
 * Returns a safe cloned copy of every alumni record.
 * @returns {object[]}
 */
export function getAllAlumni() {
  if (!initialized) initData();
  return alumniCache.map(cloneRecord);
}

/**
 * Finds a single alumni record by ID (returns a clone or null).
 * @param {string|number} id
 * @returns {object|null}
 */
export function getAlumniById(id) {
  if (!initialized) initData();
  const target = cleanString(id);
  const found = alumniCache.find((item) => String(item.id) === target);
  return found ? cloneRecord(found) : null;
}

/**
 * Validates, duplicate-checks, and adds a new alumni record.
 * @param {Record<string, unknown>} rawData
 * @returns {{ ok: boolean, record?: object, errors?: string[], duplicate?: boolean }}
 */
export function addAlumni(rawData) {
  if (!initialized) initData();

  const check = validateAlumniRecord({
    ...rawData,
    id: cleanString(rawData?.id) || generateId("alu")
  });

  if (!check.valid) {
    return { ok: false, errors: check.errors };
  }

  if (isDuplicateAlumni(check.record, alumniCache)) {
    return {
      ok: false,
      duplicate: true,
      errors: ["An alumnus with the same LinkedIn URL or Name, Company, and Graduation Year already exists."]
    };
  }

  alumniCache.push(check.record);
  const persisted = saveStoredAlumni(alumniCache);
  notifyListeners();

  return {
    ok: true,
    persisted,
    record: cloneRecord(check.record)
  };
}

/**
 * Updates an existing alumni record by ID.
 * @param {string|number} id
 * @param {Record<string, unknown>} updates
 * @returns {{ ok: boolean, record?: object, errors?: string[], duplicate?: boolean }}
 */
export function updateAlumni(id, updates) {
  if (!initialized) initData();

  const target = cleanString(id);
  const index = alumniCache.findIndex((item) => String(item.id) === target);
  if (index === -1) {
    return { ok: false, errors: ["Alumni record not found."] };
  }

  const merged = {
    ...alumniCache[index],
    ...updates,
    id: alumniCache[index].id
  };

  const check = validateAlumniRecord(merged);
  if (!check.valid) {
    return { ok: false, errors: check.errors };
  }

  if (isDuplicateAlumni(check.record, alumniCache, alumniCache[index].id)) {
    return {
      ok: false,
      duplicate: true,
      errors: ["Another alumnus already has the same LinkedIn URL or Name, Company, and Graduation Year."]
    };
  }

  alumniCache[index] = check.record;
  const persisted = saveStoredAlumni(alumniCache);
  notifyListeners();

  return {
    ok: true,
    persisted,
    record: cloneRecord(check.record)
  };
}

/**
 * Removes an alumni record and cleans up related favourites, mentorship, and referral requests.
 * @param {string|number} id
 * @returns {{ ok: boolean, deleted?: object, error?: string }}
 */
export function deleteAlumni(id) {
  if (!initialized) initData();

  const target = cleanString(id);
  const index = alumniCache.findIndex((item) => String(item.id) === target);
  if (index === -1) {
    return { ok: false, error: "Alumni record not found." };
  }

  const [removed] = alumniCache.splice(index, 1);
  saveStoredAlumni(alumniCache);

  // Clean up orphaned references across other stored collections.
  const remainingFavs = getStoredFavourites().filter((favId) => String(favId) !== target);
  saveStoredFavourites(remainingFavs);

  const remainingMentorship = getStoredMentorshipRequests().filter(
    (req) => String(req.alumniId) !== target
  );
  saveStoredMentorshipRequests(remainingMentorship);

  const remainingReferrals = getStoredReferralRequests().filter(
    (req) => String(req.alumniId) !== target
  );
  saveStoredReferralRequests(remainingReferrals);

  notifyListeners();

  return { ok: true, deleted: cloneRecord(removed) };
}

/**
 * Adds a batch of pre-validated, non-duplicate records (used by Excel import).
 * @param {object[]} records
 * @returns {{ imported: number, skippedDuplicates: number, invalid: number, persisted: boolean }}
 */
export function bulkAddAlumni(records) {
  if (!initialized) initData();

  let imported = 0;
  let skippedDuplicates = 0;
  let invalid = 0;

  for (const raw of records || []) {
    const check = validateAlumniRecord({
      ...raw,
      id: cleanString(raw?.id) || generateId("alu")
    });

    if (!check.valid) {
      invalid += 1;
      continue;
    }

    if (isDuplicateAlumni(check.record, alumniCache)) {
      skippedDuplicates += 1;
      continue;
    }

    alumniCache.push(check.record);
    imported += 1;
  }

  const persisted = imported > 0 ? saveStoredAlumni(alumniCache) : true;
  if (imported > 0) notifyListeners();

  return { imported, skippedDuplicates, invalid, persisted };
}

/**
 * Returns sorted unique values for populating filter dropdowns dynamically.
 * @param {"company"|"graduationYear"|"techStack"|"city"|"country"|"designation"|"rarity"} field
 * @returns {(string|number)[]}
 */
export function getUniqueValues(field) {
  if (!initialized) initData();
  const seen = new Set();

  for (const item of alumniCache) {
    const value = item[field];
    if (Array.isArray(value)) {
      for (const entry of value) {
        const cleaned = cleanString(entry);
        if (cleaned) seen.add(cleaned);
      }
    } else if (value !== null && value !== undefined && cleanString(value) !== "") {
      seen.add(field === "graduationYear" ? Number(value) : cleanString(value));
    }
  }

  const values = [...seen];
  if (field === "graduationYear") {
    return values.sort((a, b) => Number(b) - Number(a));
  }
  return values.sort((a, b) => String(a).localeCompare(String(b)));
}

/**
 * Subscribes to any alumni collection mutation (add, update, delete, bulk import).
 * Returns an unsubscribe function.
 *
 * @param {(alumni: object[]) => void} listener
 * @returns {() => void}
 */
export function subscribeAlumniChange(listener) {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

/**
 * Explicitly restores the fictional seed dataset (never called automatically).
 * @returns {object[]}
 */
export function resetToSeedData() {
  alumniCache = SEED_ALUMNI.map(cloneRecord);
  initialized = true;
  dataNotice = null;
  saveStoredAlumni(alumniCache);
  notifyListeners();
  return getAllAlumni();
}
