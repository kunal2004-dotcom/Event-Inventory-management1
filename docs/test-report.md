# Test Report — EventHub Event Ticket Booking System

**Date:** 2026-12-13  
**Total Automated Tests:** 32 passed, 0 failed  
**Backend Statement Coverage:** 92.94% (98.85% functions, 85.20% branches)

---

## 1. Backend Test Suite (`backend/tests/`)

Executed via `npm run test:coverage` (Vitest v2.1.9 + Supertest v7.0.0 against persistent temporary SQLite databases).

| Suite | Tests | Passed | Duration | Scope Covered |
| --- | ---: | ---: | ---: | --- |
| `tests/auth.test.ts` | 8 | 8 | 954 ms | User registration, email normalization, duplicate email `409`, input validation `400`, login credential verification, JWT token rejection `401` |
| `tests/events.test.ts` | 9 | 9 | 2424 ms | Protected route `401` enforcement, admin-only `403` guards, event creation, case-insensitive unique `eventCode` enforcement, validation, chronological upcoming listing, multi-criteria search (`name`, `venue`, `category`, price range, date range), self-code update vs collision `409`, deletion `404` |
| `tests/bookings.test.ts` | 10 | 10 | 3454 ms | Protected booking `401`, atomic seat decrement, price snapshotting at booking time, invalid ticket counts (`0`, negative, float, string, over-capacity) without mutating seats, past-event rejection, admin `add-seats`, user-scoped `GET /api/bookings/me`, ownership check `403` on cancel, seat restoration on cancel, double-cancellation prevention, post-start cancellation block, unknown/invalid ID handling (`404`/`400`) |
| **Total** | **27** | **27** | **5.58 s** | **All backend REST endpoints & business rules** |

### Backend Code Coverage (`v8`)

```text
File               | % Stmts | % Branch | % Funcs | % Lines
-------------------|---------|----------|---------|---------
All files          |   92.94 |    85.20 |   98.85 |   92.94
 src/app.ts        |   97.67 |    66.66 |  100.00 |   97.67
 src/controllers   |   97.10 |    80.76 |  100.00 |   97.10
 src/db            |  100.00 |   100.00 |  100.00 |  100.00
 src/middleware    |   78.72 |    73.33 |  100.00 |   78.72
 src/repositories  |   95.79 |    89.36 |   95.65 |   95.79
 src/routes        |  100.00 |   100.00 |  100.00 |  100.00
 src/services      |   89.27 |    84.94 |  100.00 |   89.27
 src/utils         |   92.77 |    86.66 |  100.00 |   92.77
```

---

## 2. Frontend Test Suite (`frontend/tests/`)

Executed via `npm test` (Vitest v2.1.9 + React Testing Library + jsdom).

| Suite | Tests | Passed | Duration | Scope Covered |
| --- | ---: | ---: | ---: | --- |
| `tests/App.test.tsx` | 5 | 5 | 1717 ms | Unauthenticated login/register view and sign-in flow; disabled `Sold Out` and `Event Started` buttons + booking modal submission; `My Bookings` listing and booking cancellation; role-gated `Admin Studio` and `+ Seats` modal; search filtering and filter reset |

---

## 3. Production Build & Live End-to-End Verification

- **Backend TypeScript build (`tsc`):** Passed with 0 errors.
- **Frontend production build (`tsc -b && vite build`):** Passed with 0 errors (`dist/index.html`, CSS `23.90 kB`, JS `192.19 kB`).
- **Live Browser E2E Verification (`http://localhost:5173` backed by `http://localhost:4000`):**
  - Verified login screen, demo credential autofill, and JWT login (`POST /api/auth/login` -> `200`).
  - Verified 6 seeded events loaded, `Sold Out` button disabled on 0-seat event, category filtering and reset.
  - Booked 2 tickets for `NEON-2027` (`$178.00`), verified `seatsAvailable` dropped `140 -> 138`, verified booking in `My Bookings`.
  - Cancelled booking in `My Bookings`, verified status changed to `CANCELLED`, and verified `seatsAvailable` restored `138 -> 140`.
  - Signed in as Admin (`admin@eventhub.com`) and verified `Admin Studio` inventory table and management controls rendered with zero console errors.
