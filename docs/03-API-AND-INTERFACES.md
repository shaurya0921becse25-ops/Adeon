# API and Interfaces

> **Related Docs:** See [02-ARCHITECTURE-AND-DATA-FLOW.md](./02-ARCHITECTURE-AND-DATA-FLOW.md) for client-side state & `localStorage` schemas, and [04-SETUP-AND-OPERATIONS.md](./04-SETUP-AND-OPERATIONS.md) for running the optional local proxy server.

---

## 1. Application Routes (Client-Side Router)

Defined in `src/App.jsx` using `react-router-dom` (`BrowserRouter`):

### Public-Only Routes (`PublicOnlyRoute`)
| Route | Component | Notes |
| :--- | :--- | :--- |
| `/signin` | `AuthPage` (`initialMode="signin"`) | Redirects to `/` (traveler) or `/guide` (guide) if already authenticated |
| `/signup` | `AuthPage` (`initialMode="signup"`) | Same as above |
| `/login` | `Navigate` → `/signin` | Alias |

### Traveler Routes (`RequireAuth allowedRole="traveler"`)
| Route | Component | Notes |
| :--- | :--- | :--- |
| `/` | `RootRedirect` → `Home` | Redirects to `/signin` if unauthenticated, `/guide` if `userRole === 'guide'` |
| `/services` | `ServicesPage` | Mounts `UserGuideWrapper` + `SearchPage` |
| `/community` | `Community` | Mounts `src/modules/community/pages/Community.jsx` |
| `/itinerary` | `ItineraryPage` | Trip list (`MainPage`) or workspace (`TripApp`) via `?view=trip&tripId=...` |
| `/itinerary/:tripId` | `ItineraryPage` | Opens `TripApp` directly for `:tripId` |
| `/trip-match` | `Chatbot` | 4-step explainable destination matcher (`/chatbot` redirects here) |
| `/profile` | `Profile` | Traveler profile (`?tab=trips|services|comments|messages`) |
| `/trip` | `UserGuideWrapper` + `TripPage` | Abeon user-guide trip view |
| `/service/:id`, `/service-details` | `UserGuideWrapper` + `ServiceDetailsPage` | Service detail view |
| `/provider/:id` | `UserGuideWrapper` + `ProviderProfile` | Local guide public profile |
| `/trips` | `UserGuideWrapper` + `Trips` | User-guide bookings/trips list |
| `/chat` | `UserGuideWrapper` + `Chat` | `RequireAuth` (any role); traveler ↔ guide messaging |

### Guide Portal Routes (`RequireAuth allowedRole="guide"`)
Mounted via `/guide/*` → `src/modules/guide/App.jsx` (`GuideApp`):
- `/guide` (index), `/guide/home`, `/guide/dashboard` → `Home`
- `/guide/services` → `MyServices`
- `/guide/services/new` → `AddService`
- `/guide/calendar` → `Calendar`
- `/guide/bookings`, `/guide/bookings/:id` → `Bookings`, `BookingDetails`
- `/guide/messages` → `Messages`
- `/guide/reviews` → `Reviews`
- `/guide/earnings` → `Earnings`
- `/guide/profile` → `Profile`
- `/guide/verification` → `Verification`

### Aliases & Fallback
- `/dashboard` → `DashboardRedirect` (`/guide` for guides, `/itinerary` for travelers)
- `/chatbot` → `/trip-match`
- `*` → `NotFound`

---

## 2. Optional Local Backend Proxy (`iternar-folder/server/index.js`)

The unified frontend runs standalone in the browser, but `src/modules/itinerary/services/imageService.js` attempts to call `http://localhost:3001/api/images/search` (2.5s timeout) before falling back to curated Unsplash URLs. That proxy lives in `iternar-folder/server/index.js` (default `PORT=3001`).

> **Note:** `sign-in-up-profile/server/auth-server.js` exists in the repo as an empty file (`0` bytes). All authentication in the active app runs client-side in `src/context/AuthContext.jsx` and `src/modules/auth/AuthPage.jsx`.

| Method & Path | Query Params | Auth | Response Shape | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | — | None | `{ status: 'ok', service, timestamp, hasUnsplashKey, hasWeatherKey }` | Health check |
| `GET /api/images/search` | `q` (required) | None | `{ source: 'cache' \| 'unsplash' \| 'fallback', results: [{ id, url, thumb, description, photographer, link }] }` | Returns `400` if `q` is empty; caches in-memory; falls back if `UNSPLASH_ACCESS_KEY` is missing |
| `GET /api/weather` | `lat`, `lon` | None | `{ source: 'live' \| 'mock' \| 'fallback', temp, description, icon }` | Proxies OpenWeatherMap metric weather; returns mock `'20°C'` if `OPENWEATHER_API_KEY` is unset |

---

## 3. External Services & Browser APIs

| Integration | Where Used | Purpose |
| :--- | :--- | :--- |
| **Google Identity Services (GIS)** | `index.html`, `src/modules/auth/AuthPage.jsx` | Loads `https://accounts.google.com/gsi/client`, decodes ID token JWT client-side via `parseJwt()`, and calls `AuthContext.signInWithGoogle()`. |
| **OpenFreeMap & CARTO Tiles** | `src/modules/itinerary/components/TripWorkspace/PlanTab.jsx` | MapLibre GL vector styles (`https://tiles.openfreemap.org/styles/{positron,bright,liberty,dark,fiord}`) and CARTO raster fallback (`basemaps.cartocdn.com`). |
| **Google Fonts & Fontshare** | `index.html` | Loads `DM Mono`, `Instrument Serif`, `Manrope`, `Bricolage Grotesque`, `Bebas Neue`, `Instrument Sans`, `Inter`, `Inter Tight`, `JetBrains Mono`, and `Cabinet Grotesk`. |
| **Unsplash CDN** | `src/pages/Home.jsx`, `src/modules/itinerary/services/imageService.js`, `src/context/AuthContext.jsx` | Editorial destination/avatar photography URLs. |
| **BroadcastChannel & `postMessage`** | `src/modules/guide/data/sharedDataBridge.js`, `src/modules/user-guide/data/sharedDataBridge.js`, `public/bridge.html` | Real-time cross-tab sync on channel `abeon_travel_bridge` and optional `5173 <-> 5174` iframe sync. |
