# LexDraft

Legal document drafting and client collaboration platform. Partners configure services, intake forms and lawyer access; clients submit information; authorized handlers draft agreements and manage review, approval, signing and delivery.

## Technology and structure

React 19, TypeScript, Vite and Tailwind power the frontend. The Express/TypeScript API uses Prisma and PostgreSQL. Redis/BullMQ supports background template processing. Python/FastAPI provides RapidOCR with a lazy PaddleOCR fallback for scanned documents.

| Directory | Purpose |
| --- | --- |
| src/ | React application |
| server/src/ | API, services, workers and operational scripts |
| server/prisma/ | Database schema, seeds and migration history |
| server/assets/ | Runtime fonts and master document assets |
| shared/ | Agreement metadata, validation and contracts |
| services/ocr-service/ | Python OCR service and Docker image |
| public/ | Frontend static assets |
| tests/ | Unit, integration and browser tests/fixtures |
| scripts/ | Metadata generation and maintenance tools |
| docs/ | Maintained developer documentation and required test evidence |
| .github/workflows/ | CI |

## Local development

Use the Node version in .node-version (22.23.4) and npm. Install both dependency trees:

~~~sh
npm ci
npm --prefix server ci
~~~

Copy server/.env.example to server/.env and configure a development PostgreSQL database, JWT secrets and the integrations you need. The frontend defaults to http://localhost:5001/api; set VITE_API_URL in a local root .env if needed. Never commit credentials.

Run in separate terminals:

~~~sh
npm --prefix server run dev
npm run dev
~~~

**Backend development startup applies pending migrations to DATABASE_URL.** Confirm the database target first. Use a development database. Redis supports queue-backed processing; configure OCR for images/scanned pages. See [deployment and environment](docs/deployment/README.md).

## Commands

| Command | Purpose |
| --- | --- |
| npm run typecheck | Frontend TypeScript check |
| npm run build | Frontend TypeScript + Vite production build |
| npm run test | Vitest unit/integration suite |
| npm run test:e2e | Default Playwright suite; inspect server/database prerequisites |
| npm run lint | Oxlint |
| npm run intake:check | Verify generated intake metadata |
| npm run intake:generate | Regenerate metadata after intentional definition changes |
| npm --prefix server run typecheck | Backend TypeScript check |
| npm --prefix server run build | Generate Prisma client and compile; no migration deployment |

Additional root Playwright configurations cover specialized UI/session scenarios. Read each configuration before running; prerequisites differ.

Install the portable browser after installing dependencies: `npx playwright install chromium` (Linux CI may require `npx playwright install --with-deps chromium`). `REQUESTS_UI_CHROMIUM_PATH` is an optional custom binary override for the UI suites.

| Browser configuration | Prerequisites |
| --- | --- |
| `playwright.config.ts` | Starts frontend 5173 and backend 5001. Backend dev startup applies migrations; use an isolated development database. |
| `playwright.client-ui.config.ts` | Starts frontend 5180; API fixtures, no backend/database startup. |
| `playwright.auth-session.config.ts` | Starts frontend 5173; mocked API session/routing checks. |
| `playwright.{builder-ui,folio-ui,intake-ui,requests-ui,validation-ui}.config.ts` | Start frontend manually on 5174; mocked API suites with their existing device matrices. |
| `playwright.phase5.config.ts` | Start frontend manually on 5174; run the focused auth-isolation npm command. |

For example: `npx playwright test --config=playwright.client-ui.config.ts tests/e2e/client-ui/staff-party-upload.spec.ts`. UI suites on 5174 use `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort` in a separate terminal.

### Destructive demo seed restrictions

`server/prisma/seed.ts` clears tables and creates demo accounts. Never use it for production or a shared database. It now refuses hosted/CI execution, remote hosts and production mode before creating a Prisma client. It accepts only a local PostgreSQL database named `lexdraft_seed` or `lexdraft_seed_<suffix>`, with explicit `NODE_ENV=development` or `test`, `ALLOW_DESTRUCTIVE_SEED=I_UNDERSTAND_THIS_DELETES_ALL_DATA`, and `SEED_DATABASE_CONFIRM` matching that database name. Keep consent variables temporary rather than in shared environment files. Loopback URLs can still point through a tunnel: the operator must ensure the database is disposable, local and not shared. No seed should be run as part of normal setup or deployment.

## Documentation

Start with the [documentation index](docs/README.md), [architecture](docs/architecture/README.md), [API organization](docs/api/README.md), [deployment](docs/deployment/README.md), [features](docs/features/README.md) and [security](docs/security/README.md).

Internal plans, historical reports and cleanup inventories are excluded from version control. Required test fixtures and baseline evidence remain versioned. Existing server/exports files remain pending storage-reference review; do not delete them blindly.
