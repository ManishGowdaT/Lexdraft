# LexDraft: Node.js, Next.js and dependency security report

Date: 22 October 2026. Status: assessment only; no application, dependency, configuration, database or deployment changes made. Audit evidence is stored in `docs/evidence/security-review-2026-10-22/`.

## Executive findings

A vulnerability is a software weakness that can be exploited under particular conditions. A flagged installed version requires attention, but does not by itself establish that LexDraft is exploitable or has been compromised.

LexDraft does not use Next.js. Its application is React + Vite with a separate Express API. Neither Next.js nor the three react-server-dom adapters were found in the frontend, backend or demo-video lockfiles. No App Router/Server Actions implementation was found in the inspected application sources. The October Next.js-specific issues therefore do not directly apply to this codebase.

The Node.js runtime and several npm dependencies do need attention. Node runtime advisories are separate from npm audit results. Updating npm libraries alone cannot patch the Node executable.

## Verified version inventory

| Component | Observed version/configuration | Assessment |
| --- | --- | --- |
| Local Node executable | 24.11.0 | Older than current security release; update required |
| Local npm | 11.6.1 | Inventory only; no specific npm CLI advisory established in this review |
| Backend Docker base | node:22-bookworm-slim | Floating major tag; exact deployed patch/digest not established |
| CI runtime | Node 20 in .github/workflows/ci.yml | End-of-life; also outside backend's declared engine range |
| Backend engine policy | >=22.17.0 <23 or >=24.0.0 | Allows old unpatched releases; does not enforce current security patches |
| Next.js / RSC adapters | Absent from inspected lockfiles | Next-specific patches not required here |
| React / React DOM | 19.2.8 / 19.2.8, application lockfile | No React entry in the captured frontend audit; this is not a blanket security guarantee |
| Vite | 8.2.0 | Advisory-affected development tooling |
| Express | 4.22.2 | Pulls advisory-affected proxy-addr 2.0.7 |
| DOMPurify | 3.4.14, frontend and backend | Advisory-affected version; inspect usage conditions |
| Vitest / mocker | 4.1.11 | Advisory-affected development tooling |

Evidence files: package.json, package-lock.json, server/package.json, server/package-lock.json, server/Dockerfile, .github/workflows/ci.yml, render.yaml and sanitizer/app source files.

## Node.js advisory assessment

The 21 October security release provides Node **22.23.4**, **24.22.1** and **26.12.1**. It addresses high-severity DNS/TLS issues and a Brotli decoder memory-corruption issue capable of remote code execution, plus other runtime/dependency fixes. The Brotli issue is CVE-2026-111497; exploitation requires affected decoder code to process malicious input. Local 24.11.0 predates these patches. The backend uses outbound fetch calls, so runtime patching matters; no exploit was attempted and Brotli/TLS exploitability was not demonstrated. Updating the project's npm undici override does not replace Node's bundled runtime components. [Official Node advisory](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)

