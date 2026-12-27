# AgroSadhan: Agricultural Utility Marketplace and Subsidy Portal

**एग्रोसाधन: कृषि औजार बजार तथा अनुदान पोर्टल**

AgroSadhan is Nepal's integrated agricultural technology marketplace and municipal subsidy portal. It connects verified farmers, authorized farm machinery and tool vendors, local government agricultural officers (नगरपालिका / गाउँपालिका कृषि शाखा), and central administrators to streamline subsidized utility distribution, enforce document verification, prevent quota manipulation, and accelerate farm mechanization across Nepal.

---

## 🌟 Key Highlights & Architectural Scope

1. **Agricultural Utility & Machinery Marketplace**
   - Direct procurement of power tillers, tractors, sprayers, drip/solar irrigation kits, threshers, and certified farming inputs from verified local agro-dealers.
   - Public listings (`index.php`, `marketplace.php`, `product_details.php`, and `/api/v1/products`) exclude flagged products and products from unverified vendors.
   - Subsidy-aware browsing via `GET /api/v1/products?subsidyAvailable=true` (with optional `municipalityId` filtering) and per-municipality / ward-scope grant estimates via `GET /api/v1/products/:id/subsidy-estimates` (accounting for `discountPercent`, `maxAmount`, and optional `wardId`).
   - Admin category & unit endpoints (`GET /api/v1/categories`, `GET /api/v1/units`, `POST/PATCH/DELETE /api/v1/admin/categories*`), admin product moderation (`flag`, `unflag`, single delete, and atomic vendor bulk flagged-product cleanup), and `GET /api/v1/products/mine` for vendor self-inspection of active and flagged items.
   - Private product image uploads (`POST /api/v1/products/:id/image`, 3 MB max, JPEG/PNG/WebP magic-byte verification stored under `storage/product-images/` and served via public `GET /api/v1/products/images/:name`); free-text `imageUrl` submission is rejected by `ValidationPipe`, and seeded products default `imageUrl` to `null`.

2. **Municipality Subsidy, Vouchers & Officer Console**
   - Supports configurable municipal matching grants using scheme-defined percentages, maximum caps, and optional reference `standardPrice` (`subsidyPercentage`, `maxAmount`, `standardPrice`).
   - Strict municipality and optional ward boundary enforcement so farmers only claim quotas hosted by their registered local government.
   - Concurrency-safe quota reservation and restoration:
     - Both NestJS (`POST /api/v1/subsidies/applications`) and PHP (`apply_subsidy.php`) verify farmer verification status and lock/check quota atomically (`SELECT ... FOR UPDATE` inside a transaction) before decrementing `remaining_quota` / `remainingQuota`.
     - Rejecting a claim or cancelling pending claims restores quota via `LEAST(total_quota, remaining_quota + requested_units)` so `remaining_quota` never exceeds `total_quota`.
     - Farmer subsidy claims link directly to uploaded Citizenship and Land Ownership documents (`citizenshipDocId` & `landCertificateDocId` in Prisma; `uploads_private/` scans in PHP).
   - **Approved Claim Vouchers & Officer Console (`/api/v1`):**
     - Approved claims generate printable voucher payloads (`AG-SUB-YYYY-NNNNN`) via `GET /api/v1/subsidies/applications/:id/voucher` and `GET /api/v1/subsidies/vouchers/:code`.
     - Municipal officers access municipality-scoped KPIs, schemes, and prioritized claims queues via `GET /api/v1/officer/dashboard`, `GET /api/v1/officer/schemes`, and `GET /api/v1/officer/claims` (with optional `municipalityId` override for `ADMIN`). Officers must have a verified phone (`isVerified = true`) across all officer verification, subsidy, console, and document inspection routes.

