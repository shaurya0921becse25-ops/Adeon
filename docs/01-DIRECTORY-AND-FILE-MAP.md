# Directory and File Map

> **Scope:** This map covers the active unified ABEON application in the repository root (`src/`, `public/`, root configs) and documents the legacy/standalone sub-project folders at the root. See [02-ARCHITECTURE-AND-DATA-FLOW.md](./02-ARCHITECTURE-AND-DATA-FLOW.md) for how these modules interact at runtime.

---

## 1. Annotated Directory Tree

```text
abeon/ (repo root: D:\WanderWise\abeon\wanderwise2.0\abeon)
├── .env                          # Environment variables (VITE_GOOGLE_CLIENT_ID)
├── .gitignore                    # Git ignore rules
├── .oxlintrc.json                # Oxlint configuration (react, oxc plugins)
├── index.html                    # HTML entry point (Google Fonts, Fontshare, Google Identity Services script)
├── package.json                  # Unified ABEON dependencies & Vite/oxlint scripts
├── vite.config.js                # Vite config with @vitejs/plugin-react
├── README.md                     # Earlier WanderWise 2.0 documentation (partially superseded by unified ABEON app)
│
├── public/                       # Static assets served at /
│   ├── bridge.html               # Cross-origin localStorage bridge page (for port 5173 <-> 5174)
│   ├── favicon.svg / icons.svg   # Brand icons
│   ├── *.jpg / *.mp4             # Profile, service, and auth background video assets
│   ├── data/                     # Static JSON copies (chats.json, guide.json, services.json)
│   ├── images/                   # City & hero editorial photography
│   └── media/                    # Hero ping-pong video & footer landscape image
│
├── src/                          # Active unified React application source
│   ├── main.jsx                  # React 19 createRoot mount
│   ├── App.jsx                   # Provider tree, route guards, AppShell, and all React Router routes
│   ├── App.css / index.css       # Global app shell & base imports
│   ├── config.js                 # APP_CONFIG constants (appName: 'ABEON', tagline, demoLabel)
│   ├── assets/                   # Bundled static assets (hero.png, react.svg, vite.svg)
│   │
│   ├── context/                  # Top-level React Context providers
│   │   ├── AuthContext.jsx       # Email/password + Google OAuth auth, demo accounts, role state
│   │   ├── ThemeContext.jsx      # Enforces light theme (data-theme="light")
│   │   ├── ToastContext.jsx      # Global toast queue & auto-dismiss
│   │   └── TripContext.jsx       # Active trip context (city, date, partySize, budget) synced with Redux tripSlice
│   │
│   ├── store/                    # Redux Toolkit store & slices
│   │   ├── index.js              # configureStore combining community, chat, trip, services
│   │   ├── communitySlice.js     # Field notes posts, filters, helpful votes, savedPlaces
│   │   ├── chatSlice.js          # Trip Match 4-step quiz state & results (sessionStorage)
│   │   ├── tripSlice.js          # pendingPlan handoff from Home/Trip Match to Itinerary
│   │   └── servicesSlice.js      # Services catalog, bookings, reviews, threads, saved/compare IDs
│   │
│   ├── data/                     # Shared static datasets & seed catalogs
│   │   ├── destinations.js       # Pilot city metadata & timetable stops
│   │   ├── destinationMatchProfiles.js # 7-dimension scoring profiles for Trip Match
│   │   ├── posts.js              # Initial community field notes
│   │   ├── servicesSeed.js       # Seed guides, services, reviews, threads, bookings
│   │   ├── tripMatchQuestions.js # Quiz question definitions
│   │   └── *.json                # Destination, food, shopping, map style, and place JSON seeds
│   │
│   ├── itinerary/                # Core itinerary repository layer (localStorage 'adeon:*')
│   │   ├── index.js              # Barrel export for repositories, calculations, SeedLoader, types
│   │   ├── storage.js            # Low-level localStorage/memoryStorage read/write for adeon:trips & adeon:trip:<id>
│   │   ├── types.js              # JSDoc typedefs & category constants
│   │   ├── ids.js                # UUID/nanoid helpers
│   │   ├── calculations.js       # Budget, expense, and day summary math
│   │   ├── SeedLoader.js         # Loads initial Japan/city seeds if storage is empty
│   │   └── *Repository.js        # Trip, Place, Visit, Expense, Transport, Packing, Todo, ShopGuide repos
│   │
│   ├── utils/                    # Shared utility functions
│   │   ├── formatters.js         # Currency (INR), date, and freshness formatters
│   │   └── matchScore.js         # 7-factor deterministic Trip Match scoring engine
│   │
│   ├── styles/                   # Design tokens & base CSS
│   │   ├── tokens.css            # Color palette, typography scale, shadows, radii
│   │   └── base.css              # Reset, focus rings, utility classes
│   │
│   ├── components/               # Shared & page-specific UI components
│   │   ├── common/               # Primitives (Button, Card, TicketCard, Modal, Badge, Toast, RouteLine, TravelerGatePreloader, etc.)
│   │   ├── layout/               # Global Navbar.jsx & Footer.jsx
│   │   ├── home/                 # AbeonHero, Hero, CircleGallery, FeasibilityBoard, DestinationsScroll, DuskFinale, etc.
│   │   ├── chatbot/              # CompareModal.jsx for Trip Match
│   │   ├── community/            # PostCard, CreatePostModal, GuideServiceModal (Redux-backed variants)
│   │   └── services/             # BookingFlowModal, ServiceDetailModal, StickyTripContextBar, etc.
│   │
│   ├── pages/                    # Top-level route page components
│   │   ├── Home.jsx              # Traveler landing page (/)
│   │   ├── ServicesPage.jsx      # Wrapper mounting UserGuide SearchPage (/services)
│   │   ├── Community.jsx         # Wrapper mounting modules/community/pages/Community (/community)
│   │   ├── ItineraryPage.jsx     # Controller for MainPage & TripApp (/itinerary, /itinerary/:tripId)
│   │   ├── Chatbot.jsx           # Trip Match interactive wizard & results (/trip-match)
│   │   ├── TravelerServicesDashboard.jsx / GuideServicesDashboard.jsx # Services dashboards
│   │   ├── DashboardStub.jsx / LoginStub.jsx # Legacy/stub pages
│   │   └── NotFound.jsx          # 404 page
│   │
│   └── modules/                  # Integrated feature modules
│       ├── auth/                 # AuthPage.jsx & AuthPage.css (/signin, /signup)
│       ├── profile/              # Profile.jsx + panels (Trips, Comments, Services, Messages) + CSS Modules (/profile)
│       ├── guide/                # Abeon Himachal Host Hub (/guide/*) with own AppContext & sharedDataBridge
│       ├── user-guide/           # Traveler-side marketplace & booking flow (/services, /service/:id, /provider/:id, /trips, /chat)
│       ├── community/            # Fee-2 community forum module (CommunityContext, useCommunityPosts, components)
│       ├── itinerary/            # Full itinerary UI (MainPage, TripApp, TripWorkspace tabs incl. MapLibre PlanTab)
│       └── data/                 # Duplicated JSON data assets scoped under modules/
│
└── [Standalone / Source Sub-Projects in Repo Root]
    ├── abeon/                    # Original dual-app workspace (guide/ + user guide/ + start-both.js)
    ├── fee-2/                    # Original standalone community app
    ├── home/                     # Original standalone landing page app
    ├── iternar-folder/           # Original standalone itinerary app + Express image server (server/index.js)
    └── sign-in-up-profile/       # Original auth & profile app + Express Google OAuth server (server/auth-server.js)
```

