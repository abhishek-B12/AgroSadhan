# AgroSadhan Web Frontend

Next.js 16 App Router frontend (`next@16.4.6`, `react@19.3.1`, TypeScript strict mode) for the AgroSadhan Agricultural Utility Marketplace and Municipal Subsidy Portal, running on port `3001` in English (`en`) and Nepali (`ne`).

## Architecture & Security Hardening

- **Routing & Locale Proxy ([`src/proxy.ts`](src/proxy.ts)):** Uses Next.js 16's `proxy` convention with `next-intl@4.16.2` (`en` / `ne`, `localePrefix: 'always'`) and redirects unauthenticated visitors on `/farmer`, `/vendor`, `/officer`, `/admin`, and `/account` prefixes to `/${locale}/login?next=...`.
- **Cookie Session & BFF Proxy ([`src/app/api/`](src/app/api/)):**
  - `POST /api/session` validates origin/Referer ([`src/lib/origin-guard.ts`](src/lib/origin-guard.ts)), exchanges credentials with NestJS `POST /auth/login`, forwards client `X-Forwarded-For` only when `TRUST_FORWARDED_FOR=1` ([`src/lib/client-address.ts`](src/lib/client-address.ts)), stores the JWT in an `httpOnly`, `SameSite=Lax` cookie (`ag_session`), forwards API `Retry-After` / `fieldErrors` without leaking upstream `Set-Cookie`, and returns only the user object.
  - `ALL /api/proxy/[...path]` validates paths against traversal/backslashes, applies CSRF origin checks on mutations, injects `Bearer` auth from the session cookie, sets `X-Content-Type-Options: nosniff` on streamed product images/documents plus `Content-Security-Policy: default-src 'none'; sandbox` & `Cache-Control: private, no-store` on documents, and triggers selective `revalidateTag`/`revalidatePath` on authenticated successful mutations ([`src/lib/proxy-revalidation.ts`](src/lib/proxy-revalidation.ts)).
- **Role Guards & Safe Redirects ([`src/lib/guards.ts`](src/lib/guards.ts), [`src/lib/safe-next.ts`](src/lib/safe-next.ts)):** Server components enforce `requireRole(...)` ahead of API data loads; `safeNextPath` rejects external, backslash, scheme, encoded-slash, control-char, or cross-role redirect targets (permitting `ADMIN` access to `/officer`).
- **Design System & i18n:** Light/Dark CSS tokens in [`src/styles/tokens.css`](src/styles/tokens.css) (`>= 4.5:1` WCAG AA contrast), bundled `Inter` & `Noto Sans Devanagari` fonts, 17 `>= 44px` accessible primitives in [`src/components/ui`](src/components/ui), bilingual Indian Rupee (`Rs.`) and Nepali date formatters in [`src/lib/formatters.ts`](src/lib/formatters.ts), floating `DemoInboxPanel` (`NEXT_PUBLIC_DEMO_MODE=1`), non-production `/[locale]/styleguide`, and symmetric `1,477`-key dictionaries in [`messages/en.json`](messages/en.json) & [`messages/ne.json`](messages/ne.json).

## Implemented Routes (`/[locale]`)