3. **Private Document Storage & Verification Gate**
   - Uploaded identity and business documents are stored outside public web roots:
     - **NestJS API:** `storage/documents/` (protected by `storage/.htaccess` deny-all directives and `.gitignore`), validated via magic-byte inspection (PDF/JPG/PNG, max 5 MB, max 10 documents per user), streamed only to the document owner, an `ADMIN`, or a phone-verified `OFFICER` in the same municipality.
     - **PHP Portal:** `uploads_private/` (protected by `uploads_private/.htaccess`), streamed only after ownership/jurisdiction authorization checks through `account/view_document.php`; public product images live under `uploads/products/`.
   - Accounts only reach `VERIFIED` status once required role documents exist (`CITIZENSHIP` + `LAND_CERTIFICATE` for farmers; `BUSINESS_REGISTRATION` for vendors), and users can only delete unattached documents while unverified.
   - Moving a user's registered ward/municipality (`admin/users.php` or `PATCH /api/v1/users/:id/ward`), rejecting verification (`municipality/verify.php` or `PATCH /api/v1/users/:id/verification`), or revoking verification (`admin/users.php` or `PATCH /api/v1/users/:id/revoke-verification`) cancels pending farmer claims and restores reserved quota inside one atomic transaction.

4. **Security, Validation, Anti-Enumeration & Demo Mode**
   - **DTO Validation & Error Shape:** Global `ValidationPipe` uses shared rules (`src/common/validators/rules.ts`) supporting Unicode Nepali names (`\p{L}\p{M}`) and Devanagari digits (`\p{Nd}`) in citizenship numbers, strong passwords (8–72 chars with letter + digit), 10-digit phones, 9-digit PANs, and 6-digit OTPs, with lowercase/trimmed email normalization and field-keyed `errors` objects returned by `AllExceptionsFilter`.
   - **CORS, Proxy & Shutdown Hooks:** NestJS CORS restricts browser origins via `CORS_ORIGIN` (defaulting to `http://localhost:3001` only in `development`) with optional `TRUST_PROXY=1`, and calls `app.enableShutdownHooks()` for clean graceful shutdowns.
   - **Persistent Rate Limiting & Enumeration Protection:** MySQL-backed `RateLimitGuard` (`rate_limit_hits`, SHA-256 hashed `(target, ip)` + 3x per-`ip` keys with `Retry-After` and 24h cleanup) protects `/api/v1/auth/*`, `/api/v1/officers/register`, and `/api/v1/demo/outbox` across restarts; MySQL `rate_limits` buckets protect PHP auth routes. `register`, `request-otp`, `verify-otp`, `reset-password`, and `login` enforce timing parity (`300–350 ms` equalization on register/`request-otp` and dummy hashing), uniform anti-enumeration responses (register omits `userId` and sends `registration_attempt` SMS on phone collision; `devOtpCode` is exposed only when `NODE_ENV=test`), and silent 5-attempt OTP lockouts.
   - **Role Escalation Prevention & Invite Registration:** Public `/api/v1/auth/register` permits only `FARMER` or `VENDOR`. Municipal officers register via `POST /api/v1/officers/register` (returning `phone`, `role`, and `verificationRequired` without `userId`/`email`) using a one-time SHA-256 hashed `MUN-*` invite created by an `ADMIN` (`POST /api/v1/admin/officer-invites`). PHP `auth/register.php` strictly whitelists posted roles and validates `officer_invites`.

5. **Async Multi-Channel Notifications (`src/notifications`)**
   - Dispatches `SMS` (`log` or Sparrow SMS API v2 via `fetch` with a 10s timeout), `EMAIL` (`log` or SMTP via `nodemailer`), and persisted `IN_APP` notices (`/api/v1/notifications/*`) using bilingual English and Nepali templates.
   - Outbound `SMS` and `EMAIL` provider calls run in tracked detached promises after database rows are recorded so provider latency never blocks HTTP requests, with `flush()` and a 5-second `onApplicationShutdown()` flush window.
   - Enforces a rolling 24h 10-SMS per-destination cap (`SKIPPED` when exceeded), strips secret `params` (`params: null` for OTPs and officer invites), retries failed or stuck (>5 min) non-secret rows every 5 minutes (<1h, <3 attempts), marks stuck secret `PENDING` rows `FAILED` (`Delivery interrupted`), prunes records older than 90 days, and refuses `'log'` drivers in `production` unless `DEMO_MODE=1`.

