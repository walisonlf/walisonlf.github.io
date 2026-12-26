# ADR 0035 — Attested Owner Receipt Issuance & Atomic Principal Replay Protection

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0031 durable owner authorization receipts, ADR 0032 receipt-gated critical registry mutations, ADR 0033 cryptographic owner principal attestations, ADR 0034 durable registry mutation idempotency

## Context

ADR 0034 introduced an offline Ed25519 verifier, but a verifier primitive alone does not protect receipt issuance. The receipt ledger must consume two verified, distinct principal attestations atomically with the receipt and its audit event. Otherwise signed attestations could be replayed to mint multiple receipts or be consumed without the corresponding approval record.

## Decision

1. Require a configured principal-attestation verifier when constructing the durable receipt service.
2. Replace caller-supplied registrar/approver strings with signed attestations verified for the exact registry action.
3. Derive principal hashes only from verified subjects and enforce registrar != approver.
4. Persist only hashes of each attestation jti, issuer, audience, action and subject, plus the token fingerprint, consumption time and expiry, in an immutable, unique ledger.
5. Consume both jtis, insert the durable owner receipt and append the receipt-issued audit event in one cross-isolate coordinator transaction.
6. Treat unique-jti conflicts as replay and fail closed. A failed receipt insert rolls back both attestation consumptions and the audit event.
7. Never persist bearer attestations or private keys. Synthetic signing keys remain test-only and ephemeral.
8. Keep receipt consumption for registry mutations as defined by ADR 0032. Principal attestations do not authorize task execution, requeue, retry or provider calls.

## Consequences

- A signed registrar and a different signed approver must authorize the same exact action.
- Each principal attestation is single-use across database connections.
- Attestation consumption and receipt issuance are atomic.
- Real identity-provider trust, key rotation and production issuer configuration remain a separate manual readiness gate; synthetic fixtures are not real authentication.

## Validation

Local SQLite/D1-compatible tests cover valid issuance, self-approval rejection, wrong action/issuer/audience, expiry, tampering, untrusted key IDs, replayed jti, cross-instance issuance and rollback after attestation insertion but before receipt insertion. The full repository verification pipeline is required.

No remote D1, real identity, secrets, external IdP/network, DNS/domain change, production deletion, merge to main or deployment is used.
