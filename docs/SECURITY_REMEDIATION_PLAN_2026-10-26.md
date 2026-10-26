# LexDraft Security Remediation Plan

**Assessment date:** 26 October 2026  
**Status:** Plan only. No dependency, runtime, application, CI, container, or deployment files have been changed.

## Executive summary

The previous report is substantially corroborated by the current lockfiles: this project does not use Next.js, but it does have an unpatched Node runtime locally, an end-of-life Node 20 CI job, an affected floating Node 22 container base, and dependency versions that the 22 October npm audit marked vulnerable. The current live npm audit could not run because this environment cannot resolve `registry.npmjs.org`; the counts below are therefore historical audit evidence, not a claim about today's complete advisory database.

The highest-priority dependency issue is `proxy-addr@2.0.7` in the Express production dependency graph. The advisory is exploitable when Express trusts a malformed IPv4-mapped IPv6 subnet; the app defaults `TRUST_PROXY` to `false` and treats `true`/`1` as one trusted hop, so exploitation has not been established. The application also permits an arbitrary trust-proxy string, and Render's effective value was not inspected. Update the vulnerable package and make production proxy trust configuration explicit and validated.

## Scope inspected

- Frontend and backend `package.json` and lockfiles.
- `demo-video/package.json` and lockfile.
- Backend Dockerfile, Render blueprint, CI workflow, server runtime engine declaration.
- Current local Node/npm versions, backend trust-proxy and sanitizer usage, dependency paths for key findings.
- Prior npm audit JSON evidence in `docs/evidence/security-review-2026-10-22/`.
- OCR service pinned Python requirements and Dockerfile (not vulnerability-scanned).

## Findings and evidence

### 1. Node.js runtime and deployment version drift — high priority

- Local executable is Node **24.11.0**. The official 21 October 2026 security release lists patched **22.23.4**, **24.22.1**, and **26.12.1**. The local Node 24 is behind its patched release.
- CI still requests Node **20**, which reached end of life on 24 March 2026 and no longer receives security fixes. It also conflicts with `server/package.json`, whose engine range excludes Node 20.
- `server/Dockerfile` uses `node:22-bookworm-slim`, a floating major tag. The exact image digest and actual production Node patch cannot be established from repository files.
- Backend supports Node 22 or 24. For the smallest production runtime change, use a patched Node 22 LTS patch consistently in CI and the backend container, pin the image digest for reproducible builds, and upgrade the local Node 24 installation to its patched line. Confirm that Render rebuilds the image instead of reusing an old deployment.

Node's official advisory documents high-severity DNS/TLS issues in the 22/24/26 lines and identifies the fixed release versions. The official EOL page lists Node 20 as unsupported. [Node.js 21 October security release](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases), [Node.js EOL status](https://nodejs.org/en/about/eol).

### 2. Express trusted-proxy dependency — critical advisory, conditional exposure

- Current lockfile contains Express **4.22.2** and `proxy-addr` **2.0.7**. The advisory fixes this in `proxy-addr` **2.0.8**.
- `server/src/config/env.ts` defaults `TRUST_PROXY` to `false`; `server/src/app.ts` maps `true`/`1` to one hop, but accepts other strings as trust rules. The actual Render value is unknown.
- Impact if the vulnerable trust-subnet form is configured: spoofed client IPs can undermine IP-based rate limits, access controls, geolocation, and audit logs. Do not claim this attack is present until the deployed setting is confirmed.
- Remediate the package within the existing compatible Express range, validate `TRUST_PROXY` as an explicit supported mode, document the Render proxy-hop value, and verify client IP and rate-limit behavior through the deployed proxy chain.

The maintainer advisory states the vulnerable range is below 2.0.8 and explains the IPv4-mapped IPv6 subnet condition. [proxy-addr advisory GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h).

### 3. Frontend and backend package audit findings — historical audit, lockfile confirmed

The 22 October npm audit evidence reported **6 frontend entries** (2 high, 3 moderate, 1 low) and **18 backend entries** (1 critical, 12 high, 4 moderate, 1 low). These are package/advisory entries, not unique CVE counts. The current lockfiles still contain the same versions for the principal flagged packages:

