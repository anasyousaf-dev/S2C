# S2C · Seller to Customer

S2C connects Lahore businesses with independent delivery riders. This npm workspace contains the seller and rider app, operations console, public parcel tracker and shared client contracts. The Express/MongoDB service belongs in backend and is not included.

## Local setup

Use Node 22.23 or newer compatible LTS and npm 10. From the root run `npm ci`. Run each desired command in its own terminal.

| Command | Destination |
| --- | --- |
| `npm run mobile` | Expo Metro. Use a development build for native modules. |
| `npm run mobile:web` | http://localhost:8081 · browser preview of seller and rider |
| `npm run admin` | http://localhost:5173 |
| `npm run tracking` | http://localhost:5174/track/lahore-demo |

Use one Metro command at a time. Development defaults to local simulation. Only use fictional data.

| Demo role | Phone |
| --- | --- |
| Seller | 03000000001 |
| Rider | 03000000002 |
| Admin | 03000000003 |

Demo password `Lahore26` and verification code `246810`. Select Fill demo account on mobile. The console fills its local login automatically. Choose Go online to simulate a rider offer. Select the mobile Demo banner for scenarios, verification, component gallery or data reset. Set Success to recover from simulated failures. Reset the console from Settings. Tracking tokens include lahore-demo, expired and unavailable.

Each app has an independent in-memory service. Reloading clears demo accounts and orders. Theme, mock pricing, dispatch preferences and scenario can persist. New mobile bookings cannot be tracked in another app until a shared API issues and serves links. GPS, timings, document samples, money and assignments are simulated.

## Engineering

- [Architecture](docs/FRONTEND_ARCHITECTURE.md), [screens](docs/SCREEN_INVENTORY.md), [business](docs/BUSINESS_RULES.md)
- [Proposed API](docs/API_CONTRACT.md), [assignment](docs/RIDER_ASSIGNMENT.md), [integration](docs/BACKEND_INTEGRATION.md)
- [Design](docs/DESIGN_SYSTEM.md), [visual audit](docs/DESIGN_AUDIT.md), [testing](docs/TESTING.md)
- [Contributing](docs/CONTRIBUTING.md), [deployment](docs/DEPLOYMENT.md), [progress and release blockers](docs/DEVELOPMENT_PROGRESS.md)

Development instructions live in AGENTS.md. The project uses the [Apple Design Skill](https://github.com/dickwu/apple-design-skill). Review the CLI before installing with `npx skills add dickwu/apple-design-skill -a codex`. The local installation is ignored. No store approval is implied.
