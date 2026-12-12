# ABEON — Project Structure

This document describes the consolidated architecture of **ABEON** (formerly WanderWise): **one unified React + Vite frontend** (`frontend/`) and **one Node.js Express backend** (`backend/`).

---

## Top-Level Layout

```text
ABEON/
├── frontend/                     # ONE unified React 19 + Vite 8 application
│   ├── package.json              # Single frontend dependency manifest
│   ├── package-lock.json
│   ├── vite.config.js
│   ├── index.html
│   ├── .oxlintrc.json
│   ├── .env                      # Local frontend env (VITE_GOOGLE_CLIENT_ID)
│   ├── public/                   # Static assets (images, videos, bridge.html, data JSONs)
│   ├── src/
│   │   ├── main.jsx              # Central React entry point
│   │   ├── App.jsx               # Central provider tree & React Router configuration
│   │   ├── config.js             # APP_CONFIG constants
│   │   ├── context/              # Global contexts (Auth, Theme, Toast, Trip)
│   │   ├── store/                # Redux Toolkit store (community, chat, trip, services)
│   │   ├── data/                 # Shared seed datasets & destination profiles
│   │   ├── itinerary/            # Repository persistence layer (localStorage 'adeon:*')
│   │   ├── utils/                # Formatters & Trip Match 7-factor scoring engine
│   │   ├── styles/               # Global design tokens & base CSS
│   │   ├── components/           # Shared UI primitives, layout Navbar/Footer, home/chatbot/services components
│   │   ├── pages/                # Top-level route pages (Home, ServicesPage, Community, ItineraryPage, Chatbot, etc.)
│   │   └── modules/              # Integrated feature modules:
│   │       ├── auth/             # AuthPage (/signin, /signup)
│   │       ├── profile/          # Profile dashboard (/profile)
│   │       ├── guide/            # Abeon Himachal Host Hub (/guide/*)
│   │       ├── user-guide/       # Traveler marketplace, bookings & chat (/services, /service/:id, /provider/:id, /trips, /chat)
│   │       ├── community/        # Community Field Notes forum (/community)
│   │       └── itinerary/        # Full Itinerary Workspace & MapLibre GL map (/itinerary)
│   └── tests/                    # Vitest unit & integration tests (migrated from iternar-folder/tests)
│
├── backend/                      # ONE Node.js + Express 5 API proxy
│   ├── package.json              # Single backend dependency manifest (express, dotenv)
│   ├── package-lock.json
│   └── src/
│       └── server.js             # Express server on PORT 3001 (/api/health, /api/images/search, /api/weather)
│
├── docs/                         # Complete project & architecture documentation
│   ├── 00-PROJECT-OVERVIEW.md .. 05-AI-CONTEXT-CHEATSHEET.md
│   ├── architecture/
│   │   ├── PROJECT-STRUCTURE.md
│   │   ├── MIGRATION-REPORT.md
│   │   └── CONNECTIVITY-MAP.md
│   ├── itinerary/                # Original itinerary design & API docs
│   ├── legacy-readmes/           # Preserved READMEs from all original sub-projects
│   └── legacy-prototypes/        # Preserved raw HTML & MP4 prototypes from team modules
│
├── package.json                  # Root convenience scripts (delegates to frontend/ and backend/)
├── .env.example                  # Combined frontend & backend environment template
├── .gitignore
└── README.md
```