---

## 2. File-by-File Breakdown (Key Modules)

### Entry & Routing
| File Path | Primary Responsibility | Key Exports | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/main.jsx` | Mounts React app to `#root` | — | `react-dom/client`, `src/App.jsx`, `src/index.css` |
| `src/App.jsx` | Wraps app in Redux + Context providers; defines `RequireAuth`, `PublicOnlyRoute`, `RootRedirect`, `AppShell`, and all routes | `default App` | `react-router-dom`, `src/store`, `src/context/*`, all `src/pages/*` & `src/modules/*` |
| `src/config.js` | Global app branding constants | `APP_CONFIG` | None |

### Contexts & State (`src/context/`, `src/store/`)
| File Path | Primary Responsibility | Key Exports | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/context/AuthContext.jsx` | Manages `accounts` (`localStorage: wanderwise_accounts`), `user`, `userRole`, `signIn`, `signUp`, `signInWithGoogle`, `logout`, `setRole` | `AuthProvider`, `useAuth` | `react` |
| `src/context/ThemeContext.jsx` | Locks `data-theme="light"` on `<html>` | `ThemeProvider`, `useTheme` | `react` |
| `src/context/ToastContext.jsx` | Global toast notification queue | `ToastProvider`, `useToast` | `src/components/common/Toast.jsx` |
| `src/context/TripContext.jsx` | Persists active trip context (`abeon_trip_context_v1`), syncs with `tripSlice.pendingPlan` | `TripProvider`, `useTripContext` | `react-redux`, `src/store/tripSlice.js` |
| `src/store/index.js` | Configures Redux Toolkit store | `store` | `communitySlice`, `chatSlice`, `tripSlice`, `servicesSlice` |
| `src/store/communitySlice.js` | Manages field note posts, filters, helpful votes, saved places (`localStorage`) | `addPost`, `toggleHelpful`, `savePlace`, selectors | `src/data/posts.js` |
| `src/store/chatSlice.js` | Manages Trip Match step, preferences, results, compare IDs (`sessionStorage`) | `setStep`, `updatePreferences`, `restartChat`, selectors | `src/utils/matchScore.js` |
| `src/store/tripSlice.js` | Holds `pendingPlan` constraints for itinerary handoff | `setPendingPlan`, `clearPendingPlan`, `selectPendingPlan` | `@reduxjs/toolkit` |
| `src/store/servicesSlice.js` | Manages guides, services, reviews, threads, bookings, saved/compare IDs (`localStorage`) | Booking/review/thread/saved actions & selectors | `src/data/servicesSeed.js` |

### Core Business Logic & Repositories
| File Path | Primary Responsibility | Key Exports | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/utils/matchScore.js` | Deterministic 7-dimension destination matching algorithm | `calculateMatchScores` | `src/data/destinations.js`, `src/data/destinationMatchProfiles.js` |
| `src/itinerary/storage.js` | `localStorage` / in-memory fallback persistence for `adeon:trips` & `adeon:trip:<id>` | `readTripIndex`, `writeTripIndex`, `readTripStore`, `writeTripStore`, `deleteTripStore` | `src/itinerary/types.js` |
| `src/itinerary/SeedLoader.js` | Seeds initial trip data on first run | `SeedLoader` | `src/data/*.json`, `TripRepository` |
| `src/modules/itinerary/hooks/useTripStore.js` | React hook binding UI components to `src/itinerary/*Repository.js` | `useTripStore` | `src/itinerary/index.js` |
| `src/modules/itinerary/services/imageService.js` | Fetches place images from `localhost:3001/api/images/search` with deterministic Unsplash fallbacks | `ImageService` | Browser `fetch` |
| `src/modules/guide/data/sharedDataBridge.js` & `src/modules/user-guide/data/sharedDataBridge.js` | Cross-portal sync via `localStorage`, `BroadcastChannel('abeon_travel_bridge')`, and `bridge.html` iframe | `STORAGE_KEYS`, `loadGuideProfile`, `loadGuideServices`, `broadcastDataChange`, `subscribeToDataChanges` | `guide.json`, `services.json`, `chats.json` |

