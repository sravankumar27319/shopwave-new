# 🛍️ ShopWave — Full-Stack E-Commerce Platform

ShopWave is a full-stack fashion and lifestyle e-commerce application built with **React, Node.js, Express 5, TypeScript, Prisma ORM, and PostgreSQL**.

The project is architected with an independent frontend and backend, supporting **Vercel** (including serverless backend support), **Render**, **Docker**, and **Neon PostgreSQL**. It includes a complete customer storefront, an admin management portal, **Razorpay** + mock payment integration, concurrency-safe inventory reservations, **Cloudinary** image management, and **Nodemailer** transactional emails.

## 🌐 Live Application

* **Frontend:** https://shopwave-new.vercel.app/
* **GitHub Repository:** https://github.com/sravankumar27319/shopwave-new

---

# ✨ Features

## 👤 Authentication & Security

* User registration and login with email and password
* Email verification flow (`/verify-email`) with welcome verification emails
* Password hashing using `bcryptjs`
* Short-lived JWT access tokens + refresh-token rotation
* Refresh tokens stored in HTTP-only cookies (with `SameSite=None` support for cross-origin deployments)
* Customer and Admin role-based access control (`CUSTOMER` / `ADMIN`)
* Account suspension support (`isSuspended`, `suspendedReason`)
* Protected frontend routes (`ProtectedRoute`) and backend auth/role middleware
* Security hardening with `helmet`, `cors` (multi-origin support), `express-rate-limit` (per-route limiters for auth, checkout/payments, and catalog), and `zod` input validation

## 🛒 Customer Storefront

* Dynamic homepage driven by `HomepageSection` configuration (`/api/homepage`)
* Product catalog with category filtering, search, sorting, ratings, reviews, badges, colors, sizes, and SKU metadata
* Product detail pages with multi-image galleries and customer reviews
* Persistent shopping cart and wishlist backed by PostgreSQL
* Saved shipping addresses management (`/api/addresses`)
* End-to-end checkout with idempotency keys, shipping/tax calculation, and timed stock reservations (`StockReservation`)
* Order history (`/orders`, `/orders/:id`), status timeline (`OrderStatusHistory`), tracking details, cancellation, and return requests
* Dedicated payment outcome pages: Order Success, Payment Pending, and Payment Failed

## 🛠️ Admin Portal (`/admin`)

* **Dashboard** (`/admin`) — Store overview and key metrics
* **Products** (`/admin/products`) — Create, edit, and manage products with Cloudinary image uploads (`multer` + `cloudinary`)
* **Categories** (`/admin/categories`) — Manage product categories and ordering
* **Inventory** (`/admin/inventory`) — Stock levels, low-stock thresholds, reservations, and `InventoryMovement` audit history
* **Orders** (`/admin/orders`) — Order lifecycle management (`PENDING` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `DELIVERED`, cancellations, returns, tracking numbers)
* **Payments** (`/admin/payments`) — Payment records and refund / partial-refund management
* **Customers** (`/admin/customers`) — Customer directory and account suspension controls
* **Homepage** (`/admin/homepage`) — Manage dynamic storefront banners and sections
* **Analytics** (`/admin/analytics`) — Store performance and sales analytics
* **Logs** (`/admin/logs`) — Immutable `AdminActivityLog` audit trail

---

# 💳 Payment Architecture

ShopWave supports **Razorpay** for live/test payments and a **Mock Payment Provider** for local development (disabled automatically in `production`).

* **Provider Selection:** Configured via `PAYMENT_PROVIDER` (`razorpay` or `mock`), with automatic Razorpay selection when Razorpay keys are configured.
* **Webhook Verification:** Raw request bodies are captured for cryptographic webhook signature verification, with idempotent event deduplication via the `WebhookEvent` table.

```text
Customer
   │
   ▼
Checkout (Idempotency Key + Stock Reservation)
   │
   ▼
Order Created (PENDING)
   │
   ▼
Payment Service ──▶ Razorpay / Mock Provider
   │
   ├──▶ Payment Verified / Webhook ──▶ Confirm Reservation ──▶ Order CONFIRMED + Email
   └──▶ Payment Failed / Expired  ──▶ Release Reservation ──▶ Order CANCELLED + Email
```