6. **Next.js 16 App Router Web Application (`web/`, port `3001`)**
   - Bilingual (`en` / `ne`, `1,477` symmetric keys validated via `scripts/check-i18n.mjs`) responsive web frontend built with `next@16.4.6`, `react@19.3.1`, TypeScript (strict mode), Tailwind CSS v4, `next-intl@4.16.2`, `react-hook-form@7.92.0`, and `zod@4.6.7`.
   - **Hardened Routing, Auth Session & BFF Proxy:** [src/proxy.ts](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/proxy.ts) enforces locale prefixes and redirects unauthenticated guests away from protected prefixes; [origin-guard.ts](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/lib/origin-guard.ts), [client-address.ts](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/lib/client-address.ts), [safe-next.ts](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/lib/safe-next.ts), and [proxy-revalidation.ts](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/lib/proxy-revalidation.ts) enforce CSRF origin checks, opt-in `X-Forwarded-For`, safe internal/role-scoped redirects, `httpOnly` `SameSite=Lax` JWT cookies (`ag_session`), sandboxed document response headers, and cache revalidation on API mutations.
   - **Full Multi-Role Portals:**
     - **Public & Auth:** Home search + live schemes, filterable Marketplace & Product Detail with live municipal grant estimates, Subsidies Catalog, Farmer/Vendor registration, OTP verification, password reset, and one-time Admin-invited Officer registration.
     - **Farmer & Shared Account (`/farmer`, `/account`):** Private Citizenship/Land Certificate uploads, readiness-checked claim application flow, claim tracking, printable `AG-SUB-*` vouchers, profile/ward management, and live `IN_APP` notification bell + feed.
     - **Vendor Console (`/vendor`):** Business Registration upload, verification gate status, dashboard stock KPIs, equipment CRUD + photo upload, shop profile editor, and flagged listing alerts.
     - **Officer Console (`/officer`, also open to `ADMIN`):** Municipality selector (for `ADMIN`), priority claims queue with inline private document inspection, verification review queue, subsidy scheme publishing/closing, and voucher lookup.
     - **Central Admin Console (`/admin`):** Platform KPIs (derived cleanly with explicit notices where central list endpoints do not yet exist in the API), User directory & direct-ID ward correction / verification revocation (with atomic claim-cancellation count toasts), Officer invite issuance (state-only one-time `MUN-*` copy box) + revocation, Vendor directory + bulk flagged-product removal, Category CRUD (auto slug preview + linked-count 400 display), and Product Moderation (`flag`/`unflag`/`delete`).
   - **Design System & Demo Mode:** Light/Dark tokens in [tokens.css](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/src/styles/tokens.css) (`>= 4.5:1` WCAG AA contrast), bundled `Inter` & `Noto Sans Devanagari` fonts, 17 accessible `>= 44px` primitives, floating `DemoInboxPanel` (`NEXT_PUBLIC_DEMO_MODE=1`), non-production `/[locale]/styleguide`, and `60` Playwright E2E + unit specs in `web/tests/`.

---

## 🏗️ Architecture & Technology Stack

