# Connectivity Map — ABEON

This document maps all cross-module data flows, routes, messaging bridges, and backend connections in the unified `frontend/` + `backend/` application.

---

## 1. Central Routing & Role Access (`frontend/src/App.jsx`)

| Route | Guard | Target Component |
| :--- | :--- | :--- |
| `/signin`, `/signup` (`/login` → `/signin`) | `PublicOnlyRoute` | `modules/auth/AuthPage.jsx` |
| `/` | `RootRedirect` | `pages/Home.jsx` (traveler) or `/guide` (guide) or `/signin` (guest) |
| `/services` | `RequireAuth("traveler")` | `pages/ServicesPage.jsx` → `modules/user-guide/pages/SearchPage.jsx` |
| `/service/:id`, `/service-details`, `/provider/:id`, `/trip`, `/trips` | `RequireAuth("traveler")` | `UserGuideWrapper` + respective `modules/user-guide/pages/*` |
| `/chat` | `RequireAuth` (any role) | `UserGuideWrapper` + `modules/user-guide/pages/Chat.jsx` |
| `/community` | `RequireAuth("traveler")` | `pages/Community.jsx` → `modules/community/pages/Community.jsx` |
| `/itinerary`, `/itinerary/:tripId` | `RequireAuth("traveler")` | `pages/ItineraryPage.jsx` → `MainPage` / `TripApp` |
| `/trip-match` (`/chatbot` → `/trip-match`) | `RequireAuth("traveler")` | `pages/Chatbot.jsx` |
| `/profile` | `RequireAuth("traveler")` | `modules/profile/Profile.jsx` |
| `/guide/*` | `RequireAuth("guide")` | `modules/guide/App.jsx` (Host Hub) |
| `/dashboard` | `RequireAuth` | Redirects to `/guide` or `/itinerary` |

---

## 2. Cross-Module Communication & Data Flows

1. **Authentication & Role Switching:**
   - `AuthContext` (`frontend/src/context/AuthContext.jsx`) manages `accounts` (`localStorage: wanderwise_accounts`), `user`, and `userRole` (`'traveler' | 'guide'`).
   - Supports email/password (seeded `demo1@gmail.com` / `demo2@gmail.com`, password `1234`) and Google Identity Services JWT decoding (`AuthPage.jsx`).

2. **Customer ↔ Guide Messaging & Booking Flow:**
   - `frontend/src/modules/user-guide/data/sharedDataBridge.js` and `frontend/src/modules/guide/data/sharedDataBridge.js` share `localStorage` keys (`abeon_profile`, `abeon_services`, `abeon_shared_chat_threads`, `abeon_bookings`) and broadcast live updates via `BroadcastChannel('abeon_travel_bridge')`.
   - `servicesSlice.js` also maintains Redux state (`wanderwise_services_state_v2`) for service discovery, compare, reviews, and booking status.

3. **Trip Match → Itinerary Handoff:**
   - `Chatbot.jsx` updates `chatSlice` (`sessionStorage: wanderwise_trip_match_session_v2`), computes 7-factor scores via `src/utils/matchScore.js`, and dispatches `setPendingPlan` to `tripSlice`.
   - `TripContext` syncs `pendingPlan` (`localStorage: abeon_trip_context_v1`) and `ItineraryPage.jsx` loads/creates trips via `src/itinerary/*Repository.js` (`localStorage: adeon:trips`, `adeon:trip:<id>`).

4. **Frontend ↔ Backend API Proxy:**
   - `frontend/src/modules/itinerary/services/imageService.js` calls `GET http://localhost:3001/api/images/search?q=...` served by `backend/src/server.js`, with automatic fallback to curated Unsplash URLs if the backend is not running.
   - `backend/src/server.js` also exposes `GET /api/health` and `GET /api/weather?lat=...&lon=...`.
