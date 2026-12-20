# Bazaar — multi-vendor marketplace

Shopkeepers list their physical-store inventory; buyers browse, fill a cart and pay.

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL · Prisma 6 · Auth.js v5 · Stripe Checkout · Zod

## Setup

Requires Node 22+ and PostgreSQL.

```bash
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

In `.env`, set `AUTH_SECRET` and replace `YOUR_DB_PASSWORD` in `DATABASE_URL`. Then provide a database in one of two ways:

- **Docker:** set `POSTGRES_PASSWORD` in `.env`, then `docker compose up -d`.
- **An installed PostgreSQL:** create an empty database and point `DATABASE_URL` at it (PostgreSQL normally listens on port 5432, not 5433).

```bash
npm run db:deploy           # apply migrations
npm run db:seed             # categories, plus admin and demo data if configured
npm run dev                 # http://localhost:3000
```

### Accounts

No passwords are stored in this repository. The seed reads them from `.env`:

- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` create the admin.
- `SEED_DEMO_PASSWORD` adds 2 shops and 10 products, with the accounts `buyer@market.test`, `asha@shop.test` and `vikram@shop.test`.

Set `VENDOR_AUTO_APPROVE="true"` locally if new shops should skip admin approval.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm test` | Order, stock and fulfilment tests against `DATABASE_URL` |
| `npm run smoke` | HTTP end-to-end check against a running, seeded server in mock mode |
| `npm run build && npm start` | Production build |

`npm test` and `npm run smoke` write to the database. Use a development database.

## Payments

`PAYMENT_MODE="mock"` replaces Stripe with a sandbox page. It is the default in development. A production build also needs `ALLOW_MOCK_PAYMENTS="true"`, and refuses it while a Stripe key is set.

For Stripe test mode:

1. Set `PAYMENT_MODE="stripe"` and `STRIPE_SECRET_KEY="sk_test_..."`.
2. Run `stripe listen --forward-to localhost:3000/api/webhooks/stripe` and copy the `whsec_...` value into `STRIPE_WEBHOOK_SECRET`.
3. Restart the server and pay with card `4242 4242 4242 4242`.

Without the webhook, Stripe orders stay `PENDING`. In production, subscribe the endpoint to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`.

## How stock stays correct

- Stock is checked when items are added to the cart and at checkout, but **not reserved**.
- It is taken when payment is confirmed, inside `prisma.$transaction` (`src/lib/orders.ts`). The order is claimed (`PENDING` → `PAID`), then each line runs `UPDATE ... SET stock = stock - n WHERE stock >= n`.
- If any line fails, the whole transaction rolls back, the order is cancelled and a Stripe payment is refunded. So two buyers can both start paying for the last unit, but only one gets it.
- Repeated webhooks are harmless, and a `CHECK (stock >= 0)` constraint backs this up in the database.

## Order statuses

- **Order:** `PENDING` → `PAID` → `FULFILLED` (every shop has shipped), or `PENDING` → `CANCELLED`.
- **Vendor sub-order:** `PENDING` → `PAID` → `PACKED` → `SHIPPED`, or `CANCELLED`.

## Access rules

- Roles and shop status are read from the database on every request, so suspensions apply immediately.
- Every vendor query is scoped to the signed-in shop. Another shop's record returns 404.
- Suspended shops are hidden from the store and cannot edit products, but can still fulfil orders already paid.
- With `VENDOR_AUTO_APPROVE="false"`, new shops wait for an admin at `/admin`.
- Mutating requests from another origin are rejected.

## Database schema

Source: `prisma/schema.prisma`. Money is stored as integers in the minor unit (paise).

| Model | Key fields | Relations |
| --- | --- | --- |
| `User` | email (unique), passwordHash, role | 0–1 `Shop`, many `CartItem`, `Order` |
| `Shop` | name, city, area, latitude, longitude, pickupNote, taxId, status | owner `User`; many `Product`, `VendorOrder` |
| `Category` | slug, name | many `Product` |
| `Product` | sku (unique per shop), priceMinor, stock, imageUrl, isActive, archivedAt | `Shop`, `Category` |
| `CartItem` | quantity (unique per user and product) | `User`, `Product` |
| `Order` | status, totalMinor, contact details, paymentProvider, Stripe ids | buyer `User`; many `VendorOrder`, `OrderItem` |
| `VendorOrder` | status, subtotalMinor | `Order`, `Shop`; many `OrderItem` |
| `OrderItem` | title, sku, unitPriceMinor (snapshots), quantity | `Order`, `VendorOrder`, `Product` |

Guest carts live in an HTTP-only cookie and are merged into `CartItem` at sign-in.

## API routes

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | public | Buyer sign-up |
| `POST /api/auth/vendor-register` | public or buyer | Open a shop |
| `POST /api/auth/login`, `/logout` | public | Session |
| `GET, POST /api/auth/[...nextauth]` | public | Auth.js handlers |
| `GET, POST /api/cart` | public | Read or change the cart |
| `POST /api/checkout` | signed in | Create an order, return the payment URL |
| `POST /api/orders/:id/cancel` | owner | Cancel a pending order |
| `POST /api/payments/mock` | owner, mock mode | Simulate payment |
| `POST /api/webhooks/stripe` | Stripe signature | Confirm or expire payments |
| `GET, POST /api/vendor/products` | vendor | List, create |
| `PATCH, DELETE /api/vendor/products/:id` | own shop | Update, delete (soft) |
| `POST /api/vendor/products/:id/stock` | own shop | `{delta}` or `{set}` |
| `GET /api/vendor/products/template` | vendor | CSV template |
| `POST /api/vendor/products/import` | vendor | CSV upsert by SKU, all rows or none |
| `POST /api/vendor/upload` | vendor | Image upload |
| `GET /api/vendor/orders` | vendor | Order queue |
| `PATCH /api/vendor/orders/:id` | own shop | Mark `PACKED` / `SHIPPED` |
| `PATCH /api/admin/shops/:id` | admin | Approve or suspend |
| `GET /uploads/:name` | public | Serve uploaded images |

## File storage

Uploads go to `public/uploads` through the `StorageAdapter` interface in `src/lib/storage.ts`. On Vercel, or when `BLOB_READ_WRITE_TOKEN` is set, they go to Vercel Blob instead. To use S3 or Cloudinary, add an adapter there, set `STORAGE_DRIVER`, and allow the new URL format in `src/lib/validation.ts`.

## Deploying to Vercel

`vercel.json` runs the migrations and the seed before each build. Set these production variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **direct** connection string (no `-pooler`) |
| `AUTH_SECRET` | A new random value |
| `AUTH_TRUST_HOST` | `true` |
| `VENDOR_AUTO_APPROVE` | `false` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Your admin login |
| `PAYMENT_MODE`, `ALLOW_MOCK_PAYMENTS` | `mock` and `true`, for a demo only |

Connect a **public** Vercel Blob store to the project for image uploads. Deploy with `npx vercel --prod`.

To take real payments, set `PAYMENT_MODE=stripe` with the Stripe keys and remove `ALLOW_MOCK_PAYMENTS`.

## Before real customers

- Add rate limiting to sign-in and sign-up, email verification and password reset.
- Enable database backups. Never set `SEED_DEMO_PASSWORD` on a live shop.
- Vendor payouts are not implemented: all money lands in the platform's Stripe account.
- Refunds of paid orders, shipping fees and tax invoices are not implemented.
- Expire abandoned `PENDING` orders if you need tidy reporting.
- Check Stripe's requirements for your country (Indian accounts have extra rules).