- **Next.js Frontend (`web/`, port `3001`):** Next.js 16.4.6 (App Router, `src/proxy.ts`), React 19.3.1, TypeScript (strict mode), Tailwind CSS v4 (`@tailwindcss/turbopack@4.3.3`), `next-intl@4.16.2`, `react-hook-form@7.92.0`, `zod@4.6.7`, `@hookform/resolvers@7.0.10`, `lucide-react@1.84.0`, `@playwright/test@1.65.1`, Prettier.
- **RESTful API Backend (`/api/v1`, port `3000`):** NestJS 10, TypeScript (root [tsconfig.json](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/tsconfig.json) excludes `node_modules`, `dist`, and `web`), Prisma ORM, Passport.js JWT (`JWT_SECRET` >= 32 chars), `bcryptjs`, `class-validator`, `class-transformer`, `multer` (`memoryStorage`), `nodemailer@^10.6.6`.
- **Legacy PHP Portal & Management Console (`127.0.0.1:8000`):** PHP 8.1+ with PDO (`InnoDB`, UTF8mb4), CSS design system (`style.css`), CSRF protection, hardened sessions (`SameSite=Lax`, `HttpOnly`), and Apache `.htaccess` rules.
- **Database Engine:** MySQL 8.0+ (`agrosadhan` for PHP portal auto-migrations/views; `agrosadhan_api` / 3NF Prisma schema for NestJS API).

---

## 🚀 Quick Start & Installation

### 1. Prerequisites
- **Node.js & npm:** Node.js v18+ and npm v9+.
- **MySQL Server:** Version 8.0 or higher.
- **PHP (for legacy PHP portal):** Version 8.1+ with `pdo_mysql` and `fileinfo` extensions enabled.
- **Web Server (optional for Apache deployment):** Apache with `mod_rewrite` enabled, or Nginx.

### 2. Configure Environment

#### Root API & PHP Portal (`.env`)
Copy [.env.example](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/.env.example) to `.env` and fill in local credentials:
```bash
cp .env.example .env
openssl rand -hex 32   # use as JWT_SECRET (minimum 32 characters)
```
Key variables in `.env.example`:
- **Core & Database:** `APP_NAME`, `DATABASE_URL`, `DB_NAME`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `JWT_SECRET`, `JWT_EXPIRATION`, `PORT` (`3000`), `NODE_ENV`.
- **Proxy, CORS & Seeding:** `TRUST_PROXY` (`0`/`1`), `CORS_ORIGIN` (`http://localhost:3001`), `SEED_OFFICER_CODE`, `SEED_RESET_DEMO` (`0`/`1`).
- **Notifications & Demo Mode:** `NOTIFY_SMS_DRIVER` (`log` | `sparrow`), `NOTIFY_EMAIL_DRIVER` (`log` | `smtp`), `DEMO_MODE` (`0` | `1`), `SPARROW_TOKEN`, `SPARROW_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_SUPPORT`, `MAIL_FROM_PORTAL`.

#### Next.js Web Frontend ([web/.env.local](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/web/.env.example))
```bash
cp web/.env.example web/.env.local
```
- `API_URL="http://localhost:3000/api/v1"` *(server-only)*
- `NEXT_PUBLIC_DEMO_MODE=0` *(set to `1` alongside API `DEMO_MODE=1` to enable the Demo SMS Inbox drawer)*
- `SESSION_COOKIE_NAME=ag_session`
- `TRUST_FORWARDED_FOR=0` *(set to `1` only behind a trusted reverse proxy that overwrites `X-Forwarded-For`)*
- `ALLOWED_ORIGINS=` *(comma-separated extra allowed origins for mutating `/api/*` BFF requests)*

### 3. Database Initialization & Dependencies
- **NestJS API (Prisma):**
  ```bash
  npm install
  npx prisma generate
  npx prisma db push
  npx prisma db seed      # or: npm run prisma:seed
  ```
- **Next.js Frontend (`web/`):**
  ```bash
  npm --prefix web install
  ```
