# EventHub — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** with a RESTful **Node.js / TypeScript / Express / SQLite** backend and a **React / TypeScript / Tailwind CSS** single-page application.

---

## Features & Business Rules

### Authentication & Role-Based Access
- **User Registration & Login**: Passwords hashed with `bcryptjs`; stateless JWT Bearer authentication (`jsonwebtoken`).
- **Protected API**: All `/api/events` and `/api/bookings` endpoints require a valid JWT token.
- **Role-Based Authorization**: Event creation, editing, deletion, and seat replenishment are restricted to `admin` users (`403 Forbidden` for standard users).

### Event Management & Search
- Each event tracks a unique `id`, unique `eventCode`, `name`, `venue`, `category` (`concert`, `conference`, `sports`, `theatre`), `dateTime`, `ticketPrice`, and `seatsAvailable`.
- **Unique Event Codes**: Duplicate event codes (case-insensitive) are rejected with `409 Conflict` on creation and update.
- **Upcoming Events & Search**: `GET /api/events` returns chronological upcoming events; `GET /api/events/search` filters by `name`, `venue`, `category`, date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`).

### Ticket Booking & Cancellation
- **Atomic SQLite Transactions**: Bookings and cancellations execute inside `BEGIN IMMEDIATE` transactions to prevent overbooking or seat drift.
- **Strict Ticket Validation**: Rejects non-integer, zero, negative, or over-capacity ticket counts (`400 Bad Request`) without altering available seats.
- **No Past-Event Bookings**: Events whose `dateTime` has already passed cannot be booked.
- **Price Snapshotting**: Every booking stores `totalPrice = ticketPrice * tickets` at booking time, preserving historical totals if event pricing changes later.
- **Self-Service Cancellation**: Only the user who created a booking can cancel it (`403 Forbidden` otherwise), only before the event starts, and only once—restoring seats to the event inventory.

---

## Architecture (SOLID Design)

```text
event-ticket-booking/
├── backend/
│   ├── src/
│   │   ├── app.ts                  # Express composition root (DI)
│   │   ├── server.ts               # Server bootstrap & graceful shutdown
│   │   ├── db/
│   │   │   ├── database.ts         # Persistent SQLite wrapper & transactions
│   │   │   └── seed.ts             # Idempotent demo users & sample events
│   │   ├── repositories/           # SQLite data-access gateways
│   │   ├── services/               # Pure business-rule services
│   │   ├── controllers/            # HTTP request/response adapters
│   │   ├── routes/                 # Express routers & auth middleware wiring
│   │   ├── middleware/             # JWT auth, admin guard, error handler
│   │   └── utils/                  # Shared validators, error types, asyncHandler
│   └── tests/                      # Vitest + Supertest integration suites
├── frontend/
│   ├── src/
│   │   ├── api/client.ts           # Typed REST API client
│   │   ├── components/             # Modular UI views & modals
│   │   ├── utils/formatters.ts     # Currency, date, and badge helpers
│   │   └── App.tsx                 # Main SPA state & navigation
│   └── tests/                      # Vitest + React Testing Library tests
├── docs/
│   ├── screenshots/                # Live application screenshots
│   └── test-report.md              # Test suite & coverage summary
└── prompts/                        # Unedited AI session history
```

---

## API Endpoints Summary

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user account and receive JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user credentials and receive JWT |
| `GET` | `/api/events` | Protected | List all upcoming events sorted chronologically |
| `GET` | `/api/events/search` | Protected | Filter events by name, venue, category, date, or price |
| `POST` | `/api/events` | Admin | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats (`{ "seats": 50 }`) to an event |
| `POST` | `/api/events/:id/book` | Protected | Book tickets (`{ "tickets": 2 }`) for an upcoming event |
| `GET` | `/api/bookings/me` | Protected | View the logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Protected | Cancel own booking before event starts |

---

## Local Setup & Running Instructions

### Prerequisites
- **Node.js** v22.5+ or v23+ (uses built-in `node:sqlite` for zero-compile persistent SQLite)
- **npm** v10+

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env   # Optional: defaults work out of the box
npm run seed           # Populates sample events + demo accounts
npm run dev            # Starts API server at http://localhost:4000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev            # Starts Vite dev server at http://localhost:5173 (proxies /api -> :4000)
```

### Demo Credentials (Seeded Automatically)
| Role | Email | Password |
| --- | --- | --- |
| **User** | `alex@eventhub.com` | `User@123` |
| **Admin** | `admin@eventhub.com` | `Admin@123` |

*(Quick-fill buttons for both demo accounts are also available on the Sign In screen.)*

### 3. Running Tests
```bash
# Backend tests + coverage
cd backend
npm run test:coverage

# Frontend tests
cd frontend
npm test
```

See [docs/test-report.md](./docs/test-report.md) for the full test results and coverage breakdown.

---

## Application Screenshots

### 1. Sign In & Registration
![EventHub Login Screen](./docs/screenshots/01-login.png)

### 2. Upcoming Events Dashboard & Filters
![Upcoming Events Dashboard](./docs/screenshots/02-events-dashboard.png)

### 3. My Bookings & Self-Service Cancellation
![My Bookings Page](./docs/screenshots/03-my-bookings.png)

### 4. Admin Studio (Create, Edit, Delete, Add Seats)
![Admin Studio](./docs/screenshots/04-admin-studio.png)

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini)**: Used as an AI pair-programming assistant throughout design, TDD implementation, debugging, and end-to-end browser verification.

### How AI Was Used
1. **Architecture & TDD Workflow**: Designed the layered SOLID architecture (`repositories`, `services`, `controllers`, `middleware`) and followed strict Red-Green-Refactor cycles—writing Supertest integration specs (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`) and React Testing Library specs (`App.test.tsx`) before implementing production code.
2. **Debugging Platform Specifics**: Resolved Vite/Vitest module resolution with Node 23's built-in `node:sqlite` using `process.getBuiltinModule('node:sqlite')`, and fixed date-picker end-of-day ISO boundary handling (`T23:59:59.999Z`) in event search queries.
3. **Frontend Styling & Live Verification**: Built the Tailwind CSS component library and used the integrated browser agent to verify live booking, cancellation, seat restoration, and admin flows end-to-end, catching a minor duplicate `+` icon inside the `+ Seats` button.

### Reflection on Workflow Impact
Using AI within a disciplined TDD loop kept velocity high without sacrificing correctness: writing failing tests first anchored every API contract and edge case (such as double-cancellation, case-insensitive event-code collisions, and price snapshotting) before any implementation was committed, while AI accelerated boilerplate generation and multi-layer verification.
