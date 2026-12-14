# S2C API (`apps/api`)

Node.js + Express + TypeScript + PostgreSQL (Prisma) + Socket.IO backend for **S2C (Seller to Customer)** — same-city parcel delivery for Lahore, Pakistan.

## Prerequisites

- Node.js 22+ and npm 10+
- Docker (for PostgreSQL 16 via root `docker-compose.yml` or existing `s2c-postgres` container)

## Quick Start

1. **Start PostgreSQL 16** (if not already running as `s2c-postgres` on port `5432`):
   ```bash
   docker compose up -d postgres
   ```
2. **Create your local `.env`**:
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
   Set `ADMIN_PHONE`, `ADMIN_PASSWORD`, and JWT secrets in `apps/api/.env` (never commit `.env`).
3. **Run Prisma migrations and seed** (seeds ONLY the admin account from `.env`, Lahore zones, and default system settings — NEVER demo sellers or riders):
   ```bash
   npm run api:migrate
   npm run api:seed
   ```
4. **Start the API server**:
   ```bash
   npm run api
   ```
   Default URL: `http://localhost:4000` (health check: `GET /health`).
5. **Start the frontend apps** (in separate terminals):
   ```bash
   npm run mobile:web   # http://localhost:8081
   npm run admin        # http://localhost:5173
   npm run tracking     # http://localhost:5174
   ```

## `TEST_MODE` Behavior

Controlled via `TEST_MODE=true` in `apps/api/.env`. **The API refuses to start if `NODE_ENV=production` and `TEST_MODE=true`.**

| Capability | `TEST_MODE=true` (local dev) | `TEST_MODE=false` (production) |
| --- | --- | --- |
| OTP delivery | Returned in `otp.devOtp` and logged to console | Sent via configured `OTP_PROVIDER` (`whatsapp` / `sms`); never returned in API |
| Public tracking code | Includes `devDeliveryCode` for testing | Never exposed publicly; customer receives via WhatsApp/SMS |
| Delivery proof | Missing code/photo/geofence logs a warning and proceeds | Strictly enforced (`400` on missing/wrong code, missing photo, or outside geofence) |
| Failed attempt proof | Partial proof allowed with warning | Full bundle (location + call log + house photo) required for return pay |
| Deposit limit | Enforced by default; explicit `bypassDepositLimit: true` logs warning and bypasses | Strictly enforced atomically via `SELECT ... FOR UPDATE` row lock |
| Payments | `SIMULATED` auto-succeeds through the exact callback pipeline | Redirects to `JAZZCASH` / `EASYPAISA` with HMAC callback verification |

## Automated Tests

Tests run against an isolated `s2c_test` database and never modify `s2c_dev`:

```bash
# Ensure s2c_test exists & has migrations applied
docker exec s2c-postgres psql -U s2c -d s2c_dev -c "CREATE DATABASE s2c_test;"
DATABASE_URL="postgresql://s2c:s2c123@localhost:5432/s2c_test" npx --workspace api prisma migrate deploy

# Run backend tests (or all tests via npm test)
npm run test:api
```

## Weekly Invoice Cron

Weekly invoices cover Monday 00:00 through Sunday 23:59 (`Asia/Karachi`, UTC+05:00) and bill sellers ONE combined charge (`Delivery & system fees`, never exposing rider pay splits).

Trigger manually via admin API (`POST /admin/invoices/generate`) or schedule at Sunday `00:00 Asia/Karachi` (`0 19 * * 6` UTC):
```bash
curl -X POST http://localhost:4000/admin/invoices/generate \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" -d '{}'
```

## Endpoints Reference

### Health & Zones
- `GET /health` — service health and `testMode` status
- `GET /zones` — active Lahore delivery zones

### Auth
- `POST /auth/register` — register SELLER or RIDER, issues OTP
- `POST /auth/otp/send` — resend OTP
- `POST /auth/otp/verify` — verify OTP, activate account, return JWT access + refresh tokens
- `POST /auth/login` — sign in with phone + password (+ optional role)
- `POST /auth/refresh` — rotate refresh token and issue new access token
- `POST /auth/logout` — revoke refresh token
- `POST /auth/forgot-password` — OTP-based password reset
- `GET /auth/me` — current authenticated profile
- `PATCH /auth/profile` — update seller or rider profile & payout account

### Seller Orders, Batches & Wallet
- `POST /orders` — create order, resolve zone, generate server-side PDF label, auto-form batch when `>= minBatchOrders`
- `GET /orders` — paginated seller orders with status/search filters + summary + active batch
- `GET /orders/:id` — order detail + status timeline (combined fees only)
- `GET /orders/:id/label` — download server-generated 4×6 PDF parcel label with barcode/QR
- `POST /orders/:id/cancel` — cancel before rider pickup
- `POST /seller/batches/request` — form a batch from `>= minBatchOrders` CREATED orders
- `GET /seller/wallet` — COD balance to receive, 2–3 day payouts, weekly invoices (combined fees only)

### Public Tracking (No Auth)
- `GET /track/:token` — parcel timeline, zone, rider first name only, unpaid COD amount, delivery-code hint

### Rider Dispatch, Stops & Wallet
- `PATCH /rider/availability` — toggle online/offline + zone/location
- `POST /rider/location` — update live GPS coordinates
- `GET /rider/batches/current` — active batch, current offer, deposit limit, today's earnings
- `POST /rider/batches/:id/accept` — atomically accept batch with `FOR UPDATE` deposit-limit lock
- `POST /rider/batches/:id/decline` — decline offer and rotate to next eligible rider
- `POST /rider/batches/:id/pickup` — confirm parcel pickup (marks orders `OUT_FOR_DELIVERY`)
- `POST /rider/stops/:id/delivered` — mark delivered with 4-digit code, doorstep photo, GPS; credits COD ledger
- `POST /rider/stops/:id/failed` — record failed attempt with reason, call log, house photo, GPS
- `POST /rider/batches/:id/complete` — complete resolved batch, credit rider earnings ledger, schedule daily payout
- `GET /rider/wallet` — deposit balance/in-use/free, today's earnings breakdown, cash-to-transfer, ledger history
- `POST /rider/wallet/deduct-from-deposit` — settle cash-to-transfer from security deposit (dual ledger entries)

### Payments & Notifications
- `POST /payments/rider-cod-transfer` — initiate rider COD transfer via JazzCash / Easypaisa / Simulated
- `POST /payments/deposit-topup` — top up rider security deposit
- `POST /payments/weekly-invoice/:id/pay` — pay seller weekly invoice
- `POST /payments/callback/:provider` — idempotent provider webhook callback (row-locked)
- `GET /notifications` — user notifications + unread count
- `POST /notifications/read` — mark one or all notifications read

### Admin Operations (`ADMIN` role only)
- `GET /admin/overview` — KPI stats, zone counts, live batches
- `GET /admin/batches`, `GET /admin/batches/:id`, `POST /admin/batches/form`
- `GET /admin/riders`, `POST /admin/riders/:id/approve`, `POST /admin/riders/:id/documents`
- `GET /admin/companies`, `POST /admin/sellers/:id/approve`
- `GET /admin/payments`, `GET /admin/payouts`, `POST /admin/payouts/:id/mark-paid`
- `POST /admin/invoices/generate` — generate Mon–Sun weekly invoices
- `GET /admin/disputes`, `POST /admin/disputes/:id/decision`
- `GET /admin/settings`, `PUT /admin/settings`
