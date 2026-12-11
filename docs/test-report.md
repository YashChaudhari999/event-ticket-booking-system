# Test Execution & Coverage Report

Generated from verified post-edit test runs in `backend/` and `frontend/`.

## Summary

| Suite | Status | Files | Tests Passed | Skipped | Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Backend (`vitest run --coverage`)** | Passed | 9 passed (1 skipped) | 29 | 1 | `postgres-adapter.test.ts` runs in CI when `TEST_POSTGRES_URL` is configured |
| **Frontend (`vitest run --coverage`)** | Passed | 5 passed | 7 | 0 | Runs in `jsdom` with React Testing Library & deterministic reduced-motion setup |
| **Backend Typecheck (`tsc --noEmit`)** | Passed | — | — | — | 0 errors |
| **Backend Lint (`eslint src tests`)** | Passed | — | — | — | 0 errors, 0 warnings |
| **Frontend Typecheck (`tsc -b --noEmit`)** | Passed | — | — | — | 0 errors |
| **Production Builds** | Passed | — | — | — | `backend/dist` (`tsc`) and `frontend/dist` (`vite build`) clean |

---

## Backend Coverage (`v8`)

Command: `npm --prefix backend run test:coverage`

```text
 ✓ tests/unit/booking-service.test.ts (4 tests)
 ✓ tests/unit/event-service.test.ts (4 tests)
 ✓ tests/unit/database-factory.test.ts (3 tests)
 ✓ tests/unit/auth-service.test.ts (3 tests)
 ✓ tests/unit/seed-and-errors.test.ts (3 tests)
 ✓ tests/integration/sqlite-adapter.test.ts (3 tests)
 ✓ tests/integration/auth-routes.test.ts (4 tests)
 ✓ tests/integration/event-routes.test.ts (3 tests)
 ✓ tests/integration/booking-routes.test.ts (2 tests)
 ↓ tests/integration/postgres-adapter.test.ts (1 test | 1 skipped locally without TEST_POSTGRES_URL)
```

| File / Module | Statements % | Branches % | Functions % | Lines % |
| :--- | :---: | :---: | :---: | :---: |
| `src/app.ts` | 100.00 | 38.46 | 100.00 | 100.00 |
| `src/errors/AppError.ts` | 100.00 | 100.00 | 100.00 | 100.00 |
| `src/routes/authRoutes.ts` | 100.00 | 75.00 | 100.00 | 100.00 |
| `src/routes/bookingRoutes.ts` | 100.00 | 66.66 | 100.00 | 100.00 |
| `src/routes/eventRoutes.ts` | 100.00 | 91.66 | 100.00 | 100.00 |
| `src/services/bookingService.ts` | 91.25 | 82.75 | 80.00 | 91.25 |
| `src/services/authService.ts` | 89.06 | 80.00 | 100.00 | 89.06 |
| `src/services/eventService.ts` | 83.56 | 78.57 | 87.50 | 83.56 |
| `src/db/sqliteAdapter.ts` | 95.51 | 77.77 | 100.00 | 95.51 |
| `src/db/mappers.ts` | 93.93 | 64.00 | 100.00 | 93.93 |
| `src/db/factory.ts` | 92.30 | 69.23 | 100.00 | 92.30 |
| `src/db/seed.ts` | 84.80 | 46.66 | 66.66 | 84.80 |
| `src/middleware/authMiddleware.ts` | 86.66 | 82.35 | 100.00 | 86.66 |
| `src/middleware/errorHandler.ts` | 74.35 | 88.88 | 100.00 | 74.35 |
| `src/validation/schemas.ts` | 85.84 | 62.50 | 100.00 | 85.84 |
| `src/db/postgresAdapter.ts` *(CI target)* | 21.90 | 66.66 | 14.28 | 21.90 |
| **All backend files (local SQLite run)** | **75.86** | **73.49** | **74.07** | **75.86** |

> Note: `src/db/postgresAdapter.ts` executes in GitHub Actions CI against the `postgres:16-alpine` service container (`TEST_POSTGRES_URL`).

---

## Frontend Coverage (`v8`)

Command: `npm --prefix frontend run test:coverage`

```text
 ✓ tests/AdminConsole.test.tsx (1 test)
 ✓ tests/MyBookings.test.tsx (1 test)
 ✓ tests/EventsDashboard.test.tsx (1 test)
 ✓ tests/AuthPage.test.tsx (1 test)
 ✓ tests/NavbarAndFilters.test.tsx (3 tests)
```

| File / Module | Statements % | Branches % | Functions % | Lines % |
| :--- | :---: | :---: | :---: | :---: |
| `src/components/TicketCard.tsx` | 99.15 | 92.00 | 75.00 | 99.15 |
| `src/components/ToastBanner.tsx` | 94.59 | 50.00 | 100.00 | 94.59 |
| `src/components/Navbar.tsx` | 73.91 | 70.00 | 50.00 | 73.91 |
| `src/pages/AuthPage.tsx` | 93.50 | 87.50 | 90.00 | 93.50 |
| `src/pages/AdminConsolePage.tsx` | 90.67 | 71.42 | 50.00 | 90.67 |
| `src/pages/MyBookingsPage.tsx` | 88.02 | 79.41 | 66.66 | 88.02 |
| `src/pages/EventsDashboardPage.tsx` | 71.29 | 52.63 | 40.00 | 71.29 |
| `src/lib/motion.ts` | 100.00 | 100.00 | 100.00 | 100.00 |
| **All frontend files** | **73.23** | **72.86** | **45.34** | **73.23** |

---

## Reproducing Locally

```bash
# Run all tests
npm test

# Run tests with coverage reports
npm run test:coverage

# Run typechecking and linting
npm run lint
npm run typecheck
```
