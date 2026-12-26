# ADR 0021 — Owner Recovery Readiness Assessment

- **Status:** Accepted for implementation in PR #350
- **Date:** 2026-12-26
- **Depends on:** ADR 0018, ADR 0019 and ADR 0020

## Context

The owner recovery review dossier already validates the task, attempts, technical effect ledger and mixed WLF-AUDIT chain. Owner Effect Reconciliation (ADR 0020) adds append-only attestations per effect. A dossier that merely lists those attestations still leaves a reviewer to determine whether every effect has a latest decision and whether the set is complete.

The readiness view must make that completeness explicit without turning an owner statement into proof that an external effect did not occur.

## Decision

1. Extend the existing read-only D1 recovery dossier with an owner-reconciliation summary and a per-effect latest-attestation projection. Effects are matched internally by task, attempt, fencing token and effect key; public output exposes only the SHA-256 effect-key hash.
2. Use the global audit-chain order and the per-effect monotonic reconciliation number to identify the latest attestation. Preserve each earlier append-only event in the audit history.
3. Report one of the following statuses: `AUDIT_INCONSISTENT`, `NO_EFFECT_RECORDS`, `EFFECT_APPLIED`, `OWNER_RECONCILIATION_INCOMPLETE`, `OWNER_REVIEW_UNRESOLVED`, or `OWNER_ATTESTED_NOT_APPLIED_TECHNICAL_LEDGER_UNRESOLVED`.
4. If any latest attestation is `APPLIED`, report an applied effect. If an effect has no attestation, report an incomplete review. If any latest attestation is `UNRESOLVED`, keep the review unresolved. Only when every latest attestation is `NOT_APPLIED` may the summary describe the owner's complete no-effect attestation.
5. Even in the all-`NOT_APPLIED` case, the task remains `BLOCKED/REVIEW_REQUIRED`: technical ledger states `RESERVED` and `UNKNOWN` remain unresolved. The summary always sets `requeueEligible=false`, `executionStarted=false`, `sideEffects=false` and `manualReviewRequired=true`.
6. An invalid or truncated audit snapshot fails closed as `AUDIT_INCONSISTENT`. This assessment is not an approval, does not change the task, attempt, lease, queue, effect ledger or audit chain, and does not call the owner requeue adapter.
7. No migration is required. No endpoint, cron, executor, automatic retry or Worker production import is added.

## Consequences

- The reviewer can see which effects lack owner decisions and which latest decisions are applied, unresolved or owner-attested not applied.
- Earlier attestations remain visible and tamper-evident; a later attestation supersedes only the per-effect *current assessment*, not the history.
- The assessment cannot release a task. An owner attestation is not an independently verified change to the technical effect ledger.
- The D1/Wrangler smoke checks that the assessment is read-only and that an unresolved effect remains blocked.

## Validation

- Unit/integration tests cover multiple effects, partial reconciliation, unresolved decisions, all-effects `NOT_APPLIED`, redaction and persistent blocking.
- Local Wrangler D1 smoke validates the same assessment against a real local D1 database.
- Full pull-request CI and `npm run verify` must pass; no remote D1 or production resource is used.
