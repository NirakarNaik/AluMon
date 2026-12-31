# ALUMON — Gotta Connect 'Em All!

**A gamified alumni management and discovery platform built as a university web development capstone.**

Alumon transforms a traditional alumni directory into an interactive, Pokémon-inspired experience where students can discover alumni as collectible trading cards, explore their locations on a global map, track mentorship and referral requests, and analyse the alumni network.

---

## Running Locally

Because ALUMON uses **ES6 JavaScript modules** (`<script type="module">`), it **must** be opened from a local HTTP server — opening `index.html` directly via `file://` will be blocked by browser CORS rules.

From the project folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000` in your browser. (VS Code **Live Server** works too.)

---

## Features

- **AlumonDex (`pages/directory.html`):** Collectible trading cards (Common, Rare, Epic, Legendary), offline-safe avatar fallbacks, favourites collection, live partial search, 9 combined filters (name, year, company, skill, city, country, role, rarity, mentorship availability), non-mutating sorting (featured, rarity, name A–Z / Z–A, year newest / oldest, experience most / least, company), Grid/List toggle, and full profile dialogs.
- **WorldQuest (`pages/map.html`):** Interactive global map powered by Leaflet + OpenStreetMap + MarkerCluster. Uses only stored coordinates (never invents lat/lng), lists unmapped alumni explicitly as **"location unavailable"**, provides city side panel, hotspots, filters, search, reset, and Map/List toggle.
- **MentorGym (`pages/mentorship.html`):** Mentorship and referral discovery and requests stored in the browser. Validates inputs, blocks duplicate active requests of the same type to the same alumnus, and supports Cancel plus clearly labelled **Demo: Accept / Decline** controls. *No real message or email is ever sent.*
- **Trainer Dashboard (`pages/dashboard.html`):** Live totals, XP bar, featured alumni, recent activity, and 4 Chart.js charts (Graduation Year, Tech Stacks, Top Companies, and Location).
- **Admin Control Centre (`pages/admin.html`):** Excel `.xlsx` / `.xls` import via SheetJS (preview every row with validation errors and duplicates before confirming import), downloadable 16-column template, and full add/search/edit/delete CRUD with confirmation and cascading cleanup of favourites & requests.
- **Landing Experience (`index.html`):** Original procedural Three.js 3D meadow, twin discovery gates, running/waving leaf-sprout explorer creature, GSAP ScrollTrigger reveals, Lenis smooth scroll, and floating foil cards. Respects `prefers-reduced-motion` and pauses when off-screen or hidden.
- **Theme Persistence:** Switches cleanly between Day Route (light default) and Twilight Route (dark mode) using `alumon_v1_theme`.

---

## Tech Stack & Pinned Libraries

| Layer | Technology / Pinned Version |
| --- | --- |
| Core | HTML5, CSS3, Vanilla JavaScript ES6+ Modules (no framework, backend, or database) |
| Data Import | SheetJS `0.20.3` (`cdn.sheetjs.com`) |
| Global Map | Leaflet `1.9.4` + OpenStreetMap tiles (with attribution) + Leaflet.markercluster `1.5.3` |
| Charts | Chart.js `4.4.1` |
| Visual Effects | Three.js `0.160.0`, GSAP `3.12.5` + ScrollTrigger, Lenis `1.1.13` |
| Persistence | Browser `localStorage` |

Every external library degrades gracefully with a clear message if it fails to load offline.

---

## Project Structure

```text
AluMon/
├── index.html                  # Landing page (3D meadow & feature showcase)
├── pages/
│   ├── dashboard.html          # Trainer Dashboard & 4 Chart.js charts
│   ├── directory.html          # AlumonDex directory, filters & favourites
│   ├── map.html                # WorldQuest global alumni map
│   ├── profile.html            # Standalone alumni profile page
│   ├── mentorship.html         # MentorGym mentorship & referrals
│   └── admin.html              # Trainer Control Centre (Excel import & CRUD)
├── css/
│   ├── style.css               # Design tokens (Day Route & Twilight Route), layout & dialogs
│   ├── cards.css               # Collectible TCG cards & foil sheen
│   ├── dashboard.css           # Dashboard, map, mentorship, admin & profile styles
│   └── responsive.css          # Responsive breakpoints & reduced motion
├── js/
│   ├── app.js                  # Page detection & module initialization
│   ├── data.js                 # Single alumni collection (24 seed records) & CRUD
│   ├── storage.js              # Safe localStorage wrapper
│   ├── utils.js                # Shared validation, duplicate checks & safe DOM helpers
│   ├── alumni.js               # Directory & card rendering (event delegation)
│   ├── favourites.js           # Add, remove, list & empty state
│   ├── search.js               # Partial search & Quick Search dialog
│   ├── filters.js              # Combined filters & non-mutating sorting
│   ├── profile.js              # Profile dialog & standalone profile page
│   ├── excelParser.js          # SheetJS parsing, validation & template generator
│   ├── admin.js                # Admin import preview & CRUD screens
│   ├── map.js                  # WorldQuest Leaflet + MarkerCluster map
│   ├── mentorship.js           # Mentorship & referral requests (demo controls)
│   ├── dashboard.js            # Live statistics & 4 Chart.js charts
│   ├── theme.js                # Theme preference & toggle
│   └── effects.js              # Three.js 3D meadow, GSAP, Lenis & foil tilt
└── README.md
```

---

## Browser Storage Keys

| Key | Stores |
| --- | --- |
| `alumon_v1_alumni` | All alumni records (seeded with 24 fictional profiles only when missing) |
| `alumon_v1_favourites` | Bookmarked alumni IDs |
| `alumon_v1_mentorship` | Demo mentorship requests |
| `alumon_v1_referrals` | Demo referral requests |
| `alumon_v1_theme` | Saved appearance preference (`light` / `dark`) |

---

## Excel Import Columns (First Sheet of `.xlsx` / `.xls`)

**Required:** `Name`, `Company`, `Designation`, `Graduation Year`, `City`, `Country`.

**Optional & Defaults:**

| Column | Format / Default |
| --- | --- |
| `Tech Stack` | Comma-separated list (default: empty) |
| `LinkedIn` | Valid `http(s)` URL (hidden if blank/invalid) |
| `Email` | Valid email address (default: empty) |
| `Latitude` / `Longitude` | Ranges `[-90, 90]` / `[-180, 180]` (default: not mapped / `null`) |
| `Experience` | Number `0–70` (default: `0`) |
| `Mentorship Availability` | `Yes` / `No` (default: `No`) |
| `Rarity` | `common`, `rare`, `epic`, `legendary` (default: `common`) |
| `About` | Plain text bio (default: empty) |
| `Achievements` | Semicolon-separated list (default: empty) |

A row is flagged as a **duplicate** if it shares a normalized LinkedIn URL **or** the same `Name + Company + Graduation Year` with either a stored record or an earlier row in the same spreadsheet.

---

## Security & Demo Disclaimer

- **Client-side admin controls are NOT real security.** Because this capstone runs entirely in the browser with no backend, authentication, or database, `pages/admin.html` is for demonstration only. Do not store sensitive or real personal data in this app.
- All typed and uploaded data is treated as untrusted: rendered with `textContent` (never `innerHTML` or `eval`), validated URLs restricted to `http://` / `https://`, and external links opened with `rel="noopener noreferrer"`.
- Mentorship Accept/Decline controls are clearly labelled browser-only demo actions — no real emails or messages are sent.
- All alumni profiles included in the seed dataset are completely fictional.

---

## Roadmap

- [x] Project concept and feature planning
- [x] Semantic HTML5 foundation across all 7 pages
- [x] CSS design system, trading card themes and responsive layout
- [x] Phase 1: Core data, storage, validation & ES module app shell
- [x] Phase 2: Directory, favourites, search, filters, sorting & profiles
- [x] Phase 3: Excel import preview/template & admin CRUD
- [x] Phase 4: WorldQuest global map & MentorGym requests
- [x] Phase 5: Dashboard charts, theme toggle, 3D landing effects & README

---

*Academic Web Development Capstone Project*
