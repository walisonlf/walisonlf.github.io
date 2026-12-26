# ADR 0026 — Provider Trust Registry & Replay Protection

- **Status:** Accepted for isolated local implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0025 and PR #355

## Decision

1. Keep a local D1 trust registry of explicitly authorized provider IDs and public Ed25519 keys, pinned by SHA-256 fingerprint and monotonically increasing key version.
2. Registry registration, rotation and revocation require a host-supplied explicit owner authorization callback. No provider discovery or self-registration is possible.
3. Key rotation revokes the prior active version before activating the next version. Key and provider revocation are persisted and checked before signature verification.
4. Persist first-seen (providerId, evidenceId) in a unique replay ledger. Accepted and rejected first-seen evidence IDs are immutable; repeated IDs append a rejection event and never overwrite the original ledger row.
5. Append registry, key lifecycle and evidence acceptance/rejection events to a hash-chained append-only audit stream with a database-enforced head guard. Raw signatures and private keys are never stored.
6. Evidence remains bound to task, attempt, fencing token, owner attestation and independent review by WLF-EVIDENCE/1.0. Trust verification does not mutate the technical effect ledger or authorize execution/requeue.

## Security boundary

This PR contains no provider adapter, outbound network call, credential, secret, Access integration or production Worker change. Public key material and synthetic test keys only. D1 migration 0010 is applied only to in-memory/local test databases. Registry APIs are not exposed as runtime endpoints.

## Validation

Integration and concurrency tests cover explicit owner authorization, allowlisting, pinned fingerprints, key rotation, key/provider revocation, key expiry, evidence replay, concurrent duplicate evidence IDs, fencing token binding, append-only audit hash chain, and fail-closed recovery invariants for RESERVED/UNKNOWN.