| Package / locked version | Where | Risk / applicability | Planned response |
| --- | --- | --- | --- |
| `dompurify@3.4.14` | Frontend and backend | Below 3.4.16 fix for the reported IN_PLACE root-removal case. Code inspection found normal string sanitization and no `IN_PLACE` usage; this narrows the known trigger but does not make the version safe for future callers. | Upgrade both trees to a fixed compatible version; retain sanitizer allow-lists and verify canonical legal-document styling and XSS regression behavior. |
| `source-map-js@1.2.1` | Frontend, backend and demo-video lockfiles | High advisory for crafted indexed source-map section offsets; fixed in 1.2.2. Backend enters through CSS/jsdom dependencies. | Update the compatible transitive version in every lockfile and verify builds/runtime consumers. |
| `vite@8.2.0` | Frontend development/build tool | Multiple high/moderate/low advisories in the captured audit; 8.2.4 was the same-branch fixed version in the report. Vite is not the production static-file server. | Move to a currently patched compatible Vite release; keep dev server unexposed and confirm the new advisory set before choosing the exact patch. |
| `vitest`, `@vitest/mocker`, coverage `4.1.11` | Frontend test tooling | Moderate mocker advisories; fixed in 4.1.12 for the advisory confirmed in the current lookup. The vulnerable paths are development/test tooling, not production runtime. | Align Vitest, mocker and coverage versions to a fixed compatible release; run the unit suite in CI. |
| `proxy-addr@2.0.7` | Express runtime | Critical-severity IP spoofing advisory under malformed trusted-subnet configuration. | Upgrade to 2.0.8+ compatibly and validate the trust-proxy configuration as above. |
| `basic-ftp`, `get-uri`, `pac-proxy-agent`, `proxy-agent`, `@puppeteer/browsers` | Backend lockfile | High findings flow through Puppeteer/proxy-agent paths; prior `npm audit fix` suggested major downgrades, which are unsafe to apply blindly. Source search found PDF generation uses `puppeteer-core`; a direct `proxy-agent` import was not found. | Recompute the dependency graph online. Remove only confirmed-unused direct dependencies; keep the PDF runtime path intact. Select maintained compatible transitive versions instead of accepting audit's major downgrade suggestions. |
| `ip-address@10.7.0`, `mammoth@1.12.1`, `sprintf-js@1.0.3`, `argparse@1.0.10` | Backend graph | Moderate findings with mixed reachability; Mammoth is part of document handling and must be preserved. | Identify each advisory trigger and fixed compatible version, then run representative DOCX ingestion/export checks. |
| `brace-expansion`, `braces`, `chokidar`, `ts-node-dev` | Backend lockfile | High findings in the development watcher chain. `ts-node-dev` is incorrectly under production dependencies, so the prior `npm audit --omit=dev` showed the same 18 backend entries as the full audit. `npm start` runs compiled JS, not the watcher. | Move watcher-only packages and types to `devDependencies`; verify production startup/migration scripts still have required Prisma tooling before changing the production install shape. |

