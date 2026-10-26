# LexDraft Security Remediation and Demo Video Removal

**Plan created:** 26 October 2026, before implementation  
**Implementation status:** Completed within the approved scope, with one major-version-dependent backend advisory remaining.

## Scope and baseline

- LexDraft uses React + Vite for the browser app and Express + Prisma for the API. `next` and `react-server-dom-*` are absent from the root and server lockfiles; the Next.js-specific advisory does not apply to these application artifacts.
- Initial live npm audits on 26 October reported root **6 advisories** (1 critical, 2 high, 3 moderate), server **17 advisories** (2 critical, 13 high, 2 moderate), and isolated `demo-video` **9 advisories** (8 high, 1 moderate). Counts are advisory/package findings, not unique vulnerabilities.
- `demo-video/` was a standalone Remotion project with its own lockfile, generated output, assets, and installed modules. No runtime, CI, Docker, or Render references existed outside that directory.
- No database migrations, data, legal templates, application workflow, permission, or document-generation behavior was changed.

## Implemented

1. **Runtime alignment:** pinned the project to patched Node `22.23.4` in `.node-version`, package engines, GitHub Actions, Render static service `NODE_VERSION`, and the backend Docker image tag. This removes CI’s end-of-life Node 20 and the floating backend Node image tag.
2. **Reproducible frontend install:** corrected Tailwind’s published bundled WASI dependency entries in the frontend lockfile so `npm ci` succeeds. Render’s prior frontend build install command remains unchanged.
3. **Compatible dependency remediation:** updated lockfiles to patched compatible versions, including DOMPurify `3.4.17`, source-map-js `1.2.2`, Vite `8.3.5`, Vitest packages `4.1.12`, proxy-addr `2.0.8`, Nodemailer `10.2.1`, Undici `7.30.1`, and other compatible transitive fixes. No `npm audit fix --force` was used.
4. **Production dependency hygiene:** moved type packages, ts-node tooling, full Puppeteer, and unused direct proxy-agent out of production dependencies. `puppeteer-core` remains available for runtime PDF generation; Prisma remains in production dependencies for the existing startup migration gate.
5. **Isolated demo removal:** removed only `demo-video/`. Root `public/`, shared assets, application demos, and historical security reports were retained.

## Verification and remaining work

- Fresh root `npm audit`: **0 vulnerabilities**.
- Fresh server `npm audit` and `npm audit --omit=dev`: **1 high Zod advisory** remains (`GHSA-mrhx-c7xc-m3w5`). The registry’s fix is Zod `4.6.7`, a major upgrade from the current Zod 3 line. It affects API request validation and error formatting, so it was not applied as a lockfile-only change; plan a separate Zod 4 compatibility migration with schema behavior tests before release.
- Backend `npm run build` (Prisma client generation and TypeScript compilation): **passed**. No database migration was invoked.
- Frontend lint and typecheck: **passed**; lint reports existing warnings.
- Frontend production build: **passed**; Vite reports the existing large-chunk advisory.
- Targeted validation/authentication/client-intake/export tests: **95 passed across 6 files**.
- `npm ci` passed for the frontend and backend lockfiles. The local host is Node `24.11.0`, outside the newly pinned engine; npm emitted expected engine warnings. CI and deployment are configured for Node `22.23.4`.
- A full frontend test run was stopped after it reached an email transport test that attempted SMTP authentication using local environment configuration and failed authentication. It was not rerun. No successful mail delivery was reported. Database-dependent/E2E tests were not run.
- The requested Next.js remediation is not applicable because Next.js is not in the audited application manifests/lockfiles. The removed demo-video tree was audited before removal; it no longer exists in the project.

## Release checklist

- Merge/deploy only after reviewing the single remaining Zod advisory and choosing whether to schedule the major Zod 4 migration.
- Ensure Render services use Node `22.23.4`; when not managed by `render.yaml`, set `NODE_VERSION=22.23.4` on the static service.
- After deployment, verify service health and migration-gate behavior. No deployment was performed during this task.
