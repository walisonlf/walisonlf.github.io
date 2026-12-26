# ADR 0023 — Independent Second-Person Review of Ambiguous Effects

- **Status:** Accepted for implementation in PR #352
- **Date:** 2026-12-26
- **Depends on:** ADR 0018, ADR 0019, ADR 0020, ADR 0021 and ADR 0022

## Context

Owner Effect Reconciliation (ADR 0020) records an append-only owner statement for an effect. The recovery readiness assessment (ADR 0021) makes coverage explicit but correctly keeps every ambiguous effect blocked. A single owner must not be able to validate their own statement and make it appear independently reviewed.

## Decision

1. A second principal, authenticated through a separately configured Cloudflare Access identity allowlist, may review the latest owner attestation for one effect.
2. The reviewer identity is verified against a server-configured issuer, audience, JWKS and reviewer email allowlist. The reviewer principal hash must differ from the principal hash stored in the owner attestation. Caller-supplied identities are ignored.
3. The reviewer chooses only `CONFIRMED` or `CHALLENGED` and supplies a SHA-256 evidence digest plus a closed evidence kind. No email, JWT, free text, document, private URL or fiscal data is stored.
4. The event `EFFECT.INDEPENDENTLY_REVIEWED` uses WLF-AUDIT/1.4 and references the exact owner event ID and record hash. Only the latest owner reconciliation for that task/attempt/fencing/effect tuple can be reviewed. A given owner event may receive one review; a later owner attestation creates a new review target.
5. Migration 0009 adds an append-only `wlf_ai_audit_events_v14` table. D1 triggers validate the blocked task, review-required attempt, effect linkage, target owner event, latest reconciliation, hash linkage, chronological order and distinct principals. The same global audit-chain head is advanced transactionally.
6. Audit readers and the NEURALESE interpreter understand the mixed 1.0/1.1/1.2/1.3/1.4 chain. The recovery dossier exposes sanitized reviewer decisions without exposing effect keys or raw identities.
7. `CONFIRMED` means only that a different reviewer confirmed the owner attestation and its supplied evidence reference. It is not proof that the external effect did not occur. `CHALLENGED` requires further human investigation.
8. Neither decision mutates the task, attempt, lease, queue, technical effect ledger or recovery status. Both keep `BLOCKED/REVIEW_REQUIRED`, `manualReviewRequired=true`, `requeueEligible=false`, `executionStarted=false` and `sideEffects=false`.
9. No endpoint, cron, executor, automated retry, requeue, production Worker import or migration to remote D1 is added. Access identities are synthetic test fixtures only.

## Consequences

- A single owner cannot self-review an attestation.
- Every reviewer event is linked to the exact owner event under the global append-only hash chain.
- A newer owner attestation invalidates the previous review as the current assessment; the earlier review remains in history.
- A challenged review remains blocked, and a confirmed review is still only a second human attestation, not a technical resolution of the provider effect.
- The next phase must separately define what independently verifiable provider evidence, if any, could safely resolve a technical ledger state. Until then, no path in this ADR can release or execute a task.

## Validation

- SQLite tests apply migrations 0001–0009 and cover distinct identities, same-principal denial, unauthorized reviewer, tampered target hash, stale owner-event denial, CONFIRMED/CHALLENGED decisions, immutable audit events, mixed-chain verification, redaction and persistent blocking.
- Wrangler smoke exercises a synthetic owner and separate synthetic reviewer against a real local D1 database and proves that requeue remains denied.
- Full pull-request CI, local D1 migration checks and `npm run verify` must pass.
