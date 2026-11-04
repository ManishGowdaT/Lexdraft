# Security boundaries and maintenance

Authentication and organization/role/resource checks are enforced in the API. Browser visibility is not authorization. Keep validation, template access, document authority and party-scoped mapping aligned when adding features.

Real .env files remain outside Git; server/.env.example is the sanitized reference. OCR uploads are processed in memory. Provider handling/retention is separate; do not log identity text or uploaded content for diagnostics.

Node versions are pinned in runtime/CI/container configuration. Frontend and backend lockfiles are separate. Run npm audit in each package for a new security assessment; archived audit reports and JSON are historical snapshots, not current security guarantees.

Existing tracked server/exports files may contain document data. Cleanup preserves them because records may reference them. Review storage references and backups before removal from Git. History changes or credential rotation require a separate task.

The Supabase Data API/RLS investigation and gated remediation artifacts are documented in [the remediation plan](SUPABASE_RLS_REMEDIATION_PLAN.md). SQL files in this folder are explicitly marked read-only or prepared-only; do not apply them until their documented environment and recovery gates pass. Production changes require separate explicit approval.
