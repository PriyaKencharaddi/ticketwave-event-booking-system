# Test Report

Date: 12 December 2026

## Backend API suite

Command:

```powershell
cd backend
npm test
```

Result: **PASS** - 3 test suites, 11 tests, 0 failures.

Covered behaviours include:

- registration, duplicate-email rejection, and login;
- admin-only event creation, unique event codes, and search filtering;
- excluding past events from the upcoming-events endpoint;
- whole-number ticket validation, inventory decrementing, and authoritative booking totals;
- booking cancellation ownership, double-cancellation rejection, and seat restoration.

## Production build

Command:

```powershell
cd frontend
npm run build
```

Result: **PASS** - TypeScript compilation and Vite production build completed successfully.
