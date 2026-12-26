# ADR 0029 — Receipt-Gated Critical Registry Mutations & Local Integration Proof

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0027 cross-isolate audit coordinator and ADR 0028 durable owner authorization receipts

## Context

ADR 0028 created durable, short-lived, single-use authorization receipts, but the registry mutation call sites still accepted a boolean authorization callback. That left the receipt primitive disconnected from the actual trust changes. The integration must prove that the exact approved mutation, receipt consumption, and append-only audit evidence commit as one transaction.

## Decision

1. Remove the boolean authorization callback as a mutation authority. The registry requires the durable receipt service and a one-time authorization token on every critical mutation.
2. Bind registration receipts to `REGISTER_PROVIDER`, the provider ID, SHA-256 fingerprint of the proposed public key, key ID, validity interval, and optional fencing token.
3. Bind rotation receipts to `ROTATE_PROVIDER_KEY`, provider ID, fingerprint of the proposed replacement public key, key ID, validity interval, and optional fencing token.
4. Bind key-revocation receipts to `REVOKE_PROVIDER_KEY`, provider ID, current public-key fingerprint, key ID, key version, and optional fencing token.
5. Bind provider-revocation receipts to `REVOKE_PROVIDER`, provider ID, a SHA-256 fingerprint of the sorted active-key fingerprints, the exact active-key set, and optional fencing token.
6. Prepare receipt consumption without committing it separately. Submit the receipt-consumption insert, registry mutation statements, and corresponding receipt/mutation audit events to the ADR 0027 transaction coordinator as one D1 batch. A failure in any statement rolls back all three.
7. Enforce single-use and revocation again inside SQLite: unique receipt consumption, exact scope and expiry guard, and a revocation guard in the same transaction. Receipt revocation is append-only and hash-chain audited.
8. Fail closed for absent, malformed, expired, revoked, consumed, wrong-action, wrong-provider, wrong-key, wrong-fingerprint, wrong-scope, or wrong-fencing-token receipts.
9. Keep approvals as evidence only. An authorized mutation updates registry trust metadata only; it does not start a task, execute an effect, enqueue work, requeue a task, or call a provider.
10. Preserve `RESERVED` and `UNKNOWN` effect states and the closed flags `requeueEligible=false`, `executionStarted=false`, and `automaticRetry=false`.

## Consequences

- Provider registration, key rotation, key revocation, and provider revocation cannot mutate trust without a receipt for the exact operation.
- A receipt can be consumed at most once across independent database connections.
- Mutation, receipt consumption, and both audit records are atomic; a failed mutation does not burn approval evidence.
- A separate append-only revocation record invalidates an unconsumed receipt without changing its immutable receipt row.
- Production identity verification remains a host responsibility. Synthetic principal fixtures prove separation of duties but do not authenticate real people.

## Validation

Offline SQLite/D1-compatible fixtures apply migrations 0010–0013. Integration tests cover missing and exact receipts, action/provider/key/fingerprint/scope/fencing mismatches, expiry, revocation, invalid tokens, distinct principals, all four critical mutation types, sequential and cross-isolate replay, rollback after an intermediate statement, independent hash-chain verification, tamper detection, and unchanged `RESERVED`/`UNKNOWN` execution guards.

No D1 remote database, remote migration, real identity, Cloudflare Access, real provider, external network, Worker execution, automatic retry, merge, or deployment is used.
