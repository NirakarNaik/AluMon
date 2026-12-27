# 🎮 ALUMON — Gotta Connect 'Em All!

**A gamified alumni management and discovery platform.**

Alumon transforms the traditional alumni directory into an interactive, Pokémon-inspired experience where students can discover alumni, explore their professional journeys, and build meaningful connections.

Instead of searching through boring spreadsheets, discover alumni through collectible trading cards, explore their locations on a global map, and find the right people for mentorship, career guidance, and referrals.

## ✨ Features

### 🃏 1. AlumonDex — Interactive Alumni Directory

- Display alumni as collectible, Pokémon-inspired trading cards.
- Different card rarity tiers: Common, Rare, Epic and Legendary.
- View detailed alumni profiles.
- Search alumni by name and company.
- Filter by graduation year and tech stack.
- Direct LinkedIn profile access.

### 🌍 2. WorldQuest — Global Alumni Map

- Explore alumni locations across the globe.
- Interactive map powered by Leaflet.js and OpenStreetMap.
- Discover alumni by city and country.
- View alumni clusters and city-wise statistics.
- Click locations to discover alumni in that region.

### 🤝 3. MentorGym — Mentorship & Referrals

- Send mentorship and referral requests.
- Discover alumni available for mentorship.
- Bookmark favourite alumni.
- Track mentorship request status.

### 📊 4. Trainer Dashboard

- Total registered alumni.
- Alumni distribution by graduation year.
- Top companies and popular tech stacks.
- Alumni geographic distribution.
- Mentor leaderboard and statistics.

### 🎨 5. Gamification & Personalisation

- Multiple card tiers and visual themes.
- Interactive hover effects and animations.
- Dark mode.
- Alumni recommendations based on interests and skills.

## 🛠️ Tech Stack

| Technology       | Purpose                                   |
| ---------------- | ----------------------------------------- |
| HTML5            | Semantic structure                        |
| CSS3             | Styling, animations and responsive design |
| JavaScript       | Application logic and interactivity       |
| DOM Manipulation | Dynamic card and profile rendering        |
| SheetJS          | Excel file parsing                        |
| Leaflet.js       | Interactive global alumni map             |
| OpenStreetMap    | Map tiles                                 |
| Chart.js         | Alumni analytics                          |
| LocalStorage     | Favourites, requests and preferences      |

**Architecture:** Vanilla HTML5, CSS3 and JavaScript. No frontend framework required.

> **Current Status:** Complete semantic **HTML5 foundation only** (no CSS stylesheets, JavaScript logic, or backend implemented yet).

## 📂 Project Structure

```text
ALUMON/
│
├── index.html                  # Landing page
├── pages/
│   ├── dashboard.html          # Trainer Dashboard
│   ├── directory.html          # AlumonDex (alumni card directory)
│   ├── map.html                # WorldQuest (global alumni map)
│   ├── profile.html            # Standalone alumni profile
│   ├── mentorship.html         # MentorGym (mentorship & referrals)
│   └── admin.html              # Trainer Control Centre (admin & upload)
│
├── css/                        # Planned (placeholders linked in HTML)
│   ├── style.css
│   ├── cards.css
│   ├── dashboard.css
│   └── responsive.css
│
├── js/                         # Planned (placeholders linked in HTML)
│   ├── app.js
│   ├── dashboard.js
│   ├── alumni.js
│   ├── search.js
│   ├── excelParser.js
│   ├── map.js
│   ├── mentorship.js
│   └── storage.js
│
├── data/                       # Planned
│   └── alumni.json
│
├── assets/                     # Planned
│   ├── images/
│   └── icons/
│
└── README.md
```

## 📥 Excel Data Import

Administrators can upload Excel files containing alumni information.

**Supported fields:**

| Field                | Description             |
| -------------------- | ----------------------- |
| Name                 | Alumni's full name      |
| Company              | Current organisation    |
| Designation          | Current job title       |
| Graduation Year      | Year of graduation      |
| Tech Stack           | Technologies and skills |
| LinkedIn             | LinkedIn profile URL    |
| City                 | Current city            |
| Country              | Current country         |
| Latitude             | Geographic latitude     |
| Longitude            | Geographic longitude    |
| Email (optional)     | Contact email address   |

Excel data is parsed using SheetJS and converted into JavaScript objects for dynamic rendering.


### Explore

- Browse the alumni directory.
- Upload sample alumni data.
- Explore collectible cards.
- Discover alumni on the global map.
- Try search, filters and bookmarking.

## 🗺️ Development Roadmap

- [x] Project concept and feature planning
- [x] Semantic HTML5 foundation across all 7 pages
- [ ] CSS design system, trading card themes and responsive layout
- [ ] JavaScript interactivity, search and filtering
- [ ] Excel upload and SheetJS parsing
- [ ] Interactive global map (Leaflet.js + OpenStreetMap)
- [ ] LocalStorage favourites and mentorship/referral requests
- [ ] Analytics charts (Chart.js)
- [ ] Recommendation system
- [ ] Light/dark mode toggle and UI polish

## 🔮 Future Scope

- Alumni authentication and verified profiles.
- Real-time mentorship messaging.
- AI-powered alumni recommendations.
- Alumni event discovery and registration.
- Automated alumni data updates.
- Backend integration and centralised database.

## 🎯 Project Objective

The objective of Alumon is to make alumni networking more accessible, engaging and interactive by combining professional networking with gamification.


---

*Academic Web Development Capstone Project*