- **PHP Portal:**
  - Either import [database.sql](file:///Users/abhishekbhandari/Library/Mobile%20Documents/com~apple~CloudDocs/College/AgroSadhan/database.sql) directly (`mysql -u root -p < database.sql`), or load `index.php` so `config/db.php` initializes the `agrosadhan` schema and demo accounts.

### 4. Running the Applications
- **API Backend (NestJS, port `3000`):**
  ```bash
  npm run start:dev
  ```
  Production build & start:
  ```bash
  npm run build && npm run start:prod
  ```
- **Next.js Web Frontend (`web/`, port `3001`):**
  ```bash
  npm --prefix web run dev
  ```
  Standard production build & start (`build:sandbox` runs `next build --webpack` when TLS/sandbox restrictions apply):
  ```bash
  npm --prefix web run build && npm --prefix web run start
  # or: npm --prefix web run build:sandbox && npm --prefix web run start
  ```
- **Legacy PHP Portal (optional, port `8000`):**
  ```bash
  php -S 127.0.0.1:8000
  ```

---

## 🧪 Verification & Maintenance Scripts

- **API Integration Verification Suite (`scripts/verify/run.ts` + `scripts/verify-api5.ts`):**
  ```bash
  npm run verify
  ```
  Runs the modular suite under `scripts/verify/` (**164 checks**) followed by `scripts/verify-api5.ts` (**7 check groups**) and prints one grand total (**171**), covering authentication/OTP hardening, persistent MySQL rate limits, Nepali Unicode/digit DTO validation, geography lists & one-time officer invites, category CRUD & moderation, document uploads/scoped streaming/claim linkage, concurrent farmer claim locking, subsidy estimates/vouchers/officer console, async notification retries & stuck-row handling, detached delivery flushing, `DEMO_MODE=1` silent registration, vendor re-review, password change/delete confirmation, officer claim notifications, rejected accounts, scheme edits, and voucher collection.
- **Web Frontend Quality & Playwright E2E Suite (`web/`):**
  ```bash
  npm --prefix web run check:i18n    # Verifies en.json and ne.json (1,741 keys each) match
  npm --prefix web run typecheck     # Runs tsc --noEmit
  npm --prefix web run lint          # Runs ESLint
  npm --prefix web run build:sandbox # Verifies Webpack production build cleanly
  npm --prefix web run test:e2e      # Runs all 133 Chromium Playwright E2E & unit tests on port 3001
  ```
- **Privileged Role Audits (Read-Only CLI):**
  ```bash
  npx ts-node scripts/audit-roles.ts
  php scripts/audit_roles.php
  ```
- **One-Time Data & Upload Migrations:**
  - `php scripts/migrate_uploads.php` — relocates legacy `uploads/` documents into `uploads_private/` and product photos into `uploads/products/`.
  - `php scripts/migrate_quota_model.php` — reconciles legacy pending PHP claims with `remaining_quota` and writes `logs/quota_migration.done`.
  - `npx ts-node scripts/fix-paddy-quota.ts` — resyncs unreferenced `Bharatpur Municipal Paddy%` scheme `remainingQuota` to `totalQuota`.

---

## 🌐 NestJS REST API Endpoints (`/api/v1`)

| Group | Endpoints | Notes |
| :--- | :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/verify-otp`, `POST /auth/request-otp`, `POST /auth/reset-password` | Persistent DB `RateLimitGuard`; `register` permits `FARMER` / `VENDOR` only with silent duplicate parity (`registration_attempt` SMS on phone collision); `devOtpCode` exposed only in `NODE_ENV=test`. |
| **Geography** | `GET /geo/provinces`, `GET /geo/provinces/:id/districts`, `GET /geo/districts/:id/municipalities`, `GET /geo/municipalities`, `GET /geo/municipalities/:id/wards` | Public read-only 3NF lookup endpoints with `Cache-Control: public, max-age=3600` and `404` on missing parent IDs. |
| **Officers & Invites** | `POST /admin/officer-invites`, `GET /admin/officer-invites`, `DELETE /admin/officer-invites/:id`, `GET /admin/officers`, `POST /officers/register` | Admin issues 7-day `MUN-*` invites (SHA-256 hash stored; email sent through `NotificationsService` as secret); rate-limited `POST /officers/register` validates invite + ward municipality and sends OTP without returning `userId`/`email`. |
| **Categories & Units** | `GET /categories`, `GET /units`, `POST /admin/categories`, `PATCH /admin/categories/:id`, `DELETE /admin/categories/:id` | Public cached (`max-age=300`) category list + units list; Admin category CRUD with duplicate conflict & linked-count deletion guards. |
| **Users & Governance** | `GET /users/me`, `PUT /users/me`, `PATCH /users/me/ward`, `DELETE /users/me`, `GET /users/pending-verification`, `PATCH /users/:id/verification`, `PATCH /users/:id/ward`, `PATCH /users/:id/revoke-verification` | Officers act within their own municipality and must pass `isVerified`; Admin ward moves / revocations & officer rejections cancel pending farmer claims and restore quota atomically. |
| **Documents** | `POST /users/me/documents`, `GET /users/me/documents`, `DELETE /users/me/documents/:docId`, `GET /users/documents/:docId/file`, `GET /users/:id/documents` | Private `storage/documents/` storage, magic-byte PDF/JPG/PNG check (<= 5 MB, <= 10/user), owner/Admin/verified same-municipality Officer streaming access, blocks deletion when verified or attached to `PENDING`/`APPROVED` claim. |
| **Vendors** | `GET /vendors/profile`, `PUT /vendors/profile`, `GET /vendors/dashboard` | `VENDOR` (and `ADMIN` for profile read) roles; PAN uniqueness enforcement & inventory KPIs. |
| **Products & Moderation** | `GET /products`, `GET /products/mine`, `GET /products/images/:name`, `GET /products/:id/subsidy-estimates`, `GET /products/:id`, `POST /products`, `POST /products/:id/image`, `PUT /products/:id`, `DELETE /products/:id`, `GET /admin/products`, `PATCH /admin/products/:id/flag`, `PATCH /admin/products/:id/unflag`, `DELETE /admin/products/:id`, `DELETE /admin/vendors/:vendorUserId/flagged-products` | Public reads return active products from `VERIFIED` vendors (optional `subsidyAvailable=true` & `municipalityId`); `:id/subsidy-estimates` returns best grant per `(municipality, wardScope)` with optional `wardId`; private image uploads under `storage/product-images/` (3 MB JPEG/PNG/WebP). |
| **Subsidies & Vouchers** | `GET /subsidies/schemes`, `GET /subsidies/schemes/:id`, `POST /subsidies/schemes`, `PATCH /subsidies/schemes/:id/status`, `POST /subsidies/applications`, `GET /subsidies/applications/my`, `GET /subsidies/schemes/:id/applications`, `PATCH /subsidies/applications/:id/review`, `GET /subsidies/applications/:id/voucher`, `GET /subsidies/vouchers/:code` | Municipality-scoped schemes; farmer claims verify `CITIZENSHIP` & `LAND_CERTIFICATE` document IDs and lock farmer/scheme rows; approved claims generate printable `AG-SUB-YYYY-NNNNN` vouchers. |
| **Officer Console** | `GET /officer/dashboard`, `GET /officer/schemes`, `GET /officer/claims` | Requires `OFFICER` (`isVerified = true`) or `ADMIN` (accepts `?municipalityId=`). Returns municipality KPIs, schemes with pending counts, and prioritized claims queues. |
| **Notifications & Demo** | `GET /notifications/mine`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `GET /demo/outbox` | Authenticated `IN_APP` notice center (`JwtAuthGuard`); `GET /demo/outbox?phone=\|email=` returns simulated messages when `DEMO_MODE=1` (`X-AgroSadhan-Demo: simulated`) and `404` otherwise. |

---

## 🖥️ Next.js Frontend Portals (`web/src/app/[locale]/`)

| Area | Routes | Role Access & Capabilities |
| :--- | :--- | :--- |
| **Public & Auth** | `/`, `/marketplace`, `/marketplace/[id]`, `/subsidies`, `/subsidies/[id]`, `/login`, `/register`, `/register/officer`, `/verify-phone`, `/forgot-password`, `/reset-password`, `/forbidden` | Public catalog with municipal subsidy estimates (`Rs.` / NE digits), safe redirect guards, OTP verification, password recovery, and invite-only officer registration. |
| **Farmer & Account** | `/farmer`, `/farmer/documents`, `/farmer/apply/[schemeId]`, `/farmer/claims`, `/farmer/claims/[id]/voucher`, `/account`, `/account/notifications` | Document uploads, readiness-checked subsidy claims, printable `AG-SUB-*` grant vouchers, profile/ward editing, and live bilingual notification inbox. |
| **Vendor Console** | `/vendor`, `/vendor/documents`, `/vendor/products`, `/vendor/products/new`, `/vendor/products/[id]/edit`, `/vendor/profile` | Business registration upload, product CRUD + validated image upload, shop profile editing, verification write-gate guidance, and moderation flag notices. |
| **Officer Console** | `/officer`, `/officer/claims`, `/officer/claims/[id]`, `/officer/verifications`, `/officer/schemes`, `/officer/schemes/new`, `/officer/vouchers` | Municipality-scoped KPIs (`ADMIN` can switch municipality), claim review with sandboxed document inspection, account verification approvals/rejections, scheme publishing, and voucher lookup. |
| **Central Admin** | `/admin`, `/admin/users`, `/admin/officers`, `/admin/vendors`, `/admin/vendors/[userId]`, `/admin/categories`, `/admin/moderation` | Role-guarded oversight: user discovery + direct-ID ward moves / revocations, one-time `MUN-*` officer invites, vendor bulk flagged cleanup, category CRUD, and product flag/unflag/delete moderation. |

---

## 🔑 Pre-Configured Test Credentials

All seeded demo accounts use password `password123` (hashed with bcrypt):

| Role | NestJS Seed (`prisma/seed.ts`) | PHP Seed (`config/db.php`) | Notes |
| :--- | :--- | :--- | :--- |
| **Central Admin** | `admin@agrosadhan.gov.np` | `admin@agrosadhan.gov.np` | Central Ministry / System Administration |
| **Municipal Officer** | `officer@agrosadhan.gov.np` | `officer@agrosadhan.gov.np` | Bharatpur Metropolitan City, Ward 10 (PHP demo code: `BHR-AGRI-2081`) |
| **Verified Vendor** | `vendor@agrosadhan.com` | `himalayan.agri@agrosadhan.com`, `terai.seeds@agrosadhan.com` | Verified agro-equipment & seed suppliers |
| **Verified Farmer** | `farmer@agrosadhan.com`, `farmer.ktm@agrosadhan.com` | `ram.farmer@gmail.com` | Local Bharatpur farmer + Kathmandu farmer for jurisdiction checks |

Municipal officers registering through the PHP portal require a valid unused invite from `officer_invites` generated by Central Admin.

---

## 📩 Notification Dispatchers & Simulation

- **SMS Drivers (`NOTIFY_SMS_DRIVER`):**
  - `log` *(development / demo)*: appends timestamped notices to `logs/sms.log` with `- AgroSadhan Support` or `- AgroSadhan Municipal Portal` signatures.
  - `sparrow` *(production)*: sends HTTP POST requests to `https://api.sparrowsms.com/v2/sms/` via `SPARROW_TOKEN` and `SPARROW_FROM`.
- **Email Drivers (`NOTIFY_EMAIL_DRIVER`):**
  - `log` *(development / demo)*: appends formatted emails to `logs/mail.log` without writing secrets into loggers or DB `notifications.params`.
  - `smtp` *(production)*: delivers via `nodemailer` using `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_SUPPORT`, and `MAIL_FROM_PORTAL`.
- **Demo Mode (`DEMO_MODE=1`):** Enables `log` drivers in production setups, exposes `GET /api/v1/demo/outbox`, and feeds the floating `Demo SMS Inbox` panel in the Next.js frontend when `NEXT_PUBLIC_DEMO_MODE=1`.

---

## 🛡️ License & Copyright

&copy; 2026 AgroSadhan. All rights reserved. Developed for agricultural modernization, local municipality empowerment, and transparent subsidy governance in Nepal.