- **Public:** `/` (Home), `/marketplace`, `/marketplace/[id]` (per-municipality subsidy estimates & ward selector), `/subsidies`, `/subsidies/[id]`, `/forbidden`, `/styleguide` (non-production only).
- **Auth:** `/login`, `/register` (Farmer & Vendor), `/register/officer` (one-time invite code), `/verify-phone`, `/forgot-password`, `/reset-password`.
- **Farmer & Shared Account:** `/farmer`, `/farmer/documents`, `/farmer/apply/[schemeId]`, `/farmer/claims`, `/farmer/claims/[id]/voucher`, `/account`, `/account/notifications` (bilingual `IN_APP` notices + polling bell).
- **Vendor Console:** `/vendor`, `/vendor/documents` (`BUSINESS_REGISTRATION`), `/vendor/products`, `/vendor/products/new`, `/vendor/products/[id]/edit`, `/vendor/profile`.
- **Municipal Officer Console (also open to `ADMIN` via municipality selector):** `/officer`, `/officer/claims`, `/officer/claims/[id]` (side-by-side claim & private document review), `/officer/verifications`, `/officer/schemes`, `/officer/schemes/new`, `/officer/vouchers`.
- **Central Admin Console (`ADMIN` only):** `/admin` overview, `/admin/users` (discovered accounts, direct-ID lookup, ward correction with cancelled claim count toast, verification revocation, `ADMIN`/`OFFICER` protection), `/admin/officers` (invites list, one-time code copy box kept in React state only, expiry, officer list), `/admin/vendors` & `/admin/vendors/[userId]` (directory, bulk flagged-product removal, revocation), `/admin/categories` (CRUD, server slug preview, linked-count 400 error display), `/admin/moderation` (flagged/all/active filter tabs, title search, flag/unflag/delete).

### Documented API Discovery Gaps (No Invented Routes)

- The API lacks `GET /admin/users` and `GET /users/:id`; `/admin` and `/admin/users` aggregate accounts from officers, pending verifications, claims, and product listings, label omitted fields honestly, and expose a **Manage Account by User ID** card for direct ward/revoke actions.
- The API lacks `GET /admin/vendors`; `/admin/vendors` merges pending verification accounts (which expose `panNumber`) with product listings (product-derived rows mark PAN as unavailable, and zero-product verified vendors are not returned).
- `GET /admin/officers` omits `isVerified` and `verificationStatus` (`Status unavailable in API`).
- `CreateCategoryDto` and `UpdateCategoryDto` forbid custom `slug` input (`forbidNonWhitelisted`), and `GET /categories` omits linked counts (shown when delete refuses with HTTP 400).

## Environment Variables

Copy `.env.example` to `.env.local` before running locally:

```bash
cp .env.example .env.local
```

| Variable | Side | Default | Purpose |
| --- | --- | --- | --- |
| `API_URL` | Server-only | `http://localhost:3000/api/v1` | Upstream AgroSadhan NestJS API base URL. Never exposed to client JS. |
| `NEXT_PUBLIC_DEMO_MODE` | Client & Server | `0` | Set to `1` to enable the Demo SMS Inbox drawer polling `/api/proxy/demo/outbox` and Admin invite demo hints. |
| `SESSION_COOKIE_NAME` | Server-only | `ag_session` | Name of the `httpOnly`, `SameSite=Lax` cookie holding the JWT access token. |
| `TRUST_FORWARDED_FOR` | Server-only | `0` | Set to `1` only behind a reverse proxy that overwrites `X-Forwarded-For`. |
| `ALLOWED_ORIGINS` | Server-only | empty | Comma-separated extra allowed origins permitted for mutating `/api/*` requests. |

## Scripts & Packages

Runtime packages pinned in [`package.json`](package.json): `next@16.4.6`, `react@19.3.1`, `react-dom@19.3.1`, `next-intl@4.16.2`, `react-hook-form@7.92.0`, `zod@4.6.7`, `@hookform/resolvers@7.0.10`, `clsx@2.1.1`, `tailwind-merge@3.7.1`, `lucide-react@1.84.0`. Dev toolchain includes `@tailwindcss/turbopack@4.3.3`, `tailwindcss@4.3.3`, `typescript@5.9.3`, `@playwright/test@1.65.1`, `prettier@3.10.1`.

```bash
npm run dev            # Start development server on port 3001
npm run build          # Standard Next.js production build
npm run build:sandbox  # Production build using --webpack (for TLS-restricted/sandbox builds)
npm run start          # Start production server on port 3001
npm run lint           # Run ESLint
npm run typecheck      # Run TypeScript strict type check (tsc --noEmit)
npm run check:i18n     # Verify messages/en.json and messages/ne.json (1,477 keys) match
npm run test:e2e       # Run all 60 Chromium Playwright E2E + helper specs against port 3001
```

