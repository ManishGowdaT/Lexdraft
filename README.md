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

## Documentation

Start with the [documentation index](docs/README.md), [architecture](docs/architecture/README.md), [API organization](docs/api/README.md), [deployment](docs/deployment/README.md), [features](docs/features/README.md) and [security](docs/security/README.md).

Internal plans, historical reports and cleanup inventories are excluded from version control. Required test fixtures and baseline evidence remain versioned. Existing server/exports files remain pending storage-reference review; do not delete them blindly.
