# Setup and Operations

> **Related Docs:** See [01-DIRECTORY-AND-FILE-MAP.md](./01-DIRECTORY-AND-FILE-MAP.md) for project layout and [03-API-AND-INTERFACES.md](./03-API-AND-INTERFACES.md) for optional proxy endpoints.

---

## 1. Prerequisites

- **Node.js** (v18+ recommended for Vite 8 and React 19)
- **npm** (comes with Node.js; `package-lock.json` is committed)

---

## 2. Local Development Setup

Run all commands from the repository root (`d:\WanderWise\abeon\wanderwise2.0\abeon`):

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the Vite development server:**
   ```bash
   npm run dev
   ```
   Opens at `http://localhost:5173` (default Vite port).

3. **Run the linter (`oxlint`):**
   ```bash
   npm run lint
   ```
   Configured in `.oxlintrc.json` with `react` and `oxc` plugins (`react/rules-of-hooks`: error, `react/only-export-components`: warn).

4. **Build and preview production bundle:**
   ```bash
   npm run build
   npm run preview
   ```

### Optional: Running the Itinerary Image/Weather Proxy
If you want live Unsplash image search instead of curated fallbacks in `ImageService`:
```bash
cd iternar-folder
npm install
node server/index.js
```
Runs on `http://localhost:3001` by default (configured via `iternar-folder/.env`).

---

## 3. Environment Variables

### Unified App (Root `.env`)

| Variable | Required? | Example | What It Controls |
| :--- | :--- | :--- | :--- |
| `VITE_GOOGLE_CLIENT_ID` | Optional (has hardcoded fallback in `AuthPage.jsx` & `index.html`) | `838022142167-5ft4t6jjv5lthni2pod4rq52glgflgnp.apps.googleusercontent.com` | Google Identity Services OAuth Client ID used in `src/modules/auth/AuthPage.jsx`. |

### Optional Itinerary Server (`iternar-folder/.env.example`)

| Variable | Required? | Example | What It Controls |
| :--- | :--- | :--- | :--- |
| `PORT` | Optional | `3001` | Port for `iternar-folder/server/index.js`. |
| `UNSPLASH_ACCESS_KEY` | Optional | `replace_with_unsplash_access_key` | Enables live Unsplash photo search on `/api/images/search`. |
| `OPENWEATHER_API_KEY` | Optional | `replace_with_openweather_api_key` | Enables live weather lookup on `/api/weather`. |
| `GEMINI_API_KEY` | Optional / Unused in `server/index.js` | `replace_with_gemini_api_key` | Listed in `.env.example` (not referenced in `iternar-folder/server/index.js`). |
| `FOURSQUARE_API_KEY` | Optional / Unused in `server/index.js` | `replace_with_foursquare_api_key` | Listed in `.env.example` (not referenced in `iternar-folder/server/index.js`). |

---

## 4. Demo Credentials (Local Auth)

`src/context/AuthContext.jsx` seeds two guaranteed accounts into `localStorage` (`wanderwise_accounts`):

| Role | Email | Password | Name | Landing Route |
| :--- | :--- | :--- | :--- | :--- |
| `traveler` | `demo1@gmail.com` | `1234` | Aarav Mehta | `/` |
| `guide` | `demo2@gmail.com` | `1234` | Agam Sharma | `/guide` |

---

## 5. Build, Deployment & CI/CD

- **Bundler:** Vite (`vite.config.js` uses `@vitejs/plugin-react`). Output is written to `dist/`.
- **Docker / CI/CD:** None present in the repository (`Dockerfile`, `.github/workflows/`, etc. do not exist).
- **Automated Tests:** No test runner script is configured in root `package.json`. (`iternar-folder/tests/unit` exists only in the legacy sub-project folder.)
