# Phase 4 — Client collection and partner handoff

Date: 20 October 2026.

Status: client collection and partner-review implementation complete in code; live staging/database/browser acceptance remains open. The production feature flag stays disabled.

## Client experience

- The signed-in services page resolves the exact selected agreement's published intake. It does not download staff discovery or mapping snapshots.
- The shared `ClientAgreementIntakeForm` consumes the pinned public schema and reuses Phase 3's `IntakeFormFields` renderer. The form contains only partner-selected fields and their original permitted options/constraints.
- Groups, conditional fields, object/scalar repeaters, booleans, dates, numbers and currency values retain their typed answer representation. Object rows created by this renderer receive stable UUID transport identities, retained across save/reload/correction. Scalar rows retain their ordered scalar array representation.
- Save draft creates or updates a private, owner-scoped server draft. Partial answers are permitted by server draft validation. No actionable request or partner notification is created by a draft save.
- The services page lists private drafts and allows resume, showing approved listing titles rather than internal template content. The existing endpoint returns at most the latest 100 drafts.
- Review before sending shows visible supplied answers, optional omissions and contact phone. Validation errors name the field/group/row and preserve the entered data.
- Conditional answers stay in editable memory/private drafts so a user can switch back to a branch. The review explicitly explains that only currently active answers will be sent. Submission saves a cleaned copy with inactive fields omitted; inactive answers are not treated as active instructions. After sending, that submitted copy is the immutable original.
- Submission uses the pinned definition, the saved draft revision and a UUID idempotency key. An uncertain network/server response retains the exact attempt for retry rather than creating another request. Known client errors allow recovery/editing; stale revisions require explicit reload.
- API failures preserve unsent answers on the current page. Explicit reload warns before discarding local edits. Refresh/close and anchor navigation warn about unsaved changes. Same-page Cancel/Back also confirms unsaved changes. As in Phase 3, complete browser Back/Forward/programmatic navigation blocking remains an open router-level acceptance item.
- Corrections use the same renderer only while the request is `NEEDS_INFORMATION`, and send the expected submission revision. The server appends immutable history and returns the request to `SUBMITTED`; active partners receive a response notification in that transaction.
- Clients can view their submitted values and original/corrected revision history from My requests. Existing legacy correction forms continue to use their existing endpoint.

## Partner experience and assignment

- Structured requests have a dedicated review panel rather than the legacy label-keyed/stringified answer display.
- The review shows the pinned published form version, submission revision/time, stable-ID based nested values, optional omissions, completeness counts and changes relative to the preceding revision.
- A revision selector permits inspection of earlier submissions. Only the current revision matching the inbox snapshot can be acknowledged for assignment.
- Partner review, information requests, rejection and conversion send `expectedIntakeRevision` for structured requests. A newer revision does not silently inherit a previous acknowledgment.
- The existing matter creation, self-assignment/lawyer assignment, due dates and portal-access-grant flow is reused. The Phase 2 transaction still pins the exact accepted submission to the new task.
- Assignment is unavailable while a structured request is waiting for client corrections. The UI explains whether review or a client response is needed. Server CAS/authorization remain the final authority.
- Legacy request review and public guest contact-only submissions remain available under their original policies.

## Compatibility fixes needed for collection

1. Client and partner list projections now identify structured requests and their revision so each screen chooses the correct form and review endpoint.
2. Legacy offering catalog entries expose the template ID needed to resolve intake, without changing the existing offering-ID submission contract.
3. Draft summaries expose approved listing titles and the form version. Full discovery/mappings are not exposed to clients.
4. Partner detail includes definition/version metadata alongside immutable submission history.
5. A compatible older published definition can start a draft after a newer selection is published. Every definition record is already a successfully published immutable version. Tenant, active catalog and current source checks still apply; incompatible source changes fail explicitly rather than switching schemas.
6. Object repeater answers may carry `_rowId` only inside repeater rows. It must be a valid UUID v4 and unique within that collection. It is not a field, mapping path, database ID or permission, is never rendered as a question, and is ignored when reconstructing wizard validation context. Older rows without this optional metadata remain supported. Scalar repeaters remain arrays of scalar values.

## Files

- New `src/components/client-intake/ClientAgreementIntakeForm.tsx`: pinned schema/draft loading, save, review, idempotent submission, correction and history view.
- New `src/components/client-intake/ClientIntakeDrafts.tsx`: private draft summaries/resume.
- New `src/components/client-intake/IntakeAnswerReview.tsx` and `intakeFormPolicy.ts`: client-safe condition evaluation, active-answer projection, named validation errors and structured answer comparison.
- New `src/components/client-intake/PartnerIntakeReview.tsx`: versioned partner review and acknowledgment.
- `src/components/client-intake/IntakeFormFields.tsx`: shared condition policy, accessible required indication and stable object-row keys.
- `src/pages/client/ClientServicesPage.tsx`, `ClientRequestsPage.tsx`, `src/pages/PartnerClientRequestsPage.tsx`: existing flow integration.
- `server/src/services/client-intake.service.ts`, `client-requests.service.ts`: minimal projections, compatible pinned draft creation and correction notification.
- `shared/clientIntake/submission.ts`: optional bounded object-row identity validation.

No Prisma schema/migration changes were needed for Phase 4. No environment file, database, deployment, role/session middleware, document compiler, layout, approval, signing, payment or delivery behavior was changed. Phase 5 autofill/merge remains separate; this phase does not claim document-layout proof.

## Validation and release gates

Frontend/backend TypeScript checks, scoped Oxlint and whitespace checks were performed. Automated tests were not added or run. No live database/API, authenticated browser or E2E validation was performed.

Before activation:

1. Complete the Phase 2 staging migration/authorization/rollback checks against a verified disposable or staging database. Keep `CLIENT_INTAKE_ENABLED=false` in production until validated.
2. Exercise all nine exact templates, partner field policies, required/optional rules, dates, decimals, false/zero, nested groups, duplicate row identities and repeaters through save/resume/submit/correction.
3. Verify inactive fields are explicitly omitted from the submitted copy and no private mapping/schema content reaches client responses.
4. Verify compatible republishing during an open form, incompatible source changes, hidden services and old version resume without silent replacement.
5. Verify matching idempotent retries, conflicting key reuse, stale draft saves, correction races, newer revisions before assignment, both handling modes and transaction rollback.
6. Confirm partner acknowledgments cannot silently adopt newer answers, old revisions remain immutable and all received values reach the correct organization/request/matter/task.
7. Check narrow/wide/dark layouts, keyboard use, focus and error announcements, slow/offline responses and browser navigation. Finish the existing router-level Back/Forward protection item before final UX sign-off.
8. Complete Phase 5's reviewed mapping/conflict merge and Phase 6's compiler/PDF/Word layout evidence before claiming end-to-end autofill fidelity.

Phase 5 development can proceed against the accepted task-submission contract. Production activation and final Phase 4 runtime acceptance remain pending the gates above. No manual Render setting needs changing now.