### Pages & Feature Modules
| File Path | Primary Responsibility | Key Exports | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/pages/Home.jsx` | Landing page assembling `Hero`, `PopularDestinations` + `CircleGallery`, `BottomMiddle`, `HomeFooter` | `default Home` | `src/components/home/*` |
| `src/pages/Chatbot.jsx` | 4-step Trip Match quiz UI, region/budget filters, and `CompareModal` | `default Chatbot` | `chatSlice`, `tripSlice`, `matchScore.js` |
| `src/pages/ItineraryPage.jsx` | Switches between `MainPage` (trip list) and `TripApp` (workspace) via URL params | `default ItineraryPage` | `modules/itinerary/components/*`, `SeedLoader` |
| `src/modules/itinerary/components/TripWorkspace/PlanTab.jsx` | Day-by-day itinerary planner + `maplibre-gl` interactive map | `default PlanTab` | `maplibre-gl`, `PlanIcon`, `SatelliteToggle` |
| `src/modules/auth/AuthPage.jsx` | Split-screen video auth UI with email/password & Google Identity Services OAuth | `default AuthPage` | `AuthContext`, `VITE_GOOGLE_CLIENT_ID` |
| `src/modules/profile/Profile.jsx` | Traveler profile with tabs for Trips, Comments, Services/Bookings, and Messages | `default Profile` | `TripRepository`, `AuthContext`, `modules/user-guide/data/*` |
| `src/modules/guide/App.jsx` | Nested `/guide/*` router for Host Hub (Home, MyServices, AddService, Calendar, Bookings, Messages, Reviews, Earnings, Profile, Verification) | `default GuideApp` | `modules/guide/data/AppContext.jsx`, `AppLayout` |
| `src/modules/user-guide/UserGuideWrapper.jsx` | Wraps traveler marketplace pages with `ToastProvider`, `AuthProvider`, `BookingProvider`, `ChatProvider` | `default UserGuideWrapper` | `modules/user-guide/context/*` |
| `src/modules/community/pages/Community.jsx` | Field Notes community feed, category/city filters, sorting, and post creation | `default Community` | `CommunityContext`, `useCommunityPosts` |
