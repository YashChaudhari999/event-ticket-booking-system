# EventCraft — Event Ticket Booking System (Incubyte TDD Kata)

A full-stack Event Ticket Booking System built with **Test-Driven Development (Red → Green → Refactor)**, **SOLID architecture**, **Node.js + TypeScript + Express**, **PostgreSQL / disk-backed SQLite**, and **React + Tailwind CSS v4**.

---

## Architecture & Engineering Decisions

### 1. Layered SOLID Backend (`backend/src/`)
- **Controllers / Routes (`routes/`)**: Thin HTTP transport handlers performing Zod schema validation (`validation/schemas.ts`) and delegating business workflows to services.
- **Services (`services/`)**:
  - `AuthService`: Password hashing (`bcryptjs`), credential checks, and signed JWT issuance/verification. Public registration always assigns `role: 'user'` (prevents privilege escalation).
  - `EventService`: Unique `eventCode` guards on both creation and updates (allowing self-updates with the same code), chronological upcoming event queries, validated search range filters, and seat restocking.
  - `BookingService`: Executes ticket reservations and cancellations inside ACID transactions (`db.runInTransaction`). Snapshots `totalPrice = ticketPrice * tickets` at booking time so later price edits never mutate historical receipts.
- **Repositories & Dependency Inversion (`db/`)**:
  - Services depend on `IDatabaseAdapter`, `IUserRepository`, `IEventRepository`, and `IBookingRepository` interfaces (`db/interfaces.ts`), never on a specific SQL driver.
  - **PostgreSQL Adapter (`db/postgresAdapter.ts`)**: Used in production (Render), Docker Compose, and GitHub Actions CI via `pg` connection pooling and `BEGIN ... COMMIT` transactions.
  - **Disk-backed SQLite Adapter (`db/sqliteAdapter.ts`)**: Used for zero-config local development and integration tests via `better-sqlite3` with WAL journaling, foreign keys enabled, and a serialized async transaction mutex.
  - **In-memory databases are explicitly rejected** by `createDatabaseAdapter()` (`db/factory.ts`) to guarantee real disk/DB persistence.

### 2. Concurrency & Business Rule Guarantees
- **Atomic Seat Reservation:** `decrementSeatsIfAvailable` runs `UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?` inside a transaction, preventing overselling under concurrent requests.
- **Ticket Count Validation:** Rejects non-integers (e.g., `1.5`), zero, negative values, or counts exceeding `seatsAvailable` without mutating seats.
- **Past Event Guard:** Events whose `dateTime <= now` cannot be booked or cancelled.
- **Single-Use Owner-Only Cancellation:** `markCancelled` updates only `WHERE id = ? AND status = 'confirmed'` after verifying `booking.userId === req.auth.id`, returning seats once and rejecting duplicate or cross-user cancellations (`409` / `403`).
- **Express Route Ordering:** `GET /api/events/search` is mounted before `/:id` routes to prevent parameter collision.

- **Observability, Security & Contract (`middleware/`, `docs/openapi.ts`):**
  - `X-Correlation-Id` request tracing propagated across headers, structured logs, and error responses.
  - Sliding/fixed-window rate limiting on `/api/auth/*` returning `429 RATE_LIMIT_EXCEEDED` with `Retry-After`.
  - Self-documenting OpenAPI 3.0.3 JSON specification at `GET /api/openapi.json`.

### 3. Frontend SPA (`frontend/src/`)
- Built with **React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide icons, and Motion** (with `React.lazy` + `Suspense` route-level code splitting for `/my-bookings` and `/admin`).
- Designed around a warm archival box-office aesthetic (`#F7F4EE` paper, `#FDFBF7` ticket stock, `#C2410C` vermilion stamp accent) with `Instrument Serif`, `Instrument Sans`, and `JetBrains Mono` (`tabular-nums`).
- Honors `prefers-reduced-motion: reduce` globally via `<MotionConfig reducedMotion="user">` and CSS media rules.
- Implements registration/login, upcoming events grid with ticket-stub cards, multi-filter search (name, venue, category, date range, price range), ticket stepper with disabled states for sold-out or started events, "My Bookings" passbook with two-step cancellation confirmation + **Digital Admission Pass** modal (deterministic SVG pass matrix, clipboard copy feedback, RFC 5545 `.ics` calendar export), and "Admin Studio" CRUD + seat management + live catalog filter + **RFC-4180 CSV export**.

---

## REST API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Database & service health status |
| `GET` | `/api/openapi.json` | Public | OpenAPI 3.0.3 API specification |
| `GET` | `/api/docs` | Public | Self-contained interactive API explorer |
| `POST` | `/api/auth/register` | Public | Register standard user account & return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user & return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `GET` | `/api/events` | Authenticated | List upcoming events (`?includePast=true` optional) |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/:id` | Authenticated | Get single event details |
| `POST` | `/api/events` | Admin only | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin only | Update event details |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{ "tickets": N }` seats atomically |
| `POST` | `/api/events/:id/add-seats` | Admin only | Add `{ "seats": N }` to available capacity |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's booking history |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel confirmed booking before event starts |

---

## Local Setup & Running Instructions

