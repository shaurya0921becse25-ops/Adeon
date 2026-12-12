# ABEON — Feasibility-First Travel Planning & Local Guide Platform

ABEON (formerly WanderWise) is a unified **React 19 + Vite** frontend and **Node.js + Express** backend application that combines feasibility-first trip matching, day-by-day itinerary planning with interactive MapLibre GL maps, community field notes, and a two-sided local guide marketplace.

---

## Project Structure

- **`frontend/`** — Unified React 19 + Vite 8 application (Home, Auth, Profile, Community, Trip Match, Itinerary + Maps, Traveler Services, and Guide Host Hub).
- **`backend/`** — Node.js + Express 5 API proxy (`/api/health`, `/api/images/search`, `/api/weather`).
- **`docs/`** — Architecture, setup, API, data-flow, and migration documentation.

See [docs/architecture/PROJECT-STRUCTURE.md](./docs/architecture/PROJECT-STRUCTURE.md) and [docs/00-PROJECT-OVERVIEW.md](./docs/00-PROJECT-OVERVIEW.md) for full details.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install --prefix frontend
npm install --prefix backend
```

### 2. Environment Setup
Copy `.env.example` to `frontend/.env` (for `VITE_GOOGLE_CLIENT_ID`) and `backend/.env` (optional `UNSPLASH_ACCESS_KEY`, `OPENWEATHER_API_KEY`, `PORT=3001`).

### 3. Run Development Servers
```bash
# Start the unified React frontend (http://localhost:5173)
npm run dev:frontend

# Optional: Start the Node.js API proxy (http://localhost:3001)
npm run dev:backend
```

### 4. Build & Test
```bash
npm run build --prefix frontend
npm test --prefix frontend
```

### Demo Accounts
- **Traveler:** `demo1@gmail.com` / `1234`
- **Local Guide:** `demo2@gmail.com` / `1234`
