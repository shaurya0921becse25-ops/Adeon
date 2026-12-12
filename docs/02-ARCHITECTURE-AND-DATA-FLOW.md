# Architecture and Data Flow

> **Related Docs:** See [00-PROJECT-OVERVIEW.md](./00-PROJECT-OVERVIEW.md) for high-level flows and [03-API-AND-INTERFACES.md](./03-API-AND-INTERFACES.md) for local server endpoints and `localStorage` schemas.

---

## 1. Design Patterns & Conventions

### State Management Strategy (Hybrid)
ABEON uses three distinct state layers depending on scope and mutation frequency:
1. **Top-Level React Contexts (`src/context/`)**: Low-frequency global state (`AuthContext`, `ThemeContext`, `ToastContext`, `TripContext`).
2. **Redux Toolkit (`src/store/`)**: High-frequency, structured state with memoized selectors (`communitySlice`, `chatSlice`, `tripSlice`, `servicesSlice`).
3. **Module-Scoped Contexts & Repositories (`src/modules/*`, `src/itinerary/*`)**:
   - **Itinerary**: Repository pattern (`TripRepository`, `PlaceRepository`, `VisitRepository`, etc.) reading/writing normalized `TripStore` objects to `localStorage`, consumed in React via `useTripStore(tripId)`.
   - **Guide Portal (`/guide/*`)**: Self-contained `AppProvider` (`src/modules/guide/data/AppContext.jsx`) synced with the traveler marketplace via `sharedDataBridge.js`.
   - **User Guide (`/services`, `/chat`, etc.)**: `UserGuideWrapper` mounts module-specific `ToastProvider`, `AuthProvider`, `BookingProvider`, and `ChatProvider`.
   - **Community (`/community`)**: `CommunityProvider` + `useCommunityPosts` hook.

### Routing & Layout Chrome (`src/App.jsx`)
- **Role-Based Guards:**
  - `RequireAuth({ children, allowedRole })`: Redirects unauthenticated users to `/signin`. If `allowedRole` does not match `userRole`, redirects guides to `/guide` and travelers to `/`.
  - `PublicOnlyRoute({ children })`: Redirects authenticated users away from `/signin` and `/signup` to their role home (`/` or `/guide`).
- **Conditional Chrome (`AppShell`):**
  - `Navbar` and `TravelerGatePreloader` render only when `!isAuthPage && !isGuidePage && userRole !== 'guide'`.

### Styling Conventions
- **Zero CSS Frameworks:** No Tailwind, MUI, or Bootstrap.
- **Design Tokens:** Global custom properties in `src/styles/tokens.css` and `src/styles/base.css` (and module-level tokens in `src/modules/user-guide/styles/tokens.css`).
- **Component CSS vs. CSS Modules:** Most components import co-located `.css` files (`Button.jsx` + `Button.css`); `src/modules/profile/` uses CSS Modules (`*.module.css`).
- **Theme:** `ThemeContext.jsx` enforces `data-theme="light"` on `document.documentElement`.

### Error Handling & Fallbacks
- `localStorage` / `sessionStorage` reads and writes are wrapped in `try/catch` blocks with console warnings and seed-data fallbacks.
- `src/itinerary/storage.js` includes an in-memory `Map` fallback if `window.localStorage` is unavailable, and throws structured `{ code: 'STORAGE_FULL' | 'STORAGE_ERROR', message }` errors on write failures.
- `ImageService.searchImage` (`src/modules/itinerary/services/imageService.js`) uses an `AbortController` (2.5s timeout) and falls back deterministically to curated Unsplash URLs if the local image server is offline.

---

## 2. Data Models & Client-Side Schema

Because ABEON runs without a required database server, all domain entities are modeled as JSON structures persisted in browser storage.

### A. Itinerary Domain Model (`src/itinerary/types.js`)
Each trip is stored as a self-contained `TripStore` aggregate under `localStorage` key `adeon:trip:<tripId>`, indexed by `adeon:trips` (`{ ids: string[] }`):

```text
TripStore
 ├── trip: Trip                 (id, title, destination, startDate, endDate, currency, budget, status, seedId)
 ├── places: Place[]            (id, tripId, name, category, latitude, longitude, estimatedCost, isFavorite)
 ├── days: Day[]                (id, tripId, date, title, dayNote, transportNote, weatherIcon, weatherTemp)
 ├── visits: Visit[]            (id, tripId, dayId -> Day.id, placeId -> Place.id, order, scheduledTime)
 ├── expenses: Expense[]        (id, tripId, name, amount, category, date, dayIndices, linkedTransportId, linkedShopEntryId)
 ├── transports: TransportBooking[] (id, tripId, type, status, title, confirmationCode, carrier, from, to, price)
 ├── packingItems: PackingItem[]    (id, tripId, text, category, quantity, checked, order)
 ├── todoItems: TodoItem[]          (id, tripId, title, description, done, priority, dueDate, order)
 ├── foodGuide: FoodGuideEntry[]    (id, tripId, name, emoji, tagLine, story, whereToFind, tip, tried)
 └── shopGuide: ShopGuideEntry[]    (id, tripId, name, emoji, tagLine, story, whereToBuy, tip, bought, linkedExpenseId)
```