---

# 📧 Transactional Email Service

The backend includes a **Nodemailer** transactional email service (`EMAIL_PROVIDER=smtp` or `mock`) backed by an `EmailNotification` tracking table for delivery status and retries.

Supported email templates (`backend/src/email/templates/`):

* **Welcome & Email Verification** (`welcome-verification.ts`)
* **Order Confirmation** (`order-confirmation.ts`)
* **Payment Success / Pending / Failed** (`payment-success.ts`, `payment-pending.ts`, `payment-failed.ts`)
* **Order Status Updates** (`order-status.ts`)
* **Order Cancelled & Refund Notifications** (`order-cancelled.ts`, `refund.ts`)

Sensitive information such as passwords, JWT tokens, and card/CVV details is never included in emails.

---

# 🏗️ System Architecture

```text
                    ┌───────────────────────┐
                    │       GitHub          │
                    │    shopwave-new       │
                    └───────────┬───────────┘
                                │
                ┌───────────────┴────────────────┐
                │                                │
                ▼                                ▼
       ┌─────────────────┐             ┌─────────────────┐
       │     Vercel      │             │ Vercel / Render │
       │    Frontend     │────────────▶│  Backend API    │
       │  React + Vite   │  REST API   │ Express 5 + TS  │
       └─────────────────┘             └────────┬────────┘
                                                │
                 ┌──────────────────────────────┼──────────────────────────────┐
                 ▼                              ▼                              ▼
       ┌─────────────────┐            ┌─────────────────┐            ┌─────────────────┐
       │  Neon PostgreSQL │           │    Razorpay     │            │   Cloudinary    │
       │  + Prisma ORM   │            │    Payments     │            │  Image Storage  │
       └─────────────────┘            └─────────────────┘            └─────────────────┘
                                                │
                                                ▼
                                      ┌─────────────────┐
                                      │  SMTP Provider  │
                                      │  (Nodemailer)   │
                                      └─────────────────┘
```

---

# 🧰 Tech Stack

## Frontend

| Technology            | Purpose                                  |
| --------------------- | ---------------------------------------- |
| React 18              | User interface                           |
| Vite 5                | Development server and production build  |
| Tailwind CSS v4       | Utility-first styling                    |
| React Router v6       | Client-side routing                      |
| TanStack React Query  | Server state caching and synchronization |
| Lucide React          | Icon library                             |
| Context API           | Auth, cart, and wishlist state           |

## Backend

| Technology         | Purpose                                     |
| ------------------ | ------------------------------------------- |
| Node.js            | Backend runtime                             |
| Express 5          | REST API framework                          |
| TypeScript         | Type-safe backend development               |
| Prisma ORM v7      | Type-safe database access (`@prisma/adapter-pg`) |
| Zod v4             | Request and payload validation              |
| JWT & bcryptjs     | Authentication and password hashing         |
| Helmet & RateLimit | Security headers and API rate limiting      |
| Multer & Cloudinary| Image upload and cloud media hosting        |
| Nodemailer         | Transactional SMTP email delivery           |

## Database & Infrastructure

| Platform / Tool | Responsibility                          |
| --------------- | --------------------------------------- |
| PostgreSQL      | Relational database                     |
| Neon            | Hosted serverless PostgreSQL            |
| Prisma Migrate  | Schema migrations and seeding           |
| Vercel          | Frontend & serverless backend hosting   |
| Render          | Traditional Node backend hosting        |
| Docker Compose  | Containerized local/production setup    |

---

# 🗄️ Database Design

The PostgreSQL schema (`backend/prisma/schema.prisma`) models the full e-commerce lifecycle:

* **Users & Auth:** `User`, `RefreshToken`, `Address`
* **Catalog:** `Category`, `Product`, `ProductImage`, `Review`, `HomepageSection`
* **Shopping:** `Cart`, `CartItem`, `Wishlist`, `WishlistItem`
* **Inventory:** `Inventory`, `StockReservation`, `InventoryMovement`
* **Orders & Payments:** `Order`, `OrderItem`, `OrderStatusHistory`, `Payment`, `WebhookEvent`
* **Operations:** `EmailNotification`, `AdminActivityLog`

