# ADR 0025 — Signed External Evidence Provider Contract

- **Status:** Accepted for contract-only implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0022, ADR 0023 and ADR 0024

## Context

WLF-AUDIT/1.4 records a distinct second-person review, while the recovery evidence gate requires independent technical evidence. A future provider may supply signed evidence, but no provider is connected or trusted merely because its response claims to be verified.

## Decision

1. Define WLF-EVIDENCE/1.0 as a strict, versioned envelope with provider ID, evidence ID, issue/expiry timestamps, signature algorithm and a bound subject.
2. The subject binds task ID, attempt ID, fencing token, effect-key hash, latest owner attestation event/hash, latest independent reviewer event/hash, decision and evidence hash.
3. The host supplies an explicit provider allowlist and an injected signature verifier. Only Ed25519 is accepted by this contract. A provider-supplied verified flag is ignored; extra fields are rejected.
4. Enforce canonical signing-payload property order, bounded evidence lifetime, clock skew, identifier/hash formats and an idempotency key derived from provider ID plus evidence ID.
5. The contract is pure and offline: it performs no network access, persistence, D1 writes, secret retrieval or provider calls. The injected verifier is a test seam until a separate provider-specific adapter is reviewed.
6. A future adapter must pin provider signing keys, protect key rotation, persist replay/idempotency state, append a verifiable audit event, and handle key revocation and evidence expiry. Those concerns are deliberately outside this PR.
7. The contract never changes the technical effect ledger. RESERVED and UNKNOWN remain unresolved; COMMITTED remains applied. Verification does not authorize requeue, execution or retry.

## Validation

- Contract tests cover allowlisting, signature verification, exact subject binding, fencing tokens, expiry, maximum lifetime, unknown fields and concurrent verification.
- D1 integration tests apply migrations 0001–0009 locally, create owner and second-person WLF-AUDIT/1.4 events, normalize a signed synthetic provider envelope, run the evidence gate and assert RESERVED/UNKNOWN remain blocked.
- No real provider, credentials, external service, remote D1 or production Worker is used.
