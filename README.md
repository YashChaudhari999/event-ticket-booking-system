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

### 3. Frontend SPA (`frontend/src/`) — Ticketmaster UI/UX Benchmark
- **Benchmark Selection Rationale:** Researched top global live-event ticketing platforms by monthly active traffic (**Ticketmaster** ~95M–110M+ monthly visits, BookMyShow ~75M–80M, Eventbrite ~40M–45M, StubHub) and adopted **Ticketmaster's** proven live-event UI/UX design system and conversion patterns:
  - **High-Trust Palette & Typography:** Deep Arena Navy header/hero (`#021024` / `#091936`), Signature Cobalt primary CTAs (`#026CDF` / hover `#0255B3`, WCAG AA+ contrast), clean slate-white surfaces (`#F4F6F9` / `#FFFFFF`), and `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` (`tabular-nums`).
  - **Discovery Hero & Dual View Switcher:** Integrated segmented search bar (`Event title` | `Venue or city` | `Date & price` | `Search`), category pills, and instant **Grid Cards** vs **Ticketmaster Horizontal Event Rows** (`TicketRow` with stacked calendar date block `JUN / 15`).
  - **Checkout Hold Timer & Transparent Pricing:** `EventDetailModal` displays an active `08:00` ticket hold countdown timer alongside fee-free pricing breakdowns (`ticketPrice × quantity · No hidden fees`).
  - **Passbook & Organizer Studio:** `MyBookingsPage` features gliding `All`/`Confirmed`/`Cancelled` filter tabs (`layoutId`), animated numeric `Confirmed spend` totals (`AnimatedNumber`), two-step `popLayout` cancellation swaps, and a **Digital Admission Pass** modal (metallic security strip, deterministic 11×11 SVG matrix, width-preserving `Copy` → `Copied` feedback, RFC 5545 `.ics` calendar download). `AdminConsolePage` includes animated inventory KPIs, live catalog filtering, CRUD + seat restocking, active edit ring highlighting, and RFC-4180 CSV export.
- Built with **React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide icons, and Motion** (`React.lazy` + `Suspense` route splitting for `/my-bookings` and `/admin`, initial modal focus placement, focus-safe `overflow-clip` cards, `translateX` seat-availability bars, and deterministic `prefers-reduced-motion: reduce` support).

---

## REST API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Service discovery metadata & documentation links |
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

See [docs/test-report.md](docs/test-report.md) for the complete module-by-module coverage breakdown (38 active backend tests + 1 CI PostgreSQL contract test, 24 frontend component/workflow tests).

---

## Live Deployed Application (Render + Vercel)

- **Live Frontend SPA (Vercel):** **https://eventcraft-booking.vercel.app**
- **Live Backend API (Render + PostgreSQL):** **https://eventcraft-api-9whz.onrender.com**
  - Health check: `https://eventcraft-api-9whz.onrender.com/api/health`
  - Interactive API explorer: `https://eventcraft-api-9whz.onrender.com/api/docs`
  - OpenAPI 3.0.3 JSON spec: `https://eventcraft-api-9whz.onrender.com/api/openapi.json`

### Deployment Topology (`render.yaml` + `frontend/vercel.json`)
1. **Backend + Managed PostgreSQL on Render (`render.yaml`):**
   - Provisions `eventcraft-db` (PostgreSQL) and `eventcraft-api` (Node Web Service running `npm ci --include=dev && npm run build`, health check `/api/health`, `SEED_ON_START=true`, `CORS_ORIGIN` pinned to the Vercel production domain).
2. **Frontend SPA on Vercel (`frontend/vercel.json`):**
   - Root Directory set to `frontend`, Vite framework build (`VITE_API_BASE_URL=https://eventcraft-api-9whz.onrender.com`), with SPA client-side route rewrites (`/(.*) -> /index.html`).

> *Note: Free-tier Render web services spin down after inactivity; the very first API request after idle may take ~20–40s to wake up.*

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
