# Evently — Event Ticket Booking System

A full-stack event ticket booking application built for the **Incubyte Software
Craftsperson Apprenticeship** assessment, following a TDD (Red–Green–Refactor)
workflow — see the commit history, where each `test: … (red)` commit lands
before its `feat: … (green)` implementation.

- **Backend:** Python + FastAPI, SQLite database file (`backend/events.db`),
  JWT authentication, SQLAlchemy ORM.
- **Frontend:** React + Tailwind CSS single-page app built with Vite.
- **Tests:** 37 pytest backend tests covering auth, admin guards, CRUD,
  unique event codes, search filters, booking rules and cancellation rules.

## Live demo

**https://incubyte-event-ticket-booking-two.vercel.app/** — deployed on
Vercel (React frontend as static build, FastAPI as a serverless function).
Demo accounts are listed below. Note: the serverless demo uses a temporary
SQLite database that re-seeds on cold start, so bookings made on the live
demo may reset; run locally (below) for a persistent database file.

## Features

- Register / login with JWT; users carry an `is_admin` flag.
- Admins create, update and delete events and add seats; non-admins get `403`.
- Every event has a unique ID and a unique **event code** — duplicates are
  rejected with a clear error on both create and update.
- Public dashboard of upcoming events with search/filter by name, venue,
  category, date range and price range.
- Booking: whole-number ticket count ≥ 1 and ≤ seats available, past events
  cannot be booked, seats decrease, and the booking stores user, event,
  tickets, total price (price at booking × tickets), booking datetime and
  status (`confirmed` / `cancelled`).
- Cancellation: owner only, only before the event starts, seats are returned,
  and a booking cannot be cancelled twice.
- Seed data on first startup: demo admin, demo user and six sample events.

## Demo accounts (seeded)

| Role  | Email          | Password  |
|-------|----------------|-----------|
| Admin | admin@demo.com | admin123  |
| User  | user@demo.com  | user1234  |

> **Note on admin registration:** `POST /api/auth/register` accepts an
> optional `is_admin` flag. This is a deliberate demo convenience so a
> reviewer can create an admin without database access; in production, admin
> promotion would be a privileged operation, never self-service.

## Setup & run

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The SQLite file `events.db` is created automatically and seeded with demo
data when empty (`SEED_ON_STARTUP=0` disables seeding; `python -m app.seed`
seeds manually). Interactive API docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

The frontend talks to `http://localhost:8000` by default; override with
`VITE_API_URL` in `frontend/.env` if the backend runs elsewhere.
Production build: `npm run build` (output in `frontend/dist/`).

### Tests

```bash
cd backend
source .venv/bin/activate
python -m pytest tests/ -v
```

## API

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | — | Register (optional `is_admin` for demo), returns JWT |
| POST | `/api/auth/login` | — | Login, returns JWT |
| POST | `/api/events` | Admin | Create event (unique code enforced) |
| GET | `/api/events` | — | List upcoming events |
| GET | `/api/events/search` | — | Search: `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| PUT | `/api/events/:id` | Admin | Update event (unique code enforced) |
| DELETE | `/api/events/:id` | Admin | Delete event |
| POST | `/api/events/:id/book` | User | Book tickets `{ "tickets": 2 }`, seats decrease |
| POST | `/api/events/:id/add-seats` | Admin | Add seats `{ "seats": 50 }` |
| GET | `/api/bookings/me` | User | My bookings |
| POST | `/api/bookings/:id/cancel` | Owner | Cancel booking, seats returned |

## Project structure

```
backend/
  app/
    main.py       # FastAPI app + all endpoints
    models.py     # User, Event, Booking (SQLAlchemy)
    schemas.py    # Pydantic request/response models
    security.py   # PBKDF2 password hashing + JWT
    database.py   # SQLite engine/session
    seed.py       # demo admin/user + sample events
  tests/          # pytest suite (auth, events, search, booking, cancel)
  requirements.txt
frontend/
  src/
    App.jsx       # dashboard, search, booking, my bookings, admin UI
    api.js        # API client with JWT header
    main.jsx, index.css
