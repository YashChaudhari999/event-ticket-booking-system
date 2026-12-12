# Test Execution & Coverage Report

Generated from verified post-edit test runs in `backend/` and `frontend/`.

## Summary

| Suite | Status | Files | Tests Passed | Skipped | Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Backend (`vitest run --coverage`)** | Passed | 12 passed (1 skipped) | 38 | 1 | `78.10%` Stmts / Lines (`97.56%` `app.ts`, `100%` routes/docs); `postgres-adapter.test.ts` runs in CI via `TEST_POSTGRES_URL` |
| **Frontend (`vitest run --coverage`)** | Passed | 11 passed | 24 | 0 | Runs in `jsdom` with React Testing Library & deterministic reduced-motion setup (`82.98%` Stmts / Lines v8 coverage) |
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
 ✓ tests/integration/deployment-readiness.test.ts (4 tests)
 ✓ tests/integration/api-docs.test.ts (1 test)
 ↓ tests/integration/postgres-adapter.test.ts (1 test | 1 skipped locally without TEST_POSTGRES_URL)
```

> Note: `src/db/postgresAdapter.ts` executes in GitHub Actions CI against the `postgres:16-alpine` service container (`TEST_POSTGRES_URL`).

---

## Frontend Test Breakdown

Command: `npm --prefix frontend test`

```text
 ✓ tests/AdminConsole.test.tsx (1 test)
 ✓ tests/MyBookings.test.tsx (1 test)
 ✓ tests/EventsDashboard.test.tsx (1 test)
 ✓ tests/AuthPage.test.tsx (1 test)
 ✓ tests/NavbarAndFilters.test.tsx (3 tests)
 ✓ tests/TicketPass.test.tsx (4 tests)
 ✓ tests/CsvExport.test.tsx (1 test)
 ✓ tests/EventDetailAndPassbookFilters.test.tsx (2 tests)
 ✓ tests/TicketmasterUX.test.tsx (2 tests)
 ✓ tests/UiCraftEnhancements.test.tsx (6 tests)
 ✓ tests/ApiClient.test.ts (2 tests)
```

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