The `source-map-js` advisory confirms affected `<1.2.2` and fixed 1.2.2. The Vitest advisory confirms its mocker issue is fixed at 4.1.12. [source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q), [Vitest mocker advisory](https://github.com/vitest-dev/vitest/security/advisories/GHSA-qxg6-89mg-rqv8).

### 4. Next.js warning does not match this application

No Next.js or `react-server-dom-*` package appears in the root, server, or demo-video manifests/lockfiles. LexDraft is React + Vite on the frontend and Express on the backend. The Next.js-specific warning likely comes from a different project, a transitive scan outside these lockfiles, or an imprecise alert; retain the original notice/CVE and source project in the remediation ticket to confirm. Do not install or upgrade Next.js to address it.

### 5. Other dependency ecosystems and container layers are not yet assessed

- `demo-video` has its own npm lockfile and React 19.3.0; it was not included in the historical npm audit result. It must be audited separately, even if it is a non-production artifact.
- OCR pins Python dependencies (`fastapi`, `uvicorn`, `numpy`, OpenCV, RapidOCR, PaddleOCR/PaddlePaddle) but has no recorded `pip-audit`/OSV result.
- Backend Docker installs LibreOffice and OCR Docker installs Linux packages from unpinned base tags. Their OS-level vulnerabilities are not represented in npm audit.
- `npm audit` for root/server was attempted on 26 October but could not reach `registry.npmjs.org` (`ENOTFOUND`). No current full npm/Python/OS audit result is available.

## Implementation phases

### Phase 0 — establish a reproducible security baseline

1. Run `npm audit --json` and `npm audit --omit=dev --json` from root, `server`, and `demo-video` in a network-enabled CI job; preserve redacted JSON/SBOM artifacts with lockfile commit SHA and UTC timestamp.
2. Run Python dependency audit against `services/ocr-service/requirements.txt` and scan both Docker images for OS packages. Include image digest and deployed Node/Python versions.
3. Confirm the production Render runtime, backend image digest, effective `TRUST_PROXY`, and each warning's CVE/product/source. Never put database credentials or signing secrets in artifacts.
4. Establish a clean baseline build and targeted regression inventory for authorization, sanitization, document ingestion, PDF/DOCX exports, signing, and rate limits.

**Exit:** each production and non-production surface has a current dependency and image report; uncertain findings are labeled by reachability and environment.

### Phase 1 — patch runtimes and build reproducibility

1. Upgrade CI from Node 20 to the selected patched Node 22 LTS patch. Pin the backend Docker base to that Node patch and immutable digest; update the local Node 24 to its current security patch.
2. Add a checked-in runtime-version pin for local/Render builds and align `engines` with maintained, tested lines. Avoid broad ranges that allow known-unpatched patches.
3. Change Render's static frontend install from `npm install` to lockfile-enforcing `npm ci`; verify the chosen Node pin is honored by the static build environment. Preserve the existing startup readiness/migration gate.

**Exit:** CI, local guidance, Render frontend build, and backend container report known patched runtime versions and deterministic lockfile installs.

### Phase 2 — resolve confirmed high-impact runtime packages

1. Update `proxy-addr` to 2.0.8+ without downgrading Express; add strict parsing/validation for `TRUST_PROXY` supported values and a safe production default.
2. Update `dompurify` in both dependency trees and `source-map-js` in every lockfile to fixed compatible versions.
3. Update Vite to a current patched same-major release and align Vitest, `@vitest/mocker`, and coverage packages.
4. Re-run audits after each dependency group and inspect the exact lockfile diff; do not use `npm audit fix --force`.

**Exit:** the current advisory database reports no unresolved confirmed high/critical issue in these direct paths, or an exception has a documented, time-bounded mitigation.

### Phase 3 — remove avoidable production dependency exposure

1. Move `ts-node-dev`, `ts-node`, `kill-port`, development-only types, and `puppeteer` test tooling into `devDependencies` only after verifying production migration/start scripts.
2. Review whether direct `proxy-agent` is actually needed; remove only if the resolved graph and application behavior prove it unnecessary. Retain `puppeteer-core` and `@sparticuz/chromium` PDF generation dependencies.
3. Review `mammoth` and proxy-related transitive chains against current advisories. Prefer supported patched releases and explicit minimal overrides only where upstream ranges permit; reject audit-suggested major downgrades without compatibility review.
4. Use production install omission only after the startup migration command and Prisma CLI are proven available in the resulting image.

**Exit:** production audit excludes development-only tooling while `npm start`, migrations, PDF, and DOCX workflows remain operational.

### Phase 4 — Python and container supply chain

1. Resolve current Python advisories, update compatible pins in an isolated group, then test OCR language/model loading and scanned-document extraction.
2. Pin supported slim base images and apt package snapshots where operationally feasible; keep OS package installs minimal and upgrade LibreOffice/OpenCV native dependencies through image rebuilds.
3. Add automated image scanning (e.g. Trivy or Docker Scout) and dependency/SBOM artifact publication in CI. Fail builds on unaccepted critical/high runtime findings, with a documented exception path.

**Exit:** backend and OCR images have reproducible inputs, scan results, and no untriaged critical/high runtime findings.

### Phase 5 — regression, release and production confirmation

1. Run lint, typecheck, frontend/backend builds, relevant unit/integration tests, and focused security regressions.
2. Verify trusted client IP and rate limits behind Render; malicious/untrusted forwarded headers must not bypass them.
3. Verify sanitizer XSS cases, agreement HTML formatting, PDF/DOCX ingestion and generation, signing links, auth/session/role boundaries, intake submission, and migration startup gate.
4. Deploy to staging, verify actual Node/image digest and smoke-test; promote only after review. Keep rollback images and lockfile commits available.

**Exit:** staged evidence and CI pass; deployed runtime/image versions match the approved inventory; rollback path is documented.

## Acceptance criteria

- Node 20 is removed from CI and all deployed JavaScript runtimes are on supported security-patched patches.
- Next.js is confirmed absent from the deployed LexDraft build; any alert is mapped to its actual artifact.
- Root, server, demo-video, Python, and container scans are current and reproducible.
- No known critical/high production dependency findings remain without explicit risk acceptance.
- No API, database, legal workflow, or document layout regression occurs from the remediation.
- Production remains on lockfile-based installs and the existing startup migration gate.

## Work performed in this assessment

Read-only inspection only, apart from an attempted network audit that failed before retrieving advisory data. No project dependency, configuration, source, database, or deployment files were edited. A temporary empty audit output file created by the failed local command was identified and is not part of the project changes.
