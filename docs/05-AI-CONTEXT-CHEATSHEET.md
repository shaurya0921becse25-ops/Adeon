# AI Context Cheatsheet

> **Purpose:** Dense, high-signal reference for AI assistants modifying this repository. Cross-reference [01-DIRECTORY-AND-FILE-MAP.md](./01-DIRECTORY-AND-FILE-MAP.md) and [02-ARCHITECTURE-AND-DATA-FLOW.md](./02-ARCHITECTURE-AND-DATA-FLOW.md) when deeper context is needed.

---

## 1. Strict Rules & Coding Standards

1. **No CSS Frameworks:** Use Vanilla CSS + custom properties (`src/styles/tokens.css`, `src/styles/base.css`) or CSS Modules (`src/modules/profile/*.module.css`). Never introduce Tailwind or MUI.
2. **Light Theme Locked:** `ThemeContext.jsx` forces `data-theme="light"` on `<html>`. Do not rely on dark-mode CSS variables.
3. **Linter Rules (`.oxlintrc.json`):** `oxlint` enforces `react/rules-of-hooks` (error) and `react/only-export-components` (warn). Run `npm run lint` after edits.
4. **Role-Gated Routing:** Every new page must be wrapped in `RequireAuth` (with `allowedRole="traveler"` or `"guide"`) or `PublicOnlyRoute` in `src/App.jsx`.
5. **No Backend Required:** Never assume a live database or auth server. Persist client state in `localStorage`/`sessionStorage` with `try/catch` fallbacks.

---

## 2. Common Gotchas & Tightly Coupled Files

- **Active Code vs. Legacy Sub-Projects:**
  - Always edit `src/` and root `package.json`.
  - Ignore root folders `abeon/`, `fee-2/`, `home/`, `iternar-folder/`, `sign-in-up-profile/` unless specifically working on the optional `iternar-folder/server/index.js` proxy.
- **Duplicate-Looking Modules (Know Which Is Active!):**
  - **Community:** `/community` renders `src/modules/community/pages/Community.jsx` (uses `CommunityContext`), **not** `src/components/community/*` (which uses Redux `communitySlice`). Keep that distinction in mind before editing community features.
  - **Itinerary Repositories:** `src/itinerary/*` and `src/modules/itinerary/itinerary/*` (and nested `itinerary/itinerary/`) exist. `src/pages/ItineraryPage.jsx` imports `SeedLoader` from `src/itinerary/index.js`, while `src/modules/itinerary/hooks/useTripStore.js` imports from `../../itinerary/index.js` (i.e. `src/modules/itinerary/itinerary/index.js`)! Both share the `adeon:trips` / `adeon:trip:<id>` `localStorage` keys—if you change the `TripStore` schema, update **both** or consolidate imports.
  - **Shared Data Bridge:** `src/modules/guide/data/sharedDataBridge.js` and `src/modules/user-guide/data/sharedDataBridge.js` are mirrored copies. If you change `STORAGE_KEYS` or sync events (`abeon_travel_bridge`), update **both** files.
  - **Auth Hydration:** `AuthContext.jsx` initializes `user` to `null` on every page reload (it writes `wanderwise_user` to `localStorage` but does not read it back on mount).
  - **Google Client ID:** Defined in `.env` (`VITE_GOOGLE_CLIENT_ID`), `index.html` (`<meta name="google-signin-client_id">`), and as a fallback constant in `src/modules/auth/AuthPage.jsx`. Update all three if rotating the OAuth client ID.
  - **README Drift:** Root `README.md` describes an older WanderWise 2.0 layout (`/dashboard` stub, etc.) that has since been integrated into `/itinerary`, `/services`, `/guide/*`, and `/profile`. Trust `src/App.jsx`, not `README.md`.

---

## 3. Entry Points for Common Tasks

| Task | Files to Edit |
| :--- | :--- |
| **Add a new Traveler route/page** | Create page in `src/pages/`, add `<Route>` inside `RequireAuth allowedRole="traveler"` in `src/App.jsx`, and add link to `NAV_ITEMS` in `src/components/layout/Navbar.jsx`. |
| **Add a new Guide Host Hub page** | Create page in `src/modules/guide/pages/`, add `<Route>` in `src/modules/guide/App.jsx`, and add nav item in `src/modules/guide/layout/sidebar.jsx`. |
| **Modify Trip Match scoring or questions** | Edit `src/data/destinationMatchProfiles.js`, `src/data/tripMatchQuestions.js`, `src/utils/matchScore.js`, and `src/pages/Chatbot.jsx`. |
| **Add/modify Itinerary workspace tab** | Edit `src/modules/itinerary/components/TripApp.jsx` and add tab component under `src/modules/itinerary/components/TripWorkspace/`. |
| **Change Redux global state** | Edit slices in `src/store/` (`communitySlice.js`, `chatSlice.js`, `tripSlice.js`, `servicesSlice.js`) and register in `src/store/index.js`. |
| **Update demo accounts or auth logic** | Edit `DEFAULT_ACCOUNTS` and methods in `src/context/AuthContext.jsx` and UI in `src/modules/auth/AuthPage.jsx`. |