Prisma migrations are stored in `backend/prisma/migrations/` and applied in production with:

```bash
npx prisma migrate deploy
```

---

# 📁 Project Structure

```text
shopwave-main/
│
├── backend/
│   ├── api/
│   │   └── index.js                # Vercel serverless entrypoint
│   ├── prisma/
│   │   ├── migrations/             # Database migrations
│   │   ├── schema.prisma           # Prisma schema
│   │   └── seed.ts                 # Database seed script
│   ├── src/
│   │   ├── config/                 # Environment & Prisma configuration
│   │   ├── controllers/            # Route handlers
│   │   ├── email/                  # Nodemailer service & HTML templates
│   │   ├── middleware/             # Auth, role, error, and context middleware
│   │   ├── payments/               # Razorpay & mock payment providers
│   │   ├── routes/                 # Express API route definitions
│   │   ├── scripts/                # Utility scripts (email test, Cloudinary migration)
│   │   ├── services/               # Business logic (inventory, orders, etc.)
│   │   ├── tests/                  # Concurrency and integration tests
│   │   ├── utils/                  # Logger, AppError, helpers
│   │   ├── validators/             # Zod schemas
│   │   ├── app.ts                  # Express app setup
│   │   └── server.ts               # HTTP server entrypoint
│   ├── load-tests/                 # k6 load-testing suite
│   ├── Dockerfile
│   ├── package.json
│   ├── prisma7.config.ts
│   ├── tsconfig.json
│   └── vercel.json
│
├── frontend/
│   ├── src/
│   │   ├── api/                    # API client modules
│   │   ├── components/             # Reusable UI & layout components
│   │   ├── context/                # AuthContext, ShopContext
│   │   ├── data/                   # Static/fallback data
│   │   ├── hooks/                  # Custom React hooks
│   │   ├── pages/                  # Storefront & /admin pages
│   │   ├── App.jsx                 # Router and shell
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
│
├── performance-tests/              # Smoke, load, stress, and spike tests
├── docker-compose.yml              # Multi-container backend + frontend setup
└── README.md
```

---

# 🌍 Environment Variables

## Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000
```

For production:

```env
VITE_API_URL=<BACKEND_API_URL>
```

## Backend (`backend/.env`)

See [`backend/.env.example`](backend/.env.example) for a complete template:

```env
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

DATABASE_URL=<NEON_POSTGRESQL_URL>

JWT_ACCESS_SECRET=<ACCESS_TOKEN_SECRET>
JWT_REFRESH_SECRET=<REFRESH_TOKEN_SECRET>
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d

# Payments (mock or razorpay)
PAYMENT_PROVIDER=mock
PAYMENT_WEBHOOK_SECRET=<WEBHOOK_SIGNING_SECRET>
PAYMENT_MOCK_SECRET=<MOCK_SECRET>
RAZORPAY_KEY_ID=<RAZORPAY_KEY_ID>
RAZORPAY_KEY_SECRET=<RAZORPAY_KEY_SECRET>
RAZORPAY_WEBHOOK_SECRET=<RAZORPAY_WEBHOOK_SECRET>

# Email (smtp or mock)
EMAIL_PROVIDER=smtp
EMAIL_FROM=ShopWave <your-email@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<SMTP_USER>
SMTP_PASSWORD=<SMTP_PASSWORD>
SMTP_SECURE=false

# Cloudinary Image Storage
CLOUDINARY_CLOUD_NAME=<CLOUD_NAME>
CLOUDINARY_API_KEY=<API_KEY>
CLOUDINARY_API_SECRET=<API_SECRET>