**Production status: unverified.** The Docker tag is not an exact version. A cached older image can differ from a fresh pull. Determine the deployed process.version/image digest before asserting production is patched. Prefer the patched Node 22 line for the smallest production runtime change; separately update local Node 24 to its patched line. Node 20 is now EOL according to the [official release schedule](https://nodejs.org/en/about/previous-releases).

## What the Next.js warning likely refers to

Without the original warning/CVE, its exact identity cannot be confirmed. The 14 October Next.js advisory describes two critical remote-code-execution issues involving Cache Components or SVG image optimization and a high-severity Server Actions denial of service. It lists fixes 16.4.1 and 15.5.28. Those features/packages are absent here; do not install Next.js to address this warning. [Official Next.js advisory](https://nextjs.org/blog/nextjs-security-update-october-14-2026)

## npm audit results

Commands: npm audit --json and npm audit --omit=dev --json, independently in the frontend and server directories. A nonzero audit exit indicates findings, not a failed application build. Counts below are npm package entries, including inherited dependency chains; they are NOT counts of independent exploitable bugs. Do not add the columns or projects together as unique CVEs.

| Scope | Critical | High | Moderate | Low | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frontend, all dependencies | 0 | 2 | 3 | 1 | 6 |
| Frontend, omit dev | 0 | 0 | 0 | 1 | 1 |
| Backend, all dependencies | 1 | 12 | 4 | 1 | 18 |
| Backend, omit dev | 1 | 12 | 4 | 1 | 18 |

Backend ts-node-dev is currently classified as a production dependency, explaining why its development-only watcher chain still appears under omit-dev. Installed-in-production does not prove invoked-in-production: npm start uses compiled JavaScript, not this watcher.

### Most important package findings and actual applicability

1. **proxy-addr 2.0.7: critical advisory, CVE-2026-90711.** Express uses this library for trusted-proxy IP resolution. The specific advisory requires problematic IPv4-mapped IPv6 trust-subnet configuration. LexDraft defaults TRUST_PROXY to false and supports numeric hops or an environment-supplied subnet string. Numeric hop mode is not the malformed-subnet trigger described by this advisory. Render's actual setting was not read, so exploitation is not confirmed. Patch candidate: **2.0.8 or newer compatible release**; verify forwarded IPs and rate limits. [Maintainer advisory](https://github.com/advisories/GHSA-jqcg-44mw-7w3h)

2. **Vite 8.2.0: high advisory group.** Includes Windows editor command-injection paths and development-server file exposure issues. This is relevant to the Windows development workstation. Render serves the frontend as static dist files, not the Vite development server, so these dev-server advisories are not automatically production frontend exploits. Patch candidate on the same branch: **8.2.4**, then rerun audit. [Vite/launch-editor advisory](https://github.com/advisories/GHSA-587h-7wmj-h5pm)

3. **DOMPurify 3.4.14: low advisory group, present in shipped frontend and backend sanitizer.** The reported issues involve IN_PLACE node sanitization and, for one advisory, a particular removal-hook pattern. The inspected helpers sanitize strings and use uponSanitizeAttribute; no IN_PLACE or afterSanitize hook was found in application source. The documented trigger is not established, but the dependency should still be patched. Candidate: **3.4.16 or newer compatible release**. Preserve agreement formatting and sanitization behavior during testing. [DOMPurify advisory](https://github.com/advisories/GHSA-6688-9rhm-gjv2)

4. **Vitest/mocker 4.1.11: moderate tooling advisories.** Vulnerable mock registration is associated with reachable development-server/plugin paths; normal isolated test execution is not proof of exposure. Candidate backport: **4.1.12**, aligning Vitest, coverage and mocker versions. [Maintainer advisory](https://github.com/vitest-dev/vitest/security/advisories/GHSA-qxg6-89mg-rqv8)

5. **Other backend chains require targeted review.** basic-ftp comes through get-uri / PAC proxy support / proxy-agent and Puppeteer's browser tooling. ip-address comes through SOCKS proxy support. No direct FTP listing or subnet-check calls were found in the inspected application. braces/chokidar come through the development watcher. source-map-js comes through jsdom/CSS parsing used by isomorphic-dompurify; no attacker-controlled source-map parsing path was established. sprintf-js comes through mammoth's argparse dependency. All remain version findings; do not claim every chain is remotely reachable. Individual advisories, affected ranges and dependency effects are preserved in the raw audit JSON.

### Complete flagged-package inventory

#### Frontend

| Package | Locked version(s) | npm severity | Advisory origin |
| --- | --- | --- | --- |
| @vitest/coverage-v8 | 4.1.11 | moderate | inherited via vitest |
| @vitest/mocker | 4.1.11 | moderate | [advisory](https://github.com/advisories/GHSA-qxg6-89mg-rqv8); [advisory](https://github.com/advisories/GHSA-xp26-3454-mjgp) |
| dompurify | 3.4.14 | low | [advisory](https://github.com/advisories/GHSA-p98j-92pf-mc4p); [advisory](https://github.com/advisories/GHSA-6688-9rhm-gjv2) |
| source-map-js | 1.2.1 | high | [advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) |
| vite | 8.2.0 | high | [advisory](https://github.com/advisories/GHSA-698v-4r3x-3vcv); [advisory](https://github.com/advisories/GHSA-r825-w8mm-5pxw); [advisory](https://github.com/advisories/GHSA-587h-7wmj-h5pm); [advisory](https://github.com/advisories/GHSA-9jrq-w75r-8gcw); [advisory](https://github.com/advisories/GHSA-rq7h-c2jc-7f22); [advisory](https://github.com/advisories/GHSA-vfpm-58rq-9qcg) |
| vitest | 4.1.11 | moderate | inherited via @vitest/coverage-v8; inherited via @vitest/mocker |

#### Backend

| Package | Locked version(s) | npm severity | Advisory origin |
| --- | --- | --- | --- |
| @puppeteer/browsers | 3.2.3 | high | inherited via proxy-agent |
| argparse | 1.0.10 | moderate | inherited via sprintf-js |
| basic-ftp | 5.3.1 | high | [advisory](https://github.com/advisories/GHSA-c475-qrg2-pj4r) |
| brace-expansion | 1.1.18 | high | [advisory](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr); [advisory](https://github.com/advisories/GHSA-qhr7-859c-m2p7); [advisory](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) |
| braces | 3.0.3 | high | [advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) |
| chokidar | 3.6.0 | high | inherited via braces |
| dompurify | 3.4.14 | low | [advisory](https://github.com/advisories/GHSA-p98j-92pf-mc4p); [advisory](https://github.com/advisories/GHSA-6688-9rhm-gjv2) |
| get-uri | 8.0.1 | high | inherited via basic-ftp |
| ip-address | 10.7.0 | moderate | [advisory](https://github.com/advisories/GHSA-j6r3-76f7-8jcv); [advisory](https://github.com/advisories/GHSA-h3mg-xc3c-68pw) |
| mammoth | 1.12.1 | moderate | inherited via argparse |
| pac-proxy-agent | 9.1.0 | high | inherited via get-uri |
| proxy-addr | 2.0.7 | critical | [advisory](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) |
| proxy-agent | 8.0.2 | high | inherited via pac-proxy-agent |
| puppeteer | 25.12.0 | high | inherited via @puppeteer/browsers; inherited via puppeteer-core |
| puppeteer-core | 25.12.0 | high | inherited via @puppeteer/browsers |
| source-map-js | 1.2.1 | high | [advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) |
| sprintf-js | 1.0.3 | moderate | [advisory](https://github.com/advisories/GHSA-hp3w-g68c-fv3c) |
| ts-node-dev | 2.0.0 | high | inherited via chokidar |

## Recommended remediation order (not implemented)

1. Confirm the deployed Node patch. Update the production Docker base within Node 22 to a security-patched version; rebuild the image, verify the actual executable and scan the resulting container. Update local Node 24 and replace CI's EOL Node 20 with the chosen supported runtime. Align engine/version policy deliberately.
2. Patch proxy-addr compatibly and verify actual Render trust-proxy/rate-limit behavior.
3. Patch DOMPurify in both dependency trees, Vite and the coordinated Vitest packages. Check lockfile versions, not only package.json ranges.
4. Review remaining chains and separate development tools from runtime dependencies where appropriate. Inspect current upstream fixes before introducing any override.
5. Re-run all four audit commands, frontend/backend builds and relevant regression tests: role/session access, intake publication/submission, document editor/sanitization, PDF and DOCX export, approvals, signing and proxy-IP handling. No tests were run in this report-only review.

Do not run npm audit fix --force blindly. The captured backend audit proposes major downgrades of Puppeteer, proxy-agent and Mammoth for some inherited chains. Those suggestions are not a reviewed compatibility plan and could break document processing.

## Limitations and changes made

This is a dependency/version assessment, not penetration testing or evidence of a breach. No production shell access, image-layer/OS package scan, network exploit, production Node version check, or full source security audit was performed. The separate Python OCR service and demo-video package were not vulnerability-audited; demo-video was inspected only for framework presence. Browser/native libraries and LibreOffice need a separate container scan. Advisory availability may change after this report.

Only this report and four raw npm audit evidence files were created. No fixes, package installs, dependency upgrades, lockfile edits, env changes, database actions or deployments were performed.