prompts/          # AI session transcript (see below)
screenshots/      # UI screenshots
```

## Test report

Actual output of `python -m pytest tests/ -v` on 13 Dec 2026:

```
tests/test_auth.py::test_register_returns_token_and_user PASSED
tests/test_auth.py::test_register_duplicate_email_rejected PASSED
tests/test_auth.py::test_login_with_correct_password PASSED
tests/test_auth.py::test_login_with_wrong_password_rejected PASSED
tests/test_auth.py::test_protected_endpoint_requires_token PASSED
tests/test_auth.py::test_register_can_create_admin_for_demo PASSED
tests/test_booking.py::test_booking_decreases_seats_and_stores_total PASSED
tests/test_booking.py::test_booking_zero_or_negative_tickets_rejected PASSED
tests/test_booking.py::test_booking_fractional_tickets_rejected PASSED
tests/test_booking.py::test_booking_more_than_seats_rejected_seats_unchanged PASSED
tests/test_booking.py::test_booking_exactly_all_seats_allowed PASSED
tests/test_booking.py::test_past_event_cannot_be_booked PASSED
tests/test_booking.py::test_booking_requires_login PASSED
tests/test_booking.py::test_my_bookings_lists_only_own PASSED
tests/test_cancel.py::test_cancel_returns_seats PASSED
tests/test_cancel.py::test_only_owner_can_cancel PASSED
tests/test_cancel.py::test_cannot_cancel_twice PASSED
tests/test_cancel.py::test_cannot_cancel_after_event_starts PASSED
tests/test_cancel.py::test_cancel_missing_booking_404 PASSED
tests/test_cancel.py::test_admin_can_add_seats PASSED
tests/test_cancel.py::test_non_admin_cannot_add_seats PASSED
tests/test_cancel.py::test_add_seats_must_be_positive PASSED
tests/test_events.py::test_admin_can_create_event PASSED
tests/test_events.py::test_non_admin_cannot_create_event PASSED
tests/test_events.py::test_duplicate_event_code_rejected PASSED
tests/test_events.py::test_list_shows_only_upcoming_events PASSED
tests/test_events.py::test_admin_can_update_event PASSED
tests/test_events.py::test_update_to_duplicate_code_rejected PASSED
tests/test_events.py::test_non_admin_cannot_update_or_delete PASSED
tests/test_events.py::test_admin_can_delete_event PASSED
tests/test_events.py::test_update_missing_event_404 PASSED
tests/test_search.py::test_search_by_name PASSED
tests/test_search.py::test_search_by_venue PASSED
tests/test_search.py::test_search_by_category PASSED
tests/test_search.py::test_search_by_price_range PASSED
tests/test_search.py::test_search_by_date_range PASSED
tests/test_search.py::test_search_combined_filters PASSED
======================== 37 passed, 3 warnings in 4.17s ========================
```

**37 passed, 0 failed.** The frontend production build (`npm run build`)
also succeeds, and the API was smoke-tested end to end (seed → login →
book 2 tickets → seats decreased 120 → 118 → booking listed under
`/api/bookings/me`).

## Screenshots

Events index (live deployment):

![Events index](screenshots/events-dashboard.png)

More captures are in the [`screenshots/`](screenshots/) folder. The live demo
above shows the current UI end to end (login, dashboard, My Bookings and the
admin box office with the demo accounts).

## My AI Usage

**Tool used:** Muse (Meta AI assistant), in the same AI-native workflow I use
day to day with coding agents such as Claude Code and Antigravity: I decide
the flow, architecture, system design, tools and frameworks after research,
the agent writes the code, and I review and own every line before it ships.

**How AI was used in this build:**

- **Boilerplate & scaffolding** — project layout, Vite/Tailwind config,
  FastAPI/SQLAlchemy wiring, Pydantic schemas and the React component
  structure were generated by the AI from my specification.
- **Tests** — I specified the business rules (unique event code, ticket-count
  bounds, past-event and cancellation rules, admin guards); the AI turned
  them into the pytest suite, which I reviewed case by case. Tests were
  committed failing first (Red) and only then implemented against (Green),
  as the commit history shows.
- **Debugging** — environment issues (proxy variables breaking local curl,
  headless-browser limits for screenshots) were diagnosed with AI help.
- **Design** — the first frontend looked like a generic SaaS dashboard, so I
  studied Awwwards-winning editorial sites (typography-led hierarchy,
  monochrome canvas with one rationed accent, hairline index rows), briefed
  Google Stitch with that art direction, rebuilt the frontend from the
  Stitch design, and ran an explicit anti-AI-slop check (no purple
  gradients, glow, pill chips or card grids) before shipping.
- **Documentation** — this README was drafted by AI from the finished code
  and test output, then checked by me for accuracy.

**What I directed and decided myself:** the stack (FastAPI + SQLite + JWT,
React + Tailwind), the data model, every business rule and error behaviour,
the admin model (including the documented demo-only `is_admin` registration
flag), the TDD commit discipline, and final review of all code and tests.
Every commit carries a `Co-authored-by: Muse` trailer for transparency, and
the session transcript is in [`prompts/`](prompts/).

**Reflection:** Working this way made the TDD loop much faster — writing 37
meaningful tests before the implementation would have taken me several
hours alone, and having the agent generate them from my rule list let me
spend my time on the decisions that actually matter: what the rules should
be, how errors should read, and whether the behaviour is correct. The risk
is accepting generated code without understanding it; I mitigated that by
reading every file, running the full suite after each step, and smoke-testing
the real API. AI is a force multiplier for a craftsperson who stays in
charge of design and quality — not a substitute for either.

---

Built by Himanshu Vishwakarma for the Incubyte Software Craftsperson
Apprenticeship assessment.
