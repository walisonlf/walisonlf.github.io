# ADR 0032 — Receipt-Gated Critical Registry Mutations & Local Integration Proof

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0027 cross-isolate audit coordinator, ADR 0029 durable human authorization ledger, ADR 0030 read-only recovery projection, and ADR 0031 durable owner authorization receipts

## Context

ADR 0031 created durable, short-lived, single-use owner authorization receipts, but critical provider-trust mutations still relied on a boolean host callback. That left the receipt primitive disconnected from the actual registry operations. The exact approval, mutation, receipt consumption, and audit evidence must commit atomically.

## Decision

1. Remove the boolean authorization callback as a mutation authority. The registry requires the durable receipt service and a one-time token for every critical trust mutation.
2. Bind registration receipts to `REGISTER_PROVIDER`, provider ID, SHA-256 fingerprint of the proposed public key, key ID, validity interval, and optional fencing token.
3. Bind rotation receipts to `ROTATE_PROVIDER_KEY`, provider ID, fingerprint of the proposed replacement key, key ID, validity interval, and optional fencing token.
4. Bind key-revocation receipts to `REVOKE_PROVIDER_KEY`, provider ID, current key fingerprint, key ID, key version, and optional fencing token.
5. Bind provider-revocation receipts to `REVOKE_PROVIDER`, provider ID, SHA-256 fingerprint of the sorted active-key fingerprints, exact active-key set, and optional fencing token.
6. Prepare consumption without committing it separately. Submit receipt consumption, registry mutation statements, and receipt/mutation audit events to the ADR 0027 coordinator as one D1 batch. Any failed statement rolls back the entire transaction.
7. Enforce single-use and revocation again inside SQLite: unique receipt consumption, scope/expiry guard, immutable revocation record, and cross-isolate guards preventing consumption of revoked receipts or revocation of already consumed receipts.
8. Fail closed for absent, malformed, expired, revoked, consumed, wrong-action, wrong-provider, wrong-key, wrong-fingerprint, wrong-scope, and wrong-fencing-token receipts.
9. Keep approvals as evidence only. An authorized registry mutation updates trust metadata; it does not start a task, execute an effect, enqueue work, requeue a task, or call a provider.
10. Preserve `RESERVED` and `UNKNOWN` and the closed flags `requeueEligible=false`, `executionStarted=false`, and `automaticRetry=false`.

## Consequences

- Registration, rotation, key revocation, and provider revocation cannot mutate trust without a receipt for the exact operation.
- One receipt can be consumed at most once across independent database connections.
- Mutation, receipt consumption, and audit records are atomic; failed mutation attempts do not burn approval evidence.
- Revocation is append-only and invalidates unconsumed receipts without mutating the immutable receipt row.
- Production identity verification remains a host responsibility. Synthetic principal fixtures prove separation of duties but do not authenticate real people.

## Validation

Offline SQLite/D1-compatible fixtures apply migrations 0010–0014. Tests cover missing and exact receipts, action/provider/key/fingerprint/scope/fencing mismatches, expiry, revocation, invalid tokens, distinct principals, all four critical mutation types, sequential and cross-isolate replay, rollback after an intermediate statement, independent hash-chain verification, tamper detection, and unchanged `RESERVED`/`UNKNOWN` execution guards.

No D1 remote database, remote migration, real identity, Cloudflare Access, real provider, external network, Worker execution, automatic retry, merge, or deployment is used.
