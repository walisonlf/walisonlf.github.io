# ADR 0028 — Explicit Human Authorization Grant

- **Status:** Accepted for isolated implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0022, ADR 0023 and ADR 0024

## Context

A verified recovery dossier and independent evidence are prerequisites for a human decision, not authorization to perform an operation. Human approval must be explicit, narrowly scoped, time-bounded, attributable and resistant to replay. It must not be inferred from an owner attestation, a second-person review, a successful evidence check, or a prior approval.

## Decision

1. Introduce a pure, read-only grant evaluator. It accepts an explicit grant, the exact expected subject, the evidence-gate result, a deterministic clock and replay observations supplied by a future trusted append-only ledger.
2. Bind the grant to one operation and the exact task, attempt, fencing token, effect-key hash, owner attestation, independent review, decision and evidence digest. Extra, missing or divergent subject fields fail closed.
3. Require distinct non-empty owner and reviewer identities. The reviewer identity must match the independent review actor supplied by the verified review context; self-review is rejected.
4. Require explicit APPROVE, a non-empty grant ID, a high-entropy nonce, an issuance time not in the future, and an expiry after now but no more than 15 minutes after issuance. Revocation, duplicate grant IDs, or duplicate nonces fail closed.
5. The caller must supply replay observations from a trusted append-only authorization ledger. This implementation does not create or mutate that ledger; missing replay observations fail closed.
6. A grant is only a recorded authorization decision. It never invokes an executor, changes a queue, requeues a task, mutates a lease, writes an effect ledger, or triggers a retry. All outcomes keep executionPermitted=false and requeueEligible=false.
7. RESERVED and UNKNOWN remain unresolved; COMMITTED remains effect-applied. None can be converted into permission by this grant evaluator.
8. Tests use synthetic identities, deterministic timestamps and in-memory replay observations. No real identity provider, credentials, remote D1, provider, network, production Worker, migration, merge or deployment is introduced.

## Consequences

- Approval becomes explicit, attributable, scoped, short-lived and non-replayable when integrated with a trusted append-only ledger.
- This isolated evaluator can validate grant shape and policy but cannot establish durable replay protection by itself.
- A later, separately reviewed implementation must provide durable append-only grant storage and revocation semantics before any operational use.
