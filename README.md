# UAWay — Ukrainians in the Netherlands

UAWay is a multilingual web platform designed to help Ukrainians living in the Netherlands discover local services, specialists, products, community events, and useful news in their native language. Organizers manage recurring schedules and ticket orders, while service providers receive direct bookings or automated local dispatch offers.

---

## Quick Start

### Option 1: Docker Compose v2 (Recommended for Development)

From the project root in **PowerShell** (with Node.js 22 or 24 installed). Only generate a new `.env` file for a fresh environment:

```powershell
if (!(Test-Path .env)) {
  Copy-Item .env.example .env
  node -e "const f=require('fs'),c=require('crypto');f.writeFileSync('.env',f.readFileSync('.env','utf8').replace(/^(SECRET_KEY|JWT_SECRET)=$/gm,(_,k)=>k+'='+c.randomBytes(48).toString('hex')))"
}
docker compose up --build -d
docker compose ps
Invoke-RestMethod http://localhost:3030/health
docker compose exec backend npm test
```

Wait until `mongo=up` and `redis=up`.

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:3030
- **Mailpit (local SMTP UI):** http://localhost:8025

If the API is not ready, inspect logs and MongoDB replica set state:

```powershell
docker compose logs mongo backend
docker compose exec mongo mongosh --quiet --eval "rs.status().myState"
```

Expected state is `1` (`PRIMARY`). The Docker healthcheck initializes `rs0` automatically. Running `docker compose down` preserves data volumes.

#### Environment Variables Notes

See [`.env.example`](.env.example) for default Compose addresses:

- `SECRET_KEY` signs authentication sessions; `JWT_SECRET` signs email offer action links. Keep them distinct.
- `SMTP_HOST` / `SMTP_PORT` handle primary transactional email; `EMAIL_HOST` / `EMAIL_PORT` handle moderation mail. Leave `EMAIL_PASSWORD` empty for Mailpit.
- For media uploads, populate both `CLOUDINARY_NAME` / `CLOUDINARY_KEY` / `CLOUDINARY_SECRET` and `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` with matching account credentials.
- For AI-assisted moderation, set `GEMINI_API_KEY` and `GEMINI_MODEL`.
- Setting `ENABLE_WORKER=false` disables BullMQ background workers inside the API process.
- Never expose secrets to the frontend — pass only public URLs (`NEXT_PUBLIC_*`).

### Option 2: Local Processes (Without App Containers)

Start only the infrastructure services:

```powershell
docker compose up -d mongo redis mailpit
```

1. Copy the root `.env` to `backend/.env` and update:
   - `MONGODB_URI=mongodb://127.0.0.1:27017/uaway?replicaSet=rs0&directConnection=true`
   - `REDIS_URL=redis://127.0.0.1:6379`
   - Both mail hosts to `127.0.0.1`.
2. In `frontend/.env.local`, add the two `NEXT_PUBLIC_*` variables from `.env.example` and:
   - `INTERNAL_API_URL=http://localhost:3030/api`
3. In two separate terminals (`backend/` and `frontend/`), run:
   ```powershell
   npm ci
   npm run dev
   ```
   Each directory maintains its own `package-lock.json`.

**Checks & Tests:**

- Backend tests: `cd backend && node --test` (current unit tests run without extra installs).
- Frontend checks: `cd frontend && npm run lint && npx tsc --noEmit && npm run build`. (A dedicated frontend unit-test script is not yet configured.)

---

## Deployment Checklist

1. Provision a private **MongoDB replica set** and **Redis** instance with access control, automated backups, SMTP, and media storage. Validate legacy data against `CODE_REVIEW.md`. Set runtime secrets, `NODE_ENV=production`, and HTTPS. Verify allowed origins in `backend/src/index.js` and `FRONTEND_URL`.
2. In `backend/`: run `npm ci`, `npm test`, and start the server with `npm start` as a long-running process on `PORT=3030` (without `VERCEL=1`). Start with a single replica with `ENABLE_WORKER=true` due to the built-in cron scheduler. Verify `/health` and test email delivery.
3. In `frontend/`: set public HTTPS URLs and a server-accessible `INTERNAL_API_URL` (including `/api`) before building. Run lint/typecheck/build, then start with `npm start` on port `3000` behind a reverse proxy. _(Note: repository Dockerfiles run dev servers.)_
4. Execute smoke tests on staging. If rolling back, restore the previous compatible frontend/backend build pair while keeping global order `GET` endpoints restricted at the proxy. Do not roll back new booking records alongside application code.

---

## Product Scope

UAWay currently combines a **community portal** with a **local-services marketplace**:

- **Specialist Directory:** Public specialist and company profiles, categories, locations, spoken languages, ratings, favorites, and profile management.
- **Service-Request Marketplace:** Direct bookings to a chosen specialist or automated dispatch based on geospatial distance, category, availability, budget/urgency, and specialist metrics. Email offers include reminders and timeout-based cascading to the next candidate.
- **Products Catalogue:** Sellers can publish and manage product listings.
- **Events & Ticketing:** Event publishing, recurring schedules (RRULE), materialized event instances, and seat reservations.
- **News & Categories:** Multilingual news publishing and browsing.
- **Accounts & Administration:** Registration, login, email verification, role-based access control (`user`, `seller`, `admin`), profile editing, AI/manual moderation, role requests, and management dashboards.
- **Internationalization:** Full frontend localization in **5 languages** (`uk`, `en`, `nl`, `de`, `pl`).

---

## Technology Stack

### Frontend

