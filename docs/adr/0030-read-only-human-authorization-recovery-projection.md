# ADR 0030 — Read-Only Human Authorization Recovery Projection

- **Status:** Accepted for isolated implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0024 and ADR 0029 (durable human authorization ledger)

## Context

ADR 0029 persists human authorization decisions in an independently verified WLF-AUTH event chain. Recovery review data remains in WLF-AUDIT. Operators need one sanitized view to understand whether a grant is missing, active, expired, consumed, revoked or superseded by newer evidence. A projection must not reinterpret authorization consumption as task execution or technical-effect resolution.

## Decision

1. Add a read-only reader that validates the complete recovery dossier and the complete WLF-AUTH chain before producing a projection.
2. Match each grant to the exact effect digest, attempt, fencing token, latest owner attestation and latest independent review.
3. Show only grant identifiers, event references, timestamps, digest values and state labels. Never show effect keys, raw nonces, Access tokens, emails or fiscal payloads.
4. Classify an unconsumed grant as active only while its exact owner/reviewer subject is still current and its expiry has not elapsed. A newer attestation/review makes an unconsumed grant SUPERSEDED. Expiry is reported separately.
5. Preserve terminal CONSUMED and REVOKED history as historical states; neither state grants runtime or queue permission.
6. Missing, truncated, inconsistent or unverifiable audit/authorization history fails closed. Cross-ledger snapshots are read sequentially and independently; they are not one atomic transaction. The projection exposes this boundary and requires a fresh human review before any decision.
7. Orphaned authorization events make the projection invalid even when both underlying chains are individually intact.
8. Every output remains blocked with `executionPermitted=false`, `requeueEligible=false`, `executionStarted=false`, `sideEffects=false` and `automaticRetry=false`.
9. This ADR adds no endpoint, UI route, executor, queue mutation, technical-effect mutation, retry, provider call, D1 remote configuration, real Access credential, production Worker, merge or deployment.

## Consequences

- Recovery evidence and human authorization can be reviewed together without merging their independent chains.
- Stale, expired, consumed and revoked grants are distinguishable for audit.
- The reader is purely observational. A future operational integration would require a separate ADR, threat review and explicit human authorization design.
