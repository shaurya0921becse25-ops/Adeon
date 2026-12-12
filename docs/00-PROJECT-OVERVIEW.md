# Project Overview — ABEON (WanderWise 2.0)

> **Self-Contained Knowledge Base:** This document introduces the ABEON travel planning platform, its tech stack, system architecture, and core user flows. For file-level details, see [01-DIRECTORY-AND-FILE-MAP.md](./01-DIRECTORY-AND-FILE-MAP.md); for state and data models, see [02-ARCHITECTURE-AND-DATA-FLOW.md](./02-ARCHITECTURE-AND-DATA-FLOW.md).

---

## 1. Project Purpose & Elevator Pitch

**ABEON** (package name `wanderwise2.0`) is a feasibility-first travel planning and local-guide marketplace web application.

### Problem It Solves
Most travel planners fail on logistics—closing times, unrealistic transit durations, budget overruns, and fragmented spreadsheets. ABEON unifies:
1. **Feasibility-first destination discovery & matching** (`Home`, `/trip-match` explainable scoring engine).
2. **Community "Field Notes"** (`/community`) with honest local prices, gate/timing tips, and one-click place bookmarking.
3. **Full itinerary workspace** (`/itinerary`) with day-by-day scheduling, interactive MapLibre GL maps, expense tracking, transport bookings, packing/to-do checklists, and food/shopping guides.
4. **Two-sided Local Guide Marketplace**:
   - **Traveler Portal** (`/services`, `/service/:id`, `/provider/:id`, `/trips`, `/chat`): Browse local experiences, request bookings, and message guides.
   - **Guide Host Hub** (`/guide/*`): Dedicated portal for local guides to manage services, calendar availability, booking requests, earnings, reviews, verification, and traveler messages.
5. **User Profile & Auth** (`/signin`, `/signup`, `/profile`): Role-based authentication (`traveler` vs `guide`) with email/password and Google Identity Services (GIS) OAuth, plus a unified traveler profile dashboard.

### Target Users
- **Travelers (`role: 'traveler'`)**: Plan feasible multi-day trips, discover vetted destinations, read/post field notes, and book verified local guides.
- **Local Guides (`role: 'guide'`)**: List experiences (e.g., Himachal treks, heritage walks, cooking classes), manage availability calendars, respond to bookings, and chat with travelers.

---

## 2. Tech Stack & Key Dependencies

Defined in `package.json`:

