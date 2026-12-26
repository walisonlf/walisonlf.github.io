# ADR 0024 — Recovery Evidence Verification & Final Authorization Gate

- **Status:** Accepted for isolated implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0020, ADR 0021, ADR 0022 and ADR 0023
- **Related:** ADR 0023 (Independent Second-Person Review); this gate remains independently fail-closed and does not require or consume that optional reviewer attestation.

## Context

Owner attestations are useful audit inputs but are not independent proof that an external effect did not occur. The technical effect ledger has only RESERVED, COMMITTED and UNKNOWN states; RESERVED and UNKNOWN cannot be treated as proof of non-execution.

## Decision

1. Add a pure, read-only recovery evidence gate. It receives the already validated recovery dossier, evidence records and an injected independent evidence verifier.
2. Bind every evidence verification to task, attempt, fencing token, effect-key hash, NOT_APPLIED decision, evidence hash, owner event/hash and independent-review event/hash. Require the verifier to return the exact subject binding.
3. Require the latest owner attestation AND a matching latest `CONFIRMED` second-person review from WLF-AUDIT/1.4, bound to the exact owner event ID and record hash. A missing, challenged, stale or mismatched review fails closed; neither human attestation is accepted as technical provider proof.
4. Missing, duplicated, malformed, mismatched, unverifiable or verifier-error evidence fails closed.
5. A COMMITTED technical ledger is classified as EFFECT_APPLIED. RESERVED or UNKNOWN remains TECHNICAL_LEDGER_UNRESOLVED even if independent evidence verifies NOT_APPLIED. Evidence verification never mutates the ledger.
6. No status from this gate authorizes requeue. All outcomes keep blocked=true, ownerAuthorizationRequired=true, requeueEligible=false, executionStarted=false, sideEffects=false and automaticRetry=false.
7. No provider adapter, credentials, network call, endpoint, route, queue mutation, executor, retry, migration or production Worker integration is added. A real evidence-verifier adapter and a separate human authorization workflow require their own future review and PRs.

## Consequences

- The system can distinguish evidence that is absent, rejected, independently verified, or contradicted by the technical ledger.
- The final authorization boundary is explicit and fail-closed; verification alone never starts execution.
- Tests use a deterministic injected verifier and do not access external systems or D1.
