# UAWay — Ukrainians in the Netherlands

## Швидкий старт

UAWay допомагає українцям у Нідерландах знайти місцевих фахівців, надіслати заявку й забронювати місце на події рідною мовою. Організатори ведуть розклад і замовлення, а постачальники послуг отримують прямі заявки або пропозиції за місцем і категорією. Платформа також об’єднує товари та новини п’ятьма мовами.

**Стан** — перед запуском із реальними даними виконайте [план перевірки й міграції](CODE_REVIEW.md). Зміни API обмежують загальне читання замовлень адміністраторами. Організатор користується `/api/orders/organizer`. Для нових подій власником стає автор створення. Суму обчислює API.

### Docker Compose v2 для розробки

У корені проєкту виконайте в PowerShell з Node.js 22 або 24. Створюйте файл лише для нового середовища.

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

Дочекайтесь `mongo=up`, `redis=up`. Інтерфейс відкривається на http://localhost:3000, пошта Mailpit на http://localhost:8025. Якщо API не готовий, виконайте `docker compose logs mongo backend` та `docker compose exec mongo mongosh --quiet --eval "rs.status().myState"`. Очікується 1 (PRIMARY). Healthcheck сам запускає rs0. Зупинка через `docker compose down` зберігає томи.

[.env.example](.env.example) містить адреси для Compose. SECRET_KEY підписує вхід, JWT_SECRET — пропозиції. Тримайте їх різними. SMTP_HOST/PORT використовує основна пошта, EMAIL_HOST/PORT — модерація. Для Mailpit залиште EMAIL_PASSWORD порожнім. Для завантажень заповніть обидва набори CLOUDINARY_NAME/KEY/SECRET і CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET однаковими даними відповідного акаунта. Для AI-модерації задайте GEMINI_API_KEY і GEMINI_MODEL. ENABLE_WORKER=false вимикає запуск обробників черг у процесі API. Клієнту передавайте тільки URL, без секретів.

### Локальні процеси без контейнерів застосунку

Запустіть `docker compose up -d mongo redis mailpit`. Скопіюйте кореневий .env у backend/.env і замініть MONGODB_URI на `mongodb://127.0.0.1:27017/uaway?replicaSet=rs0&directConnection=true`, REDIS_URL на `redis://127.0.0.1:6379`, обидва поштові хости на 127.0.0.1. У frontend/.env.local додайте лише два NEXT_PUBLIC_* з прикладу і INTERNAL_API_URL=http://localhost:3030/api.

У двох терміналах перейдіть відповідно в backend і frontend. У кожному виконайте `npm ci`, потім `npm run dev`. Обидві папки мають власний package-lock.json. Тести backend/test запускаються також через `cd backend` і `node --test` без встановлення пакетів для поточних unit-тестів. Для frontend виконайте `npm run lint`, `npx tsc --noEmit`, `npm run build`. Окремого frontend test-скрипта поки немає.

### Деплой

1. Підготуйте приватні MongoDB replica set і Redis із контролем доступу, резервну копію, SMTP і сховище медіа. Перевірте старі дані за CODE_REVIEW.md. Використовуйте секрети середовища виконання, NODE_ENV=production та HTTPS. Звірте origin у backend/src/index.js і FRONTEND_URL.
2. У backend виконайте `npm ci`, `npm test`, запустіть `npm start` як довготривалий процес на PORT=3030 без VERCEL=1. Почніть з однієї репліки з ENABLE_WORKER=true через вбудований cron. Перевірте /health і доставку тестового листа.
3. Для frontend перед збіркою встановіть публічні HTTPS URL і доступний серверу INTERNAL_API_URL з /api. Після перевірок вище запустіть `npm start` на 3000 за reverse proxy. Dockerfiles у репозиторії запускають dev-сервери.
4. Пройдіть smoke-тести на staging. У разі регресії поверніть попередню сумісну пару збірок, залишаючи загальні GET замовлень закритими на proxy. Не відкочуйте нові бронювання разом із кодом.



UAWay is a multilingual web platform intended to help Ukrainians living in the Netherlands discover local services, specialists, products, community events, and useful news. It also provides account and profile management for users and service providers.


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
- `/public/services`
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

