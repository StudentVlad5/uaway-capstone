# UAWay — Ukrainians in the Netherlands

UAWay is a multilingual web platform intended to help Ukrainians living in the Netherlands discover local services, specialists, products, community events, and useful news. It also provides account and profile management for users and service providers.

> **Project status:** The repository contains a substantial feature set and a working-looking marketplace workflow, but the code has not been fully verified end-to-end. Several production-readiness and security issues listed in `CODE_REVIEW.md` should be resolved before accepting real users, personal data, bookings, or payments.

## Product scope

The current implementation combines several product areas:

- **Specialist directory:** public specialist/company profiles, categories, locations, languages, ratings, favorites, and profile management.
- **Service-request marketplace:** clients can submit a request directly to a selected specialist or use automatic dispatch. Matching considers location, category, availability, budget/urgency and specialist metrics. Offers are sent by email, with reminders and timeout-based cascading to another candidate.
- **Products catalogue:** sellers can publish and manage product listings.
- **Events:** event publishing, recurring schedules, event instances, and seat reservations.
- **News and categories:** multilingual news publishing and browsing.
- **Accounts and administration:** registration, login, email verification, roles, profile editing, moderation, role requests, and administration screens.
- **Internationalization:** frontend message files currently exist for Ukrainian, English, Dutch, German, and Polish.

The codebase currently represents a **community portal plus a local-services marketplace**, rather than a single narrowly scoped product.

## Technology stack

### Frontend

- Next.js App Router
- React 19
- TypeScript
- `next-intl` for localization
- Axios for API communication
- Tailwind CSS 4
- React Hook Form
- Radix UI components
- Framer Motion and Swiper

### Backend

- Node.js (ES modules)
- Express 5
- MongoDB with Mongoose
- Redis with ioredis
- BullMQ for background dispatch and moderation jobs
- JWT authentication and bcrypt password hashing
- Cloudinary for image storage
- Nodemailer for email delivery
- `node-cron` for scheduled event archival
- Gemini-based AI moderation helper

## Repository layout

```text
uaway-capstone-main/
├── backend/
│   ├── src/
│   │   ├── config/          # Mongo/Redis-related integrations, mail, Cloudinary, moderation config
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
└── README.md
```

## Local development

### Prerequisites

- Node.js 20 or later
- npm
- Docker and Docker Compose
- A MongoDB replica set for transaction-based booking flows
- Redis
- Mailpit (provided by Docker Compose)
- Cloudinary and an email provider for features that require external services
- A Gemini API key if AI moderation is enabled

### Environment variables

Create a root `.env` file. Do not commit real credentials. The application reads the following variables in different modules:

| Variable | Purpose |
|---|---|
| `PORT` | Backend HTTP port. Use `3030` with the supplied Compose port mapping. |
| `STATUS` | Runtime mode used by logging and mail configuration. |
| `MONGODB_URI` | MongoDB connection string. |
| `REDIS_URL` | Redis connection string. |
| `SECRET_KEY` | JWT signing and verification secret for user authentication. |
| `JWT_SECRET` | JWT secret used by service-offer magic links. |
| `FRONTEND_URL` | Frontend base URL used by notification links, where configured. |
| `NEXT_PUBLIC_API_URL` | Browser-side API base URL, including `/api`. |
| `INTERNAL_API_URL` | Server-side frontend API base URL, including `/api`. |
| `NEXT_PUBLIC_SITE_URL` | Public canonical site URL. |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret. |
| `SMTP_HOST` | SMTP host; use `mailpit` inside Compose for local development. |
| `SMTP_PORT` | SMTP port; Mailpit uses `1025`. |
| `EMAIL_SEND` | Production SMTP username/address. |
| `EMAIL_PASSWORD` | Production SMTP password. |
| `GEMINI_API_KEY` | Gemini API key for AI moderation. |
| `GEMINI_MODEL` | Gemini model identifier. |

Example local values (replace placeholders; do not use these as production secrets):

