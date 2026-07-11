#  E-Commerce API

A production-ready, role-based-access-controlled e-commerce backend built with **Node.js, Express, Prisma, and PostgreSQL**. This system covers the full storefront lifecycle—from authentication and catalog management to cart, checkout, payments, delivery tracking, and a runtime-configurable RBAC system—distributed across 11 modular features.

 **Full Documentation:**
* [**ARCHITECTURE.md**](./ARCHITECTURE.md) — System design, design patterns, DSA rationale, and complete function reference.
* [**API.md**](./API.md) — Complete endpoint reference with request/response examples.

---

##  Table of Contents
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Available Scripts](#-available-scripts)
- [Default Seeded Accounts](#-default-seeded-accounts)
- [API Overview](#-api-overview)
- [License](#-license)

---

##  Features

* **Authentication:** JWT access/refresh tokens, logout-everywhere via token revocation, email verification, password reset, and rate-limited login/register.
* **Role-Based Access Control (RBAC):** Normalized Role/UserRole/RolePermission model, editable at runtime, featuring a rank-based staff hierarchy.
* **Catalog Management:** Nested category trees (unlimited depth) and products with multi-variant support (size, color, SKU, stock, price).
* **Cart System:** Atomic stock reservation, live price-change detection, and abandoned-cart cleanup.
* **Order Processing:** Finite-state-machine (FSM) driven status lifecycle with automatic tax and shipping calculations.
* **Payments:** Pluggable payment provider architecture (includes a mock provider, ready for real gateway integration).
* **Delivery Tracking:** Staff-managed shipment statuses synced directly to the order status.
* **Dynamic Settings:** Runtime-editable system configurations (e.g., tax rates, shipping costs).
* **High-Performance Caching:** In-memory TTL caching for permissions, category trees, product lookups, and settings.
* **Enterprise Security:** IDOR-safe ownership checks, soft deletes throughout the database, and centralized error handling.

---

##  Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js (≥ v18) |
| **Web Framework** | Express 4 |
| **Database** | PostgreSQL (≥ v14) |
| **ORM** | Prisma 5 (with `@prisma/adapter-pg`) |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| **Validation** | Zod |
| **Rate Limiting** | `express-rate-limit` |

---

##  Project Structure

```text
prisma/               # Database schema and seed script
src/
├── app.js            # Express application setup
├── server.js         # Server entry point
└── app/
    ├── config/       # Database connections and environment setup
    ├── constants/    # Role and permission seed definitions
    ├── utils/        # Shared helpers (caching, JWT, errors)
    ├── middlewares/  # Auth, RBAC, validation, rate limiting, error handling
    ├── modules/      # 11 feature modules (validation → service → controller → routes)
    └── routes/       # Central route mounting (/api/v1)
```

**Prerequisites**
Ensure you have the following installed before proceeding:
->Node.js v18+ (includes npm)
->PostgreSQL v14+ (or Docker Desktop for containerized DB)
->Git
->A terminal (PowerShell, Command Prompt, or bash)

**Getting Started**
1. Clone the repository
Bash
git clone <your-repository-url>
cd <project-folder-name>

2. Install dependencies
Bash
npm install

3. Set up PostgreSQL
 Local Install: Create a database using pgAdmin or psql:

SQL
psql -U postgres
CREATE DATABASE ecommerce;
\q

4. Configure Environment Variables
Copy the example file:

Bash
cp .env.example 
Update .env with your database URL and generate secure secrets. You can generate strong random secrets using:

Bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

5. Run Database Migrations
Bash
npx prisma migrate dev --name init

6. Seed the Database
Bash
npm run seed
This populates default roles, test accounts, sample categories, products, and system settings.

7. Start the Server
Bash
npm run dev
You should see:

Plaintext
 Server running on http://localhost:3030
Verify the server is running by hitting the health check:

Bash
curl http://localhost:3030/health


**Environment Variable**

| Variable                  | Required | Default                 | Purpose                                              |
| ------------------------- | :------: | ----------------------- | ---------------------------------------------------- |
| `DATABASE_URL`            | Yes      | —                       | PostgreSQL connection string                         |
| `PORT`                    | No       | `3030`                  | HTTP port                                            |
| `JWT_ACCESS_SECRET`       | Yes      | —                       | Signs access tokens                                  |
| `JWT_REFRESH_SECRET`      | Yes      | —                       | Signs refresh tokens                                 |
| `JWT_ACCESS_EXPIRY`       | No       | `15m`                   | Access token lifetime                                |
| `JWT_REFRESH_EXPIRY`      | No       | `7d`                    | Refresh token lifetime                               |
| `AUTH_RATE_LIMIT_MAX`     | No       | `10`                    | Maximum login/register attempts per IP per 15 min    |
| `APP_BASE_URL`            | No       | `http://localhost:3030` | Base URL for verification/reset email links          |
| `PERMISSION_CACHE_TTL_MS` | No       | `60000`                 | Role permission cache lifetime (milliseconds)         |
| `CATEGORY_CACHE_TTL_MS`   | No       | `300000`                | Category tree cache lifetime (milliseconds)           |
| `PRODUCT_CACHE_TTL_MS`    | No       | `30000`                 | Product detail cache lifetime (milliseconds)          |
| `SETTINGS_CACHE_TTL_MS`   | No       | `300000`                | System settings cache lifetime (milliseconds)         |
| `CART_EXPIRY_DAYS`        | No       | `30`                    | Inactive cart expiration duration (days)             |
| `CART_SWEEP_INTERVAL_MS`  | No       | `3600000`               | Frequency for cleaning expired carts (milliseconds)  |


 ## Available Scripts

| Command                       | Purpose                                                  |
| ----------------------------- | -------------------------------------------------------- |
| `npm run dev`                 | Start the development server with auto-restart (Nodemon) |
| `npm start`                   | Start the server in production mode                      |
| `npx prisma db seed`          | Run the database seed script                             |
| `npx prisma generate`         | Regenerate the Prisma Client after schema changes        |
| `npx prisma migrate dev`      | Create and apply a new database migration                |
| `npx prisma studio`           | Open Prisma Studio (visual database browser)             |


## Seeded Accounts

| Role       | Email                    | Notes                                              |
| ---------- | ------------------------ | -------------------------------------------------- |
| Owner      | `owner@ecommerce.com`    | Full system access.                                |
| Admin      | `admin@ecommerce.com`    | Broad access; cannot manage Owner staff.           |
| Manager    | `manager@ecommerce.com`  | Manages catalog, orders, and deliveries.           |
| Staff      | `staff@ecommerce.com`    | Standard fulfillment-level access.                 |
| Support    | `support@ecommerce.com`  | Read-mostly access for customer support.           |
| Customer   | `customer@test.com`      | Standard storefront account.                       |

## API Overview

**Base URL:** `http://localhost:3030/api/v1`

> **Note:** All protected endpoints require the following header:
>
> ```http
> Authorization: Bearer <accessToken>
> ```

| Module       | Base Path      | Public Endpoints                          |
| ------------ | -------------- | ----------------------------------------- |
| Auth         | `/auth`        | Register, Login, Refresh Token, Verify Email, Forgot Password, Reset Password |
| Users        | `/users`       | None                                      |
| Staff        | `/staff`       | None                                      |
| Roles        | `/roles`       | None                                      |
| Categories   | `/categories`  | Get Category Tree, Get Category by ID     |
| Products     | `/products`    | List Products, Get Product by ID or Slug  |
| Cart         | `/cart`        | None *(Customer accounts only)*           |
| Orders       | `/orders`      | None                                      |
| Payments     | `/payments`    | None                                      |
| Deliveries   | `/deliveries`  | None *(Staff only)*                       |
| Settings     | `/settings`    | None *(Staff only)*                       |

