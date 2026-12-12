# Migration Report — ABEON Architecture Consolidation

## 1. Original React Applications Discovered

Before consolidation, the repository contained **7 separate `package.json` manifests** (6 independent React/Vite apps + 1 workspace wrapper) alongside the partially merged root app:

| Original Sub-Project | Purpose | Final Destination |
| :--- | :--- | :--- |
| Root `src/` + `public/` | Unified ABEON React shell | `frontend/src/` & `frontend/public/` |
| `abeon/guide/` | Local Guide Host Hub (`/guide/*`) | `frontend/src/modules/guide/` (already integrated; obsolete standalone folder removed) |
| `abeon/user guide/` | Traveler Services, Bookings & Chat | `frontend/src/modules/user-guide/` (already integrated; raw `html/*.txt` preserved in `docs/legacy-prototypes/`) |
| `fee-2/` | Community Field Notes Forum (`/community`) | `frontend/src/modules/community/` (already integrated; obsolete standalone folder removed) |
| `home/` | Editorial Landing Page (`/`) | `frontend/src/pages/Home.jsx` & `frontend/src/components/home/` (raw `html/*` & MP4s preserved in `docs/legacy-prototypes/`) |
| `iternar-folder/` | Itinerary Workspace, MapLibre, Tests & Express Proxy | `frontend/src/modules/itinerary/`, `frontend/src/itinerary/`, `frontend/tests/`, `backend/src/server.js`, `docs/itinerary/` |
| `sign-in-up-profile/` | Email/Google OAuth & Traveler Profile | `frontend/src/modules/auth/`, `frontend/src/modules/profile/` (raw `html/*` & MP4 preserved in `docs/legacy-prototypes/`) |

---

## 2. Files Moved & Consolidated

- **Unified Frontend:** `src/`, `public/`, `index.html`, `vite.config.js`, `.oxlintrc.json`, `.env` → `frontend/`
- **Tests:** `iternar-folder/tests/` → `frontend/tests/` (import paths updated to `../../src/itinerary/index.js`, `../../src/data/seeds/japan.json`, `../../src/modules/itinerary/data/destinations.js`, and `../../src/modules/itinerary/services/itineraryGenerator.js`)
- **Backend Proxy:** `iternar-folder/server/index.js` → `backend/src/server.js` (with `backend/package.json`)
- **Documentation & Prototypes:**
  - `iternar-folder/docs/*.md` → `docs/itinerary/`
  - Sub-project `README.md` files → `docs/legacy-readmes/`
  - `home/html/*`, `sign-in-up-profile/html/*`, `abeon/user guide/html/*` → `docs/legacy-prototypes/`

> **Note:** `sign-in-up-profile/server/auth-server.js` was audited and found to be an empty `0`-byte file; no backend auth logic existed there. All authentication runs client-side in `frontend/src/context/AuthContext.jsx` and `frontend/src/modules/auth/AuthPage.jsx`.

---

## 3. Obsolete Scaffolding Removed

After verifying `frontend` Vite build and `backend` `/api/health`, the following redundant sub-project directories and duplicate `node_modules` folders were removed:
- `abeon/` (contained `guide/`, `user guide/`, `start-both.js`, nested `node_modules`)
- `fee-2/` (contained duplicate community app + `node_modules`)
- `home/` (contained duplicate home app + `node_modules`)
- `iternar-folder/` (contained duplicate itinerary app + `node_modules`, after migrating `server/`, `tests/`, and `docs/`)
- `sign-in-up-profile/` (contained duplicate auth/profile app + `node_modules`)
- Old root `src/`, `public/`, `dist/`, `node_modules/`, `index.html`, `vite.config.js`, `.oxlintrc.json`, `package-lock.json`, `.env`

---

## 4. Dependency Consolidation

- **`frontend/package.json`**: Merged root dependencies (`@reduxjs/toolkit`, `cobe`, `gsap`, `lucide-react`, `maplibre-gl`, `nanoid`, `react`, `react-dom`, `react-redux`, `react-router-dom`, `recharts`, `simplex-noise`) with Vitest testing devDependencies (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`).
- **`backend/package.json`**: Consolidated `express` (`^5.3.0`) and `dotenv` (`^18.0.8`).

---

## 5. Validation & Known Issues

- **Frontend Build (`npm run build --prefix frontend`):** Passed (`2460 modules transformed`, built to `frontend/dist/`).
- **Backend Health (`node backend/src/server.js` → `GET /api/health`):** Passed (`status: ok`, `service: WanderWise API Proxy`).
- **Frontend Tests (`npm test --prefix frontend`):** 20/22 tests passed. 2 assertions in `frontend/tests/integration/tripWorkflow.test.js` failed due to a pre-existing mismatch between the legacy test expectations (`7` / `1` packing items) and the unified `frontend/src/data/seeds/japan.json` (`25` items) + `createTrip` default packing seed (`18` items).
- **Frontend Lint (`npm run lint --prefix frontend`):** Blocked in this Windows environment by an Application Control policy blocking the native binary `frontend/node_modules/@oxlint/binding-win32-x64-msvc/oxlint.win32-x64-msvc.node`.