- Next.js (App Router) & React 19
- TypeScript
- `next-intl` for localization
- Axios for API communication
- Tailwind CSS 4
- React Hook Form
- Radix UI components
- Framer Motion & Swiper

### Backend

- Node.js (ES modules) & Express 5
- MongoDB with Mongoose (with replica-set transactions)
- Redis with `ioredis` & BullMQ (background dispatch and moderation jobs)
- JWT authentication & `bcrypt` password hashing
- Cloudinary for image storage
- Nodemailer for transactional email delivery
- `node-cron` for scheduled event archival
- Gemini API for AI-assisted content moderation

---

## Repository Layout

```text
uaway-capstone/
├── backend/
│   ├── src/
│   │   ├── config/          # Mongo, Redis, mail, Cloudinary, moderation config
│   │   ├── controllers/     # HTTP request handlers
│   │   ├── helper/          # Shared helpers, moderation, ranking, scheduling, cron
│   │   ├── middlewares/     # Authentication, ownership checks, uploads
│   │   ├── models/          # Mongoose schemas
│   │   ├── queues/          # BullMQ queues and dispatch worker
│   │   ├── routes/          # Express route definitions
│   │   ├── scripts/         # Seed and migration scripts
│   │   ├── services/        # Matching and email dispatch services
│   │   └── workers/         # Moderation worker
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── app/                 # Next.js App Router pages and layouts
│   ├── components/          # Feature and shared UI components
│   ├── context/             # React contexts
│   ├── helper/              # API clients, types, image helpers
│   ├── lib/                 # Formatting and utility functions
│   ├── messages/            # uk, en, nl, de, pl translations
│   └── package.json
├── docker-compose.yml
├── .env.example
├── CODE_REVIEW.md
└── README.md
```

---

## Main Workflows

### Client Service Request

1. A registered client selects a specific specialist or chooses automatic dispatch.
2. The client submits a request with category, description, contact details, location, urgency, and optional budget/attachments.
3. The backend validates the client's account status and request payload.
4. Matching identifies eligible specialists using geospatial distance and ranking/risk metrics.
5. The dispatch queue sends an email offer to a candidate specialist.
6. The specialist accepts or declines via the dashboard or a signed email action link.
7. Reminder and expiry jobs handle unanswered offers, cascading to the next candidate if needed.
8. Upon completion, review and completion data update marketplace metrics.

### Event Booking

1. Sellers or admins create base events and recurring schedules.
2. Schedule dates are materialized into active event instances.
3. A client reserves a number of seats.
4. Inside a MongoDB transaction, the backend updates booking/vacancy counters, computes the total price server-side, and creates the order.

> **Payment Integration Note:** The current order model records bookings and server-computed totals, but does not yet integrate a payment provider, payment confirmation webhook, refund flow, or payment ledger. Online payment processing should not be advertised until that lifecycle is implemented and tested.

---

## API Overview

Route groups mounted under `/api`:

`/auth` · `/profile` · `/users` · `/specialists` · `/service-requests` · `/public/services` · `/service-categories` · `/products` · `/product-categories` · `/events` · `/event-schedules` · `/active-events` · `/orders` · `/news` · `/categories` · `/role-requests` · `/verification` · `/testimonials` · `/stats` · `/public` · `/sitemap-data`

For exact request and response contracts, inspect the respective route and controller files. A formal OpenAPI specification and full automated API integration test suite are planned for future iterations.

---

## Product & Business Model

UAWay delivers two connected value propositions:

1. **Community Utility:** News, events, useful products, and multilingual guidance for Ukrainians in the Netherlands.
2. **Local-Services Marketplace:** Connecting residents with verified local specialists and giving providers qualified local leads.

### Potential Monetization Models (To Validate)

- Provider subscription for a verified business profile and lead management.
- Pay-per-qualified-lead or paid contact unlock.
- Commission on completed and confirmed service bookings.
- Featured placement or promoted profiles (clearly labeled as advertising).
- Paid business tools (analytics, team profiles, advanced request management).

_Recommendation for commercial MVP:_ Focus on **one** primary revenue model first and validate willingness to pay with a small pilot group of providers before building full billing infrastructure.

---

## Future Development & Roadmap

### Short-Term (Next Sprints)

- **Ticket Orders Enhancements:** Add optional `userPhone` field to ticket bookings and replace manual `activeEventID` input with a dynamic dropdown of available event dates.
- **Automated Pricing & Validation:** Recalculate `priceTotal` server-side when seat counts are edited in the cabinet.
- **Testing & Documentation:** Introduce OpenAPI/Swagger specs and automated API integration tests alongside frontend component/E2E tests.

### Mid-Term

- **Online Payments & Ledger:** Integrate a payment provider (e.g., iDEAL / Mollie / Stripe) with webhook confirmation, automated refunds, and an auditable transaction ledger.
- **Real-Time Notifications:** Add WebSocket / push notifications for instant dispatch offers, order status changes, and in-app chat between clients and specialists.
- **Observability & Scaling:** Decouple cron and BullMQ workers into dedicated services to allow horizontal scaling of the API, paired with structured logging and metrics.

### Long-Term

- **Geographic Expansion:** Scale the marketplace beyond the Netherlands into additional European regions (e.g., Germany, Poland).
- **Provider Analytics & CRM:** Offer conversion funnels, repeat-customer tracking, multi-staff team accounts, and automated invoicing tailored for Dutch ZZP freelancers.
- **Mobile Experience:** Package core dispatch and ticket-scanning workflows as a dedicated mobile app or PWA.