```dotenv
STATUS=development
PORT=3030

MONGODB_URI=mongodb://mongo:27017/uaway?replicaSet=rs0
REDIS_URL=redis://redis:6379

SECRET_KEY=replace-with-a-long-random-auth-secret
JWT_SECRET=replace-with-a-different-long-random-offer-secret

NEXT_PUBLIC_API_URL=http://localhost:3030/api
INTERNAL_API_URL=http://backend:3030/api
NEXT_PUBLIC_SITE_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000

SMTP_HOST=mailpit
SMTP_PORT=1025
EMAIL_SEND=
EMAIL_PASSWORD=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

GEMINI_API_KEY=
GEMINI_MODEL=
```

The application currently contains fallback JWT secrets in source code. Those fallbacks must be removed and the server should refuse to start if required secrets are absent. The values above are placeholders only.

### Start infrastructure

```bash
docker compose up --build
```

The supplied Compose file starts MongoDB, Redis, Mailpit, backend, and frontend. Mailpit's web interface is available at `http://localhost:8025`.

**MongoDB replica set note:** the Compose file starts `mongod` with `--replSet rs0`, but does not initialize the replica set. Transaction-based event booking requires a replica set. Initialize it once (or add a dedicated one-shot init service) before testing transactions:

```javascript
rs.initiate()
```

Run that command in `mongosh` connected to the MongoDB container, then verify with `rs.status()`.

**Port note:** the backend currently defaults to port `4000`, while Compose maps `3030:3030` and both Dockerfiles expose `3030`. Set `PORT=3030` in `.env`, or standardize the application and Compose configuration on another single port.

### Run without Docker

Start MongoDB and Redis separately, configure `.env` for their local addresses, then run:

```bash
# Terminal 1
cd backend
npm install
npm run dev

# Terminal 2
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:3000`  
Backend API: `http://localhost:3030/api` when `PORT=3030` is configured.

## Main workflows

### Client service request

1. A registered client selects a specialist or chooses automatic dispatch.
2. The client submits a service request with category, description, contact details, location, urgency, and optional budget/attachments.
3. The backend checks the client's account status and request data.
4. Matching finds eligible specialists using geospatial distance and matching/risk metrics.
5. The dispatch queue sends an offer to one specialist.
6. A specialist accepts or declines through the cabinet or a signed email action link.
7. A reminder and expiry job manage unanswered offers; the system can cascade to the next candidate.
8. The client and specialist proceed with the service; completion and review data update marketplace metrics.

### Event booking

1. Sellers/admins create events and schedules.
2. Schedule dates can be materialized as active event instances.
3. A client creates an order for a number of seats.
4. The backend updates booking/vacancy counters and creates an order in a MongoDB transaction.

The current order model records a booking and total price, but repository code does not show integration with a payment provider, payment confirmation webhook, refunds, or a payment ledger. Do not describe this as online payment processing until that lifecycle is implemented and tested.

## API overview

The backend exposes route groups under `/api`, including:

- `/auth`
- `/profile`
- `/users`
- `/specialists`
- `/service-requests`
- `/services`
- `/service-categories`
- `/products`
- `/product-categories`
- `/events`
- `/event-schedules`
- `/active-events`
- `/orders`
- `/news`
- `/categories`
- `/role-requests`
- `/verification`
- `/testimonials`
- `/stats`
- `/public`
- `/sitemap-data`

For exact request and response contracts, inspect the route and controller files. A formal OpenAPI specification and automated API tests are not currently included.

## Product and business model

The current product has two connected value propositions:

1. **Community utility:** news, events, useful products, and multilingual information for Ukrainians in the Netherlands.
2. **Local-services marketplace:** help clients find and contact local specialists and help specialists receive qualified local requests.

Potential monetization models to validate (not yet implemented as a complete billing system):

- Provider subscription for a verified business profile and lead management.
- Pay-per-qualified-lead or paid contact unlock.
- Commission on completed and confirmed service bookings.
- Featured placement or promoted profiles, clearly labeled as advertising.
- Paid business tools such as analytics, team profiles, and request management.

For an initial commercial MVP, choose one primary revenue model and test willingness to pay with a small group of providers. Avoid building all monetization options before measuring demand, repeat usage, lead conversion, and provider retention.

## Quality, security, and production readiness

See [`CODE_REVIEW.md`](./CODE_REVIEW.md) for a static review of architecture, security, functional gaps, performance, and a prioritized remediation plan.

Important: the repository was inspected statically. No end-to-end test suite, load test, security test, production deployment check, or complete local run was performed as part of this review. A successful build or working UI alone would not prove the marketplace lifecycle is reliable.
