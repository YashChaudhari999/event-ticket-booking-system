# Test Execution & Coverage Report

Generated from verified post-edit test runs in `backend/` and `frontend/`.

## Summary

| Suite | Status | Files | Tests Passed | Skipped | Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Backend (`vitest run`)** | Passed | 10 passed (1 skipped) | 33 | 1 | `postgres-adapter.test.ts` runs in CI when `TEST_POSTGRES_URL` is configured |
| **Frontend (`vitest run --coverage`)** | Passed | 7 passed | 11 | 0 | Runs in `jsdom` with React Testing Library & deterministic reduced-motion setup |
| **Backend Typecheck (`tsc --noEmit`)** | Passed | — | — | — | 0 errors |
| **Backend Lint (`eslint src tests`)** | Passed | — | — | — | 0 errors, 0 warnings |
| **Frontend Typecheck (`tsc -b --noEmit`)** | Passed | — | — | — | 0 errors |
| **Production Builds** | Passed | — | — | — | `backend/dist` (`tsc`) and code-split `frontend/dist` (`vite build`) clean |

---

## Backend Test Breakdown

Command: `npm --prefix backend test`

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
 ✓ tests/integration/observability-and-contract.test.ts (4 tests)
 ↓ tests/integration/postgres-adapter.test.ts (1 test | 1 skipped locally without TEST_POSTGRES_URL)
```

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
 ✓ tests/TicketPass.test.tsx (3 tests)
 ✓ tests/CsvExport.test.tsx (1 test)
```

| File / Module | Statements % | Branches % | Functions % | Lines % |
| :--- | :---: | :---: | :---: | :---: |
| `src/components/TicketCard.tsx` | 99.15 | 92.00 | 75.00 | 99.15 |
| `src/components/TicketPassModal.tsx` | 95.88 | 68.42 | 66.66 | 95.88 |
| `src/components/ToastBanner.tsx` | 94.59 | 50.00 | 100.00 | 94.59 |
| `src/components/Navbar.tsx` | 73.91 | 70.00 | 50.00 | 73.91 |
| `src/pages/AuthPage.tsx` | 93.67 | 88.23 | 90.00 | 93.67 |
| `src/pages/AdminConsolePage.tsx` | 89.65 | 71.42 | 46.15 | 89.65 |
| `src/pages/MyBookingsPage.tsx` | 86.85 | 77.77 | 50.00 | 86.85 |
| `src/pages/EventsDashboardPage.tsx` | 71.64 | 52.63 | 40.00 | 71.64 |
| `src/lib/motion.ts` | 100.00 | 100.00 | 100.00 | 100.00 |
| `src/lib/passExport.ts` | 82.05 | 78.94 | 83.33 | 82.05 |
| `src/lib/csvExport.ts` | 67.64 | 100.00 | 66.66 | 67.64 |
| **All frontend files** | **75.11** | **73.51** | **47.61** | **75.11** |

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