# Inventory & Reservations (optional defaults)
LOW_STOCK_THRESHOLD_DEFAULT=5
LIMITED_STOCK_THRESHOLD_DEFAULT=10
RESERVATION_TTL_MINUTES=15
```

> **Note:** Never commit real secrets, API keys, or `.env` files to GitHub.

---

# 🚀 Running the Project Locally

## Prerequisites

* Node.js (v18+ recommended)
* npm
* Git
* PostgreSQL or a Neon PostgreSQL database
* Docker (optional, for containerized execution)

## 1. Clone the repository

```bash
git clone https://github.com/sravankumar27319/shopwave-new.git
cd shopwave-new
```

## 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env   # Update with your DATABASE_URL and secrets
npx prisma generate
npx prisma migrate dev
npm run seed           # Optional: seed initial catalog data
npm run dev
```

The backend runs locally on `http://localhost:5000` (health check at `GET /api/health` and `GET /health`).

## 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

## 4. Running with Docker Compose

Ensure `backend/.env` is configured, then from the repository root:

```bash
docker compose up --build
```

* Backend API: `http://localhost:5000`
* Frontend: `http://localhost:8080`

---

# 🧪 Testing & Utility Scripts

Backend scripts (`cd backend`):

| Script                     | Description                                      |
| -------------------------- | ------------------------------------------------ |
| `npm run test:inventory`   | Runs inventory concurrency test (`inventory-concurrency.test.ts`) |
| `npm run test:email`       | Sends a test email using current SMTP config     |
| `npm run seed`             | Seeds database via `prisma/seed.ts`              |
| `npm run migrate:images`   | Migrates product images to Cloudinary            |

Performance & load tests are located in `performance-tests/` (smoke, load, stress, spike tests, and Node benchmark) and `backend/load-tests/` (k6 scenarios).

---

# 🏭 Production Deployment

## Frontend — Vercel

* **Root Directory:** `frontend`
* **Framework Preset:** Vite
* **Build Command:** `npm run build`
* **Output Directory:** `dist`
* **Environment Variable:** `VITE_API_URL=<BACKEND_API_URL>`

## Backend — Vercel Serverless or Render

* **Vercel:** Configured via `backend/vercel.json` and `backend/api/index.js` (`vercel-build` runs `prisma generate && tsc`).
* **Render:**
  * **Root Directory:** `backend`
  * **Build Command:** `npm install && npx prisma generate && npx prisma migrate deploy && npm run build`
  * **Start Command:** `npm start`

---

# 📌 Current Project Status

| Area                          | Status         |
| ----------------------------- | -------------- |
| Storefront UI (React + Vite)  | ✅ Completed   |
| Admin Portal (`/admin/*`)     | ✅ Completed   |
| JWT + Refresh Token Auth      | ✅ Implemented |
| Email Verification Flow       | ✅ Implemented |
| Express 5 + TypeScript API    | ✅ Implemented |
| Prisma ORM + Neon PostgreSQL  | ✅ Connected   |
| Inventory & Stock Reservations| ✅ Implemented |
| Razorpay + Mock Payments      | ✅ Implemented |
| Webhook Signature Verification| ✅ Implemented |
| Transactional SMTP Emails     | ✅ Implemented |
| Cloudinary Image Uploads      | ✅ Implemented |
| Docker & Vercel Serverless    | ✅ Configured  |
| GitHub Actions CI & Docker    | ✅ Configured  |
| Load & Concurrency Tests      | ✅ Included    |

---

# 🔄 GitHub Actions CI/CD

ShopWave uses **GitHub Actions** with separated CI and Docker build workflows:

* **CI Pipeline (`.github/workflows/ci.yml`):** Runs on pushes to `main` / `development` and pull requests to `main` — validates frontend build & audit, backend TypeScript build, Prisma migrations & inventory concurrency tests against a `postgres:16-alpine` service container, Razorpay unit tests, and `docker-compose.yml` syntax.
* **Docker Build Pipeline (`.github/workflows/docker-build.yml`):** Builds `backend` and `frontend` multi-stage Docker images in parallel using Buildx + GitHub Actions cache, tagging images with `${{ github.sha }}` (and `:latest` on `main` pushes).

See [docs/CI_CD_GUIDE.md](docs/CI_CD_GUIDE.md) for full architecture, secrets setup, monitoring, and troubleshooting.

---

# 👨‍💻 Author

**Sravan Kumar**

GitHub: https://github.com/sravankumar27319

---

# 📄 License

This project is intended for learning, portfolio, and demonstration purposes.
