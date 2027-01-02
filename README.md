# UAWay - Multilingual Community & Local-Services Marketplace

UAWay is a full-stack multilingual platform designed to help Ukrainians living in the Netherlands discover local services, specialists, products, community events, and useful news in their preferred language.

The platform combines community resources with a local-services marketplace. Residents can find specialists and submit service requests, while providers can manage their profiles and receive direct bookings or automated offers based on location, availability, and service relevance.

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Configuration](#environment-configuration)
  - [Run the Full Application with Docker](#run-the-full-application-with-docker)
  - [Run Locally Without Application Containers](#run-locally-without-application-containers)
- [Testing and Code Quality](#testing-and-code-quality)
- [Engineering Highlights](#engineering-highlights)
- [Core Workflows](#core-workflows)
- [API Overview](#api-overview)
- [Repository Structure](#repository-structure)
- [Deployment](#deployment)
- [Business Model](#business-model)
- [Roadmap](#roadmap)

## Key Features

- **Specialist directory:** Public profiles for specialists and companies, including categories, locations, spoken languages, ratings, and favourites.
- **Service-request marketplace:** Direct bookings and automated specialist matching based on geospatial distance, category, availability, budget, urgency, and provider metrics.
- **Automated dispatch:** Email offers, reminders, offer expiration, and cascading delivery to the next eligible specialist.
- **Products catalogue:** Sellers can publish and manage product listings.
- **Events and ticketing:** Event publishing, recurring schedules, active event instances, and transactional seat reservations.
- **News and categories:** Multilingual news publishing and browsing.
- **Accounts and administration:** Registration, authentication, email verification, role-based access control, moderation, role requests, and management dashboards.
- **Five languages:** Ukrainian (`uk`), English (`en`), Dutch (`nl`), German (`de`), and Polish (`pl`).

## Architecture

UAWay uses a separated frontend and backend architecture:

- **Frontend:** Next.js App Router application with Server and Client Components, localized routes, and typed REST API clients.
- **Backend:** Express 5 API responsible for authentication, authorization, validation, business rules, serialization, and transactional operations.
- **Database:** MongoDB with Mongoose. A replica set supports multi-document transactions and reliable state changes.
- **Background processing:** Redis and BullMQ support asynchronous jobs; dedicated workers process dispatch and moderation tasks.
- **Outbox processing:** Dispatch events are persisted in MongoDB and processed asynchronously with retry and recovery mechanisms.
- **External services:** Cloudinary for media storage, Nodemailer/SMTP for email delivery, and the Gemini API for AI-assisted content moderation.

## Technology Stack

### Frontend

- Next.js App Router
- React 19
- TypeScript
- next-intl
- Axios
- Tailwind CSS 4
- React Hook Form
- Radix UI
- Framer Motion
- Swiper

### Backend

- Node.js (ES modules)
- Express 5
- MongoDB and Mongoose
- Redis and ioredis
- BullMQ
- JWT authentication and bcrypt
- Cloudinary
- Nodemailer
- node-cron
- Gemini API

### Infrastructure and Quality

- Docker and Docker Compose v2
- GitHub Actions
- Node.js native test runner (`node:test`)
- MongoDB replica set for transactional operations
- Mailpit for local email testing

## Getting Started

### Prerequisites

Install the following tools before setting up the project:

- **Node.js 24.x** and npm (defined in `.nvmrc`)
- **Docker Desktop** with Docker Compose v2
- **Git**

The recommended setup is Docker Compose. It starts the frontend, backend, MongoDB replica set, Redis, and Mailpit together.

### Environment Configuration

Run the following commands from the repository root.

Create the local environment file from the example:

```powershell
if (!(Test-Path .env)) {
  Copy-Item .env.example .env
}
```

Generate local secrets if `SECRET_KEY` and `JWT_SECRET` are empty:

```powershell
node -e "const f=require('fs'),c=require('crypto');f.writeFileSync('.env',f.readFileSync('.env','utf8').replace(/^(SECRET_KEY|JWT_SECRET)=$/gm,(_,k)=>k+'='+c.randomBytes(48).toString('hex')))"
```

Review `.env` and configure any external service credentials you intend to use.

Important environment variables:

| Variable                                                               | Purpose                                                                                 |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `SECRET_KEY`                                                           | Signs authentication sessions.                                                          |
| `JWT_SECRET`                                                           | Signs email offer action links. Keep it different from `SECRET_KEY`.                    |
| `MONGODB_URI`                                                          | MongoDB connection string.                                                              |
| `TEST_MONGODB_URI`                                                     | Dedicated MongoDB database used by integration tests.                                   |
| `REDIS_URL`                                                            | Redis connection string.                                                                |
| `SMTP_HOST` / `SMTP_PORT`                                              | SMTP connection for transactional email.                                                |
| `EMAIL_HOST` / `EMAIL_PORT`                                            | SMTP connection for moderation email.                                                   |
| `EMAIL_PASSWORD`                                                       | SMTP password; leave empty when using the local Mailpit service.                        |
| `CLOUDINARY_NAME`, `CLOUDINARY_KEY`, `CLOUDINARY_SECRET`               | Cloudinary credentials used by the application.                                         |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials used by the media integration. Use matching account credentials. |
| `GEMINI_API_KEY` / `GEMINI_MODEL`                                      | Gemini API configuration for AI-assisted moderation.                                    |
| `ENABLE_WORKER`                                                        | Set to `false` to disable BullMQ background workers inside the API process.             |

Use the values and defaults in `.env.example` (or `.env.development.example` / `.env.production.example`) as the source of truth for the complete variable list. Never commit `.env` or `.env.production`, and never expose private backend credentials through `NEXT_PUBLIC_*` variables.

### Run the Full Application with Docker

From the repository root, build and start all services in the background:

```powershell
docker compose up --build -d
```

Check service status:

```powershell
docker compose ps
```

Check the backend health endpoint:

```powershell
Invoke-RestMethod http://localhost:3030/health
```

Wait until MongoDB and Redis report healthy status and the backend is ready.

#### Local URLs

| Service               | URL                             |
| --------------------- | ------------------------------- |
| Frontend              | http://localhost:3000           |
| Backend API           | http://localhost:3030           |
| Backend health check  | http://localhost:3030/health    |
| Frontend readiness    | http://localhost:3000/api/ready |
| Mailpit web interface | http://localhost:8025           |

Mailpit captures local outgoing email so that registration, verification, and notification flows can be tested without sending real emails.

#### View Logs

View logs for all services:

```powershell
docker compose logs -f
```

View logs for MongoDB and the backend:

```powershell
docker compose logs -f mongo backend
```

View logs for a specific service:

```powershell
docker compose logs -f frontend
docker compose logs -f redis
```

#### Check MongoDB Replica Set

The Docker healthcheck initializes the `rs0` replica set automatically. Check its current state:

```powershell
docker compose exec mongo mongosh --quiet --eval "rs.status().myState"
```

The expected result is `1`, which means the MongoDB node is `PRIMARY`.

#### Stop and Restart the Application

Stop containers without deleting persistent data:

```powershell
docker compose down
```

Start the existing environment again:

```powershell
docker compose up -d
```

Rebuild images after changing application dependencies or Docker configuration:

```powershell
docker compose up --build -d
```

Remove containers and persistent volumes (this deletes local MongoDB data):

```powershell
docker compose down -v
```

> **Warning:** `docker compose down -v` permanently removes the local database volumes. Use it only when you intentionally want to reset the local environment.

### Run Locally Without Application Containers

This option runs MongoDB, Redis, and Mailpit in Docker while running the frontend and backend directly with Node.js.

#### 1. Start Infrastructure Services

From the repository root:

```powershell
docker compose up -d mongo redis mailpit
```

#### 2. Configure the Backend

Create `backend/.env` from the root `.env` file and update the local connection settings:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/uaway?replicaSet=rs0&directConnection=true
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/uaway_test?replicaSet=rs0&directConnection=true
REDIS_URL=redis://127.0.0.1:6379
```

Set both mail hosts to `127.0.0.1`. Keep the SMTP ports consistent with the root `.env` and `docker-compose.yml` configuration. For local Mailpit, leave `EMAIL_PASSWORD` empty.

#### 3. Configure the Frontend

Create `frontend/.env.local`. Add the two `NEXT_PUBLIC_*` variables defined in the root `.env.example`, and set:

```env
INTERNAL_API_URL=http://localhost:3030/api
```

Only public values should use the `NEXT_PUBLIC_` prefix. Do not put backend secrets in the frontend environment file.

#### 4. Install and Start the Backend

Open a terminal in the `backend` directory:

```powershell
npm ci
npm run dev
```

#### 5. Install and Start the Frontend

Open a second terminal in the `frontend` directory:

```powershell
npm ci
npm run dev
```

The backend and frontend each have their own `package-lock.json`. Use `npm ci` to install the exact dependency versions recorded in the lockfile.

## Testing and Code Quality

The current backend test suite contains **38 unit tests, 16 integration tests, and 35 regression tests**.

Integration tests are isolated from development data. The test database configuration requires `NODE_ENV=test`, only permits database names matching `^uaway_test(_[a-z0-9_-]+)?$`, and uses Redis database index `/15`.

### Backend Tests

Run the following commands from the `backend` directory.

Run all backend tests inside Docker:

```powershell
npm run docker:test:all
```

Run unit tests only:

```powershell
npm run docker:test:unit
```

Run integration tests only:

```powershell
npm run docker:test:integration
```

Run a single integration test file inside the running backend container:

```powershell
docker compose exec -e NODE_ENV=test backend node --test test/outboxWorker.integration.test.js
```

The integration test command requires the Docker Compose services to be running.

### Frontend Checks

Run the following commands from the `frontend` directory:

```powershell
npx next typegen
npm run lint
npx tsc --noEmit
npm run build
```

Or run the complete frontend validation sequence in one command:

```powershell
npx next typegen && npm run lint && npx tsc --noEmit && npm run build
```

### Test Coverage

**Unit tests (38):**

- `authTokenVersion.test.js` - JWT signing, `tokenVersion` revocation, and blocked-user rejection.
- `domain.test.js` - ownership and RBAC checks, seat-capacity calculations, bounded pagination, and safe regular-expression escaping.
- `eventDateTime.test.js` - time parsing, Europe/Amsterdam DST conversion, invalid/nonexistent local time rejection, and midnight-crossing events.
- `eventModel.test.js` - numeric `durationMinutes` validation without the legacy `duration` field (rejecting zero, fractional, and excessive values).
- `serviceRequestSerializer.test.js` - role- and status-based filtering of client contact details.
- `serviceRequestState.test.js` - allowed and disallowed service-request state transitions.
- `orderPolicy.test.js` - `canReserve` booking cutoff checks (future active slots allowed; past/started, inactive, and missing `startsAtUtc` slots rejected).

**Integration tests (16):**

- `dispatchLock.integration.test.js` - concurrent lock acquisition, foreign-worker release protection, and expired-lock recovery.
- `outboxWorker.integration.test.js` - concurrent event claiming, stale processing recovery, missing-request handling, retry backoff, locked dispatch retry handling, and terminal failure after the maximum number of attempts.
- `serviceRequestExpiry.integration.test.js` - rejection of expired offers with `409 Conflict` and atomic acceptance of valid offers.
- `ticketOrders.integration.test.js` - transactional seat restoration, idempotent repeated rejections, and concurrent last-seat booking.

**Regression tests (35):**

- `v9-regression.test.mjs` (2) - isolated VM-module checks confirming that stale outbox cleanup does not mark a request as `FAILED` when a worker has already processed the event, and that virtual schedule occurrences preserve the schedule `timezone`.
- `v10-regression.test.mjs` (4) - checks for DST nonexistent-time isolation (`INVALID_EVENT_TIME`), consistency between `getBookingAvailability` and `canReserve` when `startsAtUtc` is missing, preserving valid `startsAtUtc` when `endsAtUtc` is absent, and booking valid virtual occurrences.
- `v11-regression.test.mjs` (4) - checks that numeric pagination limits used by `EventsPage` are accepted by the API, the archive `$or` predicate survives search filtering (`$and` composition), literal special characters like `[` in search queries do not cause HTTP 500, and virtual DST gap occurrences close booking cleanly.
- `v12-regression.test.mjs` (6) - checks that invalid durations fall back to the parent event duration, pagination splits 250 records into 100 + 100 + 50 distinct IDs, and the API rejects overlong (>80 chars) or non-string `search` values, unknown `filter` values, and reversed `from`/`to` date ranges with `400`.
- `v13-regression.test.mjs` (4) - checks that nonexistent calendar dates such as February 30 are rejected with `400`, and that explicit `from`/`to` date ranges are consistently applied to MongoDB aggregation filters for `active`, `all`, and `archived` queries.
- `v14-regression.test.mjs` (5) - checks one-sided date ranges in `gePublicActiveEvents`, 250-event pagination in `useCalendarEvents`, cache loading state, and stale response protection.
- `v15-regression.test.mjs` (3) - verifies configured `api` client `baseURL` resolution (SSR and separate frontend/API origins) and `AbortSignal` forwarding outside query params.
- `v16-regression.test.mjs` (3) - checks preservation of `ERR_CANCELED` and `ECONNABORTED` errors in the API client and presence of `retry`/`timeoutError` translations across all five locales (`uk`, `en`, `de`, `pl`, `nl`).
- `v17-regression.test.mjs` (4) - verifies that backend and frontend Dockerfiles match the Node.js version in `.nvmrc`, that the backend container has read-only access to frontend source files in `docker-compose.yml`, and that `ETIMEDOUT` errors are preserved in the API client.

**Frontend E2E tests (Playwright):**

- `e2e/calendar-pagination.spec.ts` (1) - verifies that switching months in the events calendar loads events across multiple API pages and displays an event beyond the first 100 records.
- `e2e/events-real-api.spec.ts` (2) - verifies backend `/health` (MongoDB + Redis) and live events loading from the real backend API without CORS/server errors.
- `e2e/ticket-booking.spec.ts` (1) - verifies the full ticket-booking lifecycle (reserving seats, persistence after reload, idempotent cancellation/rejection, and seat restoration) when `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` are provided.

Run locally from `frontend/`:

```bash
npx playwright test --reporter=list,html
```

To run the full booking lifecycle test:

```bash
E2E_ADMIN_EMAIL=admin@example.com E2E_ADMIN_PASSWORD=your_password npx playwright test e2e/ticket-booking.spec.ts
```

### Continuous Integration

GitHub Actions is configured in `.github/workflows/ci.yml` and runs on pushes and pull requests to `main` using **Node.js 24**.

- **Backend tests:** Provisions Redis 7 and MongoDB 7.0 as a replica set (`rs0`), installs dependencies with `npm ci`, and runs `npm run lint`, `npm run test:unit`, `npm run test:regression`, and `npm run test:integration`.
- **Frontend checks:** Installs dependencies with `npm ci`, runs Next.js type generation, ESLint, TypeScript validation, unused-code checks (`knip`), and a production build.
- **E2E (Playwright + Real Backend):** Starts MongoDB replica set, Redis, Backend (`NODE_ENV=test`), and Frontend production build, then runs the Playwright test suite with HTML report artifacts.

## Engineering Highlights

The project includes backend reliability and security mechanisms designed for concurrent, asynchronous workflows.

### Transactional Integrity

Service-request lifecycle changes and ticket reservations use conditional atomic updates and MongoDB replica-set transactions. These mechanisms help prevent conflicting state transitions and ticket overselling.

### Offer Acceptance and Expiration

Offer acceptance is centralized in `acceptOfferAtomically`. It validates the offer expiration time and rejects expired or already-processed offers with `409 Conflict` (`OFFER_ALREADY_ANSWERED_OR_EXPIRED`).

### Transactional Outbox

Service dispatch events are stored as `OutboxEvent` records before asynchronous processing. The worker supports:

- Atomic event claiming (`pending` → `processing`).
- Recovery of stale processing locks.
- Retry scheduling with exponential backoff.
- A terminal `failed` state after the configured maximum number of attempts.

### Distributed Locking

Redis-based dispatch locks prevent multiple workers from processing the same request concurrently and protect against one worker releasing another worker's lock.

### Graceful Shutdown

On `SIGTERM` / `SIGINT`, the backend stops accepting new HTTP connections, stops the Outbox polling timer, waits for active BullMQ workers and Outbox batches to finish, closes Redis and BullMQ connections, and closes MongoDB before exiting (`stop_grace_period: 30s` in `docker-compose.prod.yml`).

### Authentication and Data Protection

- JWT authentication uses `tokenVersion` to support session revocation and account-block enforcement.
- `serviceRequestSerializer` limits access to client contact details and addresses until an offer has been accepted by the assigned specialist.
- Role-based access control separates `user`, `seller`, and `admin` permissions.

## Core Workflows

### Service Request and Specialist Dispatch

1. A registered client selects a specialist or requests automatic dispatch.
2. The backend validates and stores the request together with a dispatch Outbox event.
3. Matching identifies eligible specialists using location, category, availability, and ranking criteria.
4. Redis locks and the Outbox worker coordinate reliable offer processing.
5. A specialist accepts or declines through the dashboard or a signed email action link.
6. The backend validates the offer's status and expiration before applying the state transition.
7. Client contact details become available to the assigned specialist after acceptance.
8. Unanswered or expired offers can be followed by reminders and dispatch to another candidate.

### Event Booking

1. Sellers or administrators create events and recurring schedules.
2. Scheduled dates are materialized as active event instances.
3. Clients reserve seats through a transactional booking process.
4. The backend updates capacity, calculates the total price, and creates the ticket order.

**Payment status:** The current booking flow records reservations and server-calculated totals. It does not yet include payment-provider integration, payment confirmation webhooks, automated refunds, or a payment ledger.

## API Overview

The Express API is organized into route groups under `/api`, including:

`/auth`, `/profile`, `/users`, `/specialists`, `/service-requests`, `/public/services`, `/service-categories`, `/products`, `/product-categories`, `/events`, `/event-schedules`, `/active-events`, `/orders`, `/news`, `/categories`, `/role-requests`, `/verification`, `/testimonials`, `/stats`, `/public`, and `/sitemap-data`.

## Repository Structure

```text
uaway-capstone/
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── helper/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── queues/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   └── workers/
│   ├── test/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   └── package.json
├── frontend/
│   ├── app/
│   ├── components/
│   ├── context/
│   ├── helper/
│   ├── lib/
│   ├── messages/
│   ├── e2e/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   └── package.json
├── docker-compose.yml
├── docker-compose.prod.yml
├── .nvmrc
├── .editorconfig
├── .env.example
├── .env.development.example
├── .env.production.example
└── README.md
```

## Deployment

For production, use managed or properly secured infrastructure rather than the local Docker Compose defaults.

### Production Docker Compose

To build and run the isolated `uaway-prod` stack locally in production mode (multi-stage builds, non-root `node` user, Next.js standalone output, and graceful worker shutdown with `stop_grace_period: 30s`):

1. Copy `.env.production.example` to `.env.production` and fill in your secrets (do not commit `.env.production`).
2. Start the stack:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up --build -d
```

3. Verify container health and readiness endpoints:

```bash
docker compose -f docker-compose.prod.yml ps
curl [http://127.0.0.1:3030/health](http://127.0.0.1:3030/health)
curl -i [http://127.0.0.1:3000/api/ready](http://127.0.0.1:3000/api/ready)
```

4. Stop the stack:

```bash
docker compose -f docker-compose.prod.yml down
```

### Backend

1. Provision MongoDB as a replica set and Redis with access control, backups, and monitoring.
2. Configure production secrets and service credentials through the deployment platform's secret manager.
3. Set `NODE_ENV=production` and configure the production `MONGODB_URI`, `REDIS_URL`, SMTP, Cloudinary, and Gemini variables as required.
4. Configure allowed origins in `backend/src/index.js` and set `FRONTEND_URL`.
5. Install dependencies and run the test suite:

```bash
cd backend
npm ci
npm run test:all
```

6. Start the API as a long-running process on `PORT=3030`:

```bash
npm start
```

Run without the `VERCEL=1` environment setting. Start with a single API replica when `ENABLE_WORKER=true`, because the current process also contains the scheduled-job functionality.

### Frontend

Configure the public HTTPS URLs and a server-accessible `INTERNAL_API_URL` that includes `/api` before building.

```bash
cd frontend
npm ci
npx next typegen
npm run lint
npx tsc --noEmit
npm run build
npm start
```

The frontend starts on port `3000` by default and should be placed behind an HTTPS reverse proxy.

Before production release, run smoke tests against staging and verify authentication, email delivery, service dispatch, and ticket booking. When rolling back, keep the frontend and backend on a compatible release pair and preserve newly created booking records.

## Business Model

UAWay combines two value propositions:

1. **Community utility:** Multilingual news, events, useful products, and local information for Ukrainians in the Netherlands.
2. **Local-services marketplace:** Connecting residents with local specialists and helping providers receive relevant customer requests.

Potential monetization approaches to validate include:

- Subscriptions for verified provider profiles and lead management.
- Pay-per-qualified-lead or paid contact unlocking.
- Commission on completed and confirmed service bookings.
- Clearly labelled promoted profiles and featured placements.
- Paid business tools such as analytics and advanced request management.

## Roadmap

### Near Term

- Improve ticket-order details, including optional customer phone numbers and easier selection of event dates.
- Recalculate booking totals on the server whenever seat quantities are changed.
- Add formal API documentation and frontend component and end-to-end tests.

### Mid Term

- Integrate an online payment provider such as Mollie or Stripe, including idempotent webhook handling, refunds, and an auditable transaction ledger.
- Add real-time notifications for dispatch offers and order updates, with potential in-app communication between clients and specialists.
- Separate scheduled and background workers from the API service to support horizontal scaling, structured logging, and metrics.

### Long Term

- Expand the marketplace to other European countries.
- Add provider analytics, customer relationship management features, team accounts, and invoicing tools for Dutch self-employed professionals.
- Develop a dedicated mobile application or progressive web app for core marketplace and ticketing workflows.

## Project Status

UAWay is a full-stack capstone project with implemented marketplace workflows, transactional booking logic, automated dispatch processing, multilingual frontend support, and automated backend/frontend checks. Online payments, expanded real-time communication, and further operational scaling remain planned improvements.