### Prerequisites
- Node.js `>= 20` (tested on Node `v24.18.0` via `.nvmrc`) and npm
- Optional: Docker & Docker Compose (if running local PostgreSQL via container)

### Option A: Zero-Config Local Run (Disk-backed SQLite)

1. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Configure environment variables (optional — defaults to `./data/events.db`):**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. **Start the backend API (`http://localhost:4000`):**
   ```bash
   cd backend
   npm run dev
   ```
   On startup, the backend initializes tables idempotently and seeds demo accounts + sample events (`SEED_ON_START=true`):
   - **Attendee account:** `demo@eventcraft.local` / `Demo@12345`
   - **Admin account:** `admin@eventcraft.local` / `Admin@12345`

4. **Start the frontend SPA (`http://localhost:5173`):**
   ```bash
   cd frontend
   npm run dev
   ```
   *(If port `4000` is occupied on your machine, start backend with `PORT=4001` and frontend with `API_PROXY_TARGET=http://localhost:4001`.)*

### Option B: Docker Compose (PostgreSQL 16 + Backend + Frontend)

```bash
docker compose up --build
```

---

## Running Tests & Coverage Report

- **Full Backend + Frontend Test Suite:**
  ```bash
  npm test
  ```
- **With Coverage Reports:**
  ```bash
  npm run test:coverage
  ```
- **Linting & Typechecking:**
  ```bash
  npm run lint
  npm run typecheck
  ```

See [docs/test-report.md](docs/test-report.md) for the complete module-by-module coverage breakdown (34 active backend tests + 1 CI PostgreSQL contract test, 13 frontend component/workflow tests).

---

## Live Deployment Guide (Render + Vercel)

### 1. Backend + Managed PostgreSQL on Render (`render.yaml`)
1. Push this repository to GitHub.
2. In Render Dashboard, click **New → Blueprint** and select this repository (`render.yaml` provisions `eventcraft-db` PostgreSQL + `eventcraft-api` Node Web Service automatically).
3. Configure environment variables prompted in Render:
   - `ADMIN_PASSWORD`: strong password for the seeded admin user.
   - `CORS_ORIGIN`: your deployed Vercel frontend URL (e.g., `https://eventcraft-app.vercel.app`).
4. Verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok","database":"postgresql"}`.

### 2. Frontend SPA on Vercel (`frontend/vercel.json`)
1. In Vercel Dashboard, click **Add New → Project** and import the repository.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com`
4. Deploy (`vercel.json` handles SPA client-side route rewrites for `/my-bookings`, `/admin`, etc.).

*(Update the Live Demo URL here once deployed: `<!-- Add live Vercel URL here -->`)*

---

## Screenshots

### Sign In & Registration (`/`)
![Auth Page](docs/screenshots/auth.png)

### Upcoming Events Dashboard (`/`)
![Upcoming Events Dashboard](docs/screenshots/dashboard.png)

### My Bookings & Cancellation Passbook (`/my-bookings`)
![My Bookings Page](docs/screenshots/bookings.png)

### Digital Admission Pass & Calendar Export
![Digital Admission Pass Modal](docs/screenshots/pass-modal.png)

### Admin Studio (`/admin`)
![Admin Studio](docs/screenshots/admin.png)

### Responsive Mobile View (`375px`)
![Mobile Dashboard](docs/screenshots/mobile.png)

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini)**: Used as an AI pair-programming assistant across architecture planning, TDD test authoring, implementation, and DevOps setup.

### How I Used AI
1. **Requirements Analysis & Domain Modeling:** Used Antigravity to cross-check all PDF deliverables, API endpoints, and business rules into a structured context specification before writing code.
2. **TDD Workflow Acceleration:** Used AI to draft failing Red tests first (`tests/unit/*`, `tests/integration/*`, `frontend/tests/*`), verified the expected failures locally, implemented minimal Green code, and ran manual/assisted Refactors (for example, extracting `resolveEventUpdateValues` in `src/db/mappers.ts` to eliminate update duplication across SQLite and PostgreSQL adapters).
3. **Boilerplate & Configuration:** Generated Express routing/Zod validation boilerplate, Tailwind CSS v4 component markup, GitHub Actions CI (`postgres:16` service container), `render.yaml`, and `docker-compose.yml`.
4. **Debugging & Edge Cases:** Diagnosed TypeScript `ZodEffects` type inference issues (`parseWithSchema`), `@testing-library/dom` peer dependencies, semantic `role="tab"` accessibility fixes in `AuthPage`, and SQLite async transaction serialization (`txMutex`) to prevent `BEGIN IMMEDIATE` collisions under concurrent promises.

### Reflection on Impact
Using AI inside a strict **Red → Green → Refactor** loop increased iteration speed significantly while preserving test confidence. The most important human responsibility was **architectural decision-making and verification**—ensuring real database persistence (explicitly rejecting `:memory:` DBs), preventing privilege escalation in public signup, keeping `totalPrice` immutable at booking time, handling concurrency safely across both SQLite and PostgreSQL, and verifying every test, typecheck, lint rule, and production build directly.

All unedited AI conversation logs are archived under `prompts/`.
