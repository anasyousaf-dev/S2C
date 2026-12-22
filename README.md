# S2C · Seller to Customer

S2C is a same-city parcel delivery platform for Lahore, Pakistan connecting small brands/sellers with verified zone riders.

## Workspaces

| Workspace | Purpose | Default Local URL |
| --- | --- | --- |
| `apps/api` | Node.js + Express + TypeScript + Prisma + PostgreSQL 16 + Socket.IO API | `http://localhost:4000` |
| `apps/mobile` | Expo React Native app (Seller + Rider) | `http://localhost:8081` (`mobile:web`) |
| `apps/admin` | Operations & Dispatch Admin Console (Vite + React) | `http://localhost:5173` |
| `apps/tracking` | Public Customer Parcel Tracking Page (Vite + React) | `http://localhost:5174` |
| `packages/design-tokens` | Navy and teal S2C design tokens and shared web controls | — |
| `packages/shared` | Shared domain types, formatting helpers, and contracts | — |

## Local Setup

Use Node.js 22+ and npm 10+.

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Start PostgreSQL 16** (Docker):
   ```bash
   docker compose up -d postgres
   ```
3. **Configure API environment**:
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
   Set `ADMIN_PHONE` and `ADMIN_PASSWORD` in `apps/api/.env`. No demo seller or rider accounts are seeded — test through the real registration + OTP flow (in `TEST_MODE=true`, the OTP code is shown in API responses and on the verification screen).
4. **Run database migrations and seed** (seeds admin account, Lahore zones, and system settings):
   ```bash
   npm run api:migrate
   npm run api:seed
   ```
5. **Run services** (in separate terminals):
   ```bash
   npm run api          # http://localhost:4000
   npm run mobile:web   # http://localhost:8081
   npm run admin        # http://localhost:5173
   npm run tracking     # http://localhost:5174
   ```

## Verification & Tests

```bash
npm run check      # TypeScript check across all workspaces
npm run lint       # ESLint across apps, packages, tests
npm test           # Unit tests + backend integration tests (runs against s2c_test DB)
npm run build      # Production builds for admin, tracking, api
```

See [the integrated test setup](docs/TESTING.md#integrated-frontend-worktree) for the browser suite and its separate PostgreSQL database.

See [apps/api/README.md](apps/api/README.md) for the complete API endpoint reference, `TEST_MODE` behavior, and environment variables.
