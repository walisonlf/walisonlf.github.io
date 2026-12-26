# ADR 0022 — Recovery Readiness Audit Invariants

- **Status:** Accepted for test hardening
- **Date:** 2026-12-26
- **Depends on:** ADR 0020 and ADR 0021

## Context

The readiness assessment derives the current owner decision from an append-only audit history. Its correctness depends on preserving prior attestations and selecting the newest decision for each effect without confusing it with the latest decision for another effect.

## Decision

1. Preserve every owner reconciliation event in the WLF-AUDIT chain; no update or deletion is permitted.
2. Select the current per-effect decision by its monotonic reconciliationNo, while retaining global audit-chain order for the dossier history.
3. Test a two-effect sequence where one effect has one decision and another has an unresolved decision followed by a later not-applied attestation.
4. Assert the full history remains visible, each per-effect count is correct, and the newest decision is selected only for its matching effect.
5. Keep the existing fail-closed behavior: BLOCKED/REVIEW_REQUIRED, requeueEligible=false, no execution, no side effects and no automatic retry.

## Scope

Tests and documentation only. No schema or migration change, runtime behavior change, endpoint, cron, executor, remote D1, Worker production change or deployment.

## Validation

The assertions run in the existing full pull-request verification workflow and use the synthetic SQLite/D1 test fixture only.