### B. Auth & Account Model (`src/context/AuthContext.jsx`)
Stored in `localStorage` under `wanderwise_accounts`:
- `id`: string (e.g. `'usr-traveler-demo'`, `'guide-agam-demo'`, `'usr-<timestamp>'`, `'google-<timestamp>'`)
- `name` / `fullName`: string
- `email`: string (lowercased, unique key)
- `role`: `'traveler' | 'guide'`
- `password`: string (plaintext in demo `localStorage`; `'oauth'` for Google users)
- `avatar`: URL or `/agam-profile.jpg`
- `handle`: string (e.g. `'@demo1'`)

### C. Marketplace & Bridge Model (`sharedDataBridge.js`)
Shared between `/guide/*` and `/services` via `localStorage`:
- `abeon_profile`: Guide profile object (name, location, bio, specialties, verification status).
- `abeon_services`: Array of guide service listings (id, title, category, price, duration, city, images).
- `abeon_bookings`: Array of traveler booking requests (`pending`, `confirmed`, `declined`, `completed`).
- `abeon_shared_chat_threads`: Array of conversation threads between travelers and guides.

---

## 3. State & Data Lifecycle

### 1. Trip Match → Itinerary Handoff
```text
[Chatbot.jsx (/trip-match)]
   │ User completes 4 steps (scenery, vibe, travelers, moment)
   ▼
[chatSlice.js] ──► calculateMatchScores() ──► Top destination matches
   │ User clicks "Plan this trip"
   ▼
dispatch(setPendingPlan({ city, days, budget, vibe, group })) ──► [tripSlice.js]
   │                                                                   │
   │                                            [TripContext.jsx] ◄────┘
   ▼
navigate('/itinerary') ──► [ItineraryPage.jsx] ──► [MainPage / TripApp]
```

### 2. Guide ↔ Traveler Real-Time Sync (`sharedDataBridge.js`)
```text
[Guide Portal (/guide/*)]                         [Traveler Marketplace (/services, /chat)]
   │ Calls broadcastDataChange(key, payload)         │
   ├──► Writes to localStorage (abeon_*)             │
   ├──► Posts to BroadcastChannel('abeon_travel_bridge') ──► Triggers subscribeToDataChanges()
   └──► (If port 5173/5174) posts to hidden /bridge.html iframe
```

### 3. Complete `localStorage` & `sessionStorage` Key Registry

| Storage | Key | Owner | Contents |
| :--- | :--- | :--- | :--- |
| `localStorage` | `wanderwise_accounts` | `AuthContext.jsx` | Registered + seeded demo accounts |
| `localStorage` | `wanderwise_user` | `AuthContext.jsx` | Active user object (cleared on logout; not auto-hydrated on mount) |
| `localStorage` | `wanderwise_role` | `AuthContext.jsx` | Active role (`'traveler'` or `'guide'`) |
| `localStorage` | `abeon_trip_context_v1` | `TripContext.jsx` | Active `{ city, date, partySize, budget }` |
| `localStorage` | `wanderwise_community_posts` | `communitySlice.js` | Community posts & comments |
| `localStorage` | `wanderwise_saved_places` | `communitySlice.js` | Bookmarked places from community |
| `localStorage` | `wanderwise_services_state_v2` | `servicesSlice.js` | Guides, services, reviews, bookings, threads, saved/compare IDs |
| `localStorage` | `adeon:trips` | `src/itinerary/storage.js` | `{ ids: string[] }` index of all trips |
| `localStorage` | `adeon:trip:<id>` | `src/itinerary/storage.js` | Full `TripStore` JSON for a single trip |
| `localStorage` | `abeon_profile`, `abeon_services`, `abeon_bookings`, `abeon_shared_chat_threads` | `sharedDataBridge.js` | Cross-portal guide/traveler marketplace state |
| `localStorage` | `abeon_reviews`, `abeon_calendar`, `abeon_selected_service` | `guide/AppContext.jsx` | Guide reviews, availability calendar, selected service |
| `sessionStorage` | `wanderwise_trip_match_session_v2` | `chatSlice.js` | Current Trip Match quiz step, preferences, results |
| `sessionStorage` | `abeon_traveler_gate_passed` | `AuthContext.jsx` / `TravelerGatePreloader.jsx` | Controls traveler preloader animation per session |