| Category | Package / Technology | Version | Purpose in This Codebase |
| :--- | :--- | :--- | :--- |
| **Core UI** | `react`, `react-dom` | `^19.2.8` | Component rendering, hooks, StrictMode root mount (`src/main.jsx`). |
| **Build Tool** | `vite`, `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Fast HMR dev server and production bundler (`vite.config.js`). |
| **Routing** | `react-router-dom` | `^7.18.4` | Client-side routing, role-based route guards (`RequireAuth`, `PublicOnlyRoute`), nested `/guide/*` routes (`src/App.jsx`). |
| **State Management** | `@reduxjs/toolkit`, `react-redux` | `^2.13.0` / `^9.3.0` | Global slices for `community`, `chat` (Trip Match), `trip` (pending plan handoff), and `services` (`src/store/index.js`). |
| **Context API** | React Context | Built-in | Low-frequency global state (`AuthContext`, `ThemeContext`, `ToastContext`, `TripContext`) plus module-scoped contexts (`guide`, `user-guide`, `community`). |
| **Mapping** | `maplibre-gl` | `^6.15.0` | Interactive vector/raster maps (OpenFreeMap Positron/Liberty/Dark/Fiord + CARTO fallback) in `src/modules/itinerary/components/TripWorkspace/PlanTab.jsx`. |
| **Charts & 3D Globe** | `recharts`, `cobe` | `^3.10.1` / `^2.0.1` | Earnings/analytics charts and WebGL interactive globe in `src/modules/guide/ui/cobe-globe.jsx` & `GlobeHero.jsx`. |
| **Animation & Noise** | `gsap`, `simplex-noise` | `^3.15.0` / `^4.0.3` | Home scroll/hero animations and procedural visual effects. |
| **Icons & IDs** | `lucide-react`, `nanoid` | `^1.57.0` / `^6.0.2` | Consistent SVG icon set and collision-resistant IDs for itinerary entities. |
| **Styling** | Vanilla CSS + CSS Modules | — | Custom properties (`src/styles/tokens.css`, `src/styles/base.css`), component CSS, and CSS Modules (`src/modules/profile/*.module.css`). No Tailwind or MUI. |
| **Linting** | `oxlint` | `^1.81.0` | Fast JS/React linter configured via `.oxlintrc.json` (`react/rules-of-hooks`, `react/only-export-components`). |
| **Auth SDK** | Google Identity Services | Script in `index.html` | Client-side Google One Tap / OAuth JWT credential decoding in `src/modules/auth/AuthPage.jsx`. |

---

## 3. High-Level System Architecture

ABEON is primarily a **client-side React SPA** backed by browser storage (`localStorage` / `sessionStorage`), `BroadcastChannel` + `postMessage` cross-tab synchronization, and optional local Express microservices (located in `iternar-folder/server/` and `sign-in-up-profile/server/`).

```text
+-----------------------------------------------------------------------------------+
|                              BROWSER (React 19 SPA)                               |
|                                                                                   |
|  [index.html] (Google Fonts + GIS OAuth script)                                   |
|       └──► [src/main.jsx] ──► [src/App.jsx]                                       |
|                                   │                                               |
|            ┌──────────────────────┼──────────────────────┐                        |
|            ▼                      ▼                      ▼                        |
|   [Redux Store]          [Global Contexts]      [Module Contexts & Repos]         |
|   - communitySlice       - AuthContext          - itinerary/* (localStorage repos)|
|   - chatSlice            - ThemeContext         - guide/AppContext (BroadcastCh)  |
|   - tripSlice            - ToastContext         - user-guide/*Context             |
|   - servicesSlice        - TripContext          - community/CommunityContext      |
|            │                      │                      │                        |
|            └──────────────────────┴──────────────────────┘                        |
|                                   │                                               |
|            ┌──────────────────────┼──────────────────────┐                        |
|            ▼                      ▼                      ▼                        |
|   Traveler Routes           Guide Portal           Auth & Profile                 |
|   - / (Home)                - /guide/*             - /signin, /signup             |
|   - /services, /trips         (Host Hub)           - /profile                     |
|   - /community                                                                    |
|   - /itinerary, /itinerary/:tripId                                                |
|   - /trip-match                                                                   |
+-----------------------------------------------------------------------------------+
            │                                              │
            ▼ (External Tile/Font/OAuth APIs)              ▼ (Optional Local APIs)
  - OpenFreeMap / CARTO / Unsplash               - localhost:3001 (/api/images/search)
  - Google Identity Services (accounts.google.com) - sign-in-up-profile/server (port 4000)
```

> **Note on Repository Layout:** The root `src/` directory is the **unified ABEON application**. The root-level folders `abeon/`, `fee-2/`, `home/`, `iternar-folder/`, and `sign-in-up-profile/` are the original standalone feature sub-projects that were integrated into `src/` (some optional backend servers still reside in `iternar-folder/server/` and `sign-in-up-profile/server/`).

---

## 4. Core User Flows

### Flow 1: Authentication & Role Routing (`/signin`, `/signup`)
1. Unauthenticated visitors hitting `/` are redirected by `RootRedirect` in `src/App.jsx` to `/signin`.
2. Users can sign in with email/password (seeded demo accounts: `demo1@gmail.com` for Traveler, `demo2@gmail.com` for Guide, password `1234`) or via Google Identity Services (`signInWithGoogle`).
3. **Travelers** (`role === 'traveler'`) are routed to `/` (Home) and see the `TravelerGatePreloader` and global `Navbar`.
4. **Guides** (`role === 'guide'`) are routed to `/guide` (the Himachal Host Hub `GuideApp`) without the traveler navbar.
5. `AuthContext` starts with `user = null` on fresh page load (session is not auto-hydrated from `localStorage` on mount), requiring sign-in per browser load.

### Flow 2: Explainable Trip Match (`/trip-match`)
1. A 4-step guided quiz (`scenery` → `vibe` → `travelers` → `moment`) updates `chatSlice` in Redux (persisted to `sessionStorage` under `wanderwise_trip_match_session_v2`).
2. Entering the `result` step runs `calculateMatchScores(preferences, 'all')` (`src/utils/matchScore.js`), scoring pilot destinations across 7 weighted dimensions (`vibe`, `scenery`, `season`, `climate`, `crew`, `pace`, `mustHaves`).
3. Users can filter results by region/budget, compare up to 3 cities (`CompareModal`), or click **"Plan this trip"** to dispatch `setPendingPlan` to `tripSlice` and navigate to `/itinerary`.

### Flow 3: Itinerary Planning Workspace (`/itinerary`, `/itinerary/:tripId`)
1. `ItineraryPage.jsx` calls `SeedLoader.ensureInitialSeedLoaded()` to guarantee a seeded trip (e.g., Japan) exists in `localStorage` under `adeon:trips` and `adeon:trip:<id>`.
2. In `MainPage`, travelers view/create trips; selecting a trip opens `TripApp` with tabs for **Overview**, **Plan** (day-by-day visits + interactive `maplibre-gl` map), **Cost** (expenses & budget), **Transport**, **Lists** (packing & to-dos), and **Shop/Food** guides.
3. All mutations go through repository modules (`TripRepository`, `PlaceRepository`, `VisitRepository`, etc.) via `useTripStore`.

### Flow 4: Community Field Notes (`/community`)
1. `Community.jsx` mounts `src/modules/community/pages/Community.jsx` wrapped in `CommunityProvider`.
2. Travelers browse, search, filter by category/city/tag, sort (`hot`, `new`, `top`, `discussed`), upvote/like, comment, save posts, and create new posts via `CreatePostModal`.

### Flow 5: Local Guide Marketplace & Host Hub (`/services` ↔ `/guide/*`)
1. Travelers browse local services at `/services` (`SearchPage` inside `UserGuideWrapper`), inspect details (`/service/:id`), view provider profiles (`/provider/:id`), submit booking requests, and chat (`/chat`).
2. Guides manage those same services, bookings, calendar blocks, and chat threads inside `/guide/*`.
3. Cross-portal data synchronization uses `sharedDataBridge.js` (`localStorage` keys `abeon_profile`, `abeon_services`, `abeon_shared_chat_threads`, `abeon_bookings`, plus `BroadcastChannel('abeon_travel_bridge')` and an optional `bridge.html` iframe for cross-origin `5173 <-> 5174` standalone mode).
