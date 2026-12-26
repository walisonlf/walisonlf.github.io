# ADR 0026 — Durable Human Authorization Ledger

- **Status:** Accepted for isolated implementation
- **Date:** 2026-12-26
- **Depends on:** ADR 0022, ADR 0023, ADR 0024 and ADR 0025

## Context

ADR 0025 deliberately introduced a pure grant evaluator. It can validate a narrowly scoped human decision, but its replay observations are only as trustworthy as the caller that supplies them. A validated object is not a durable record: process restarts, concurrent requests, duplicate submissions and revocation races require a persistent authority.

## Decision

1. Add a separate append-only D1 authorization event chain using protocol `WLF-AUTH/1.0`. It has its own chain-head table and does not modify or merge into the existing `WLF-AUDIT` chain.
2. Persist only digests and references: grant ID, nonce hash, exact subject hash, authorization evidence hash, owner event/hash, independent-review event/hash, and owner/reviewer principal hashes. Raw nonces, access tokens, emails, documents and fiscal payloads are never stored.
3. Permit exactly three event types: `AUTHORIZATION.GRANT_ISSUED`, `AUTHORIZATION.GRANT_CONSUMED` and `AUTHORIZATION.GRANT_REVOKED`. Grant issuance is bound to the latest owner attestation and its matching `CONFIRMED` independent review. The owner and reviewer must remain distinct.
4. The initial grant is valid for one operation (`RECOVERY_REQUEUE`), one decision (`APPROVE`), one exact subject and at most 15 minutes. Unique constraints prevent grant-ID, nonce and review-event reuse. One terminal event (consume or revoke) is allowed per grant.
5. Every append includes the previous hash. Database triggers compare it to the current chain head and advance the head in the same transaction. Unique constraints and transition triggers serialize concurrent consume/revoke attempts; one terminal transition can win. Event rows cannot be updated or deleted.
6. A read-only inspector verifies the complete event sequence, event hashes, legal transitions, event counts and persisted chain head. Missing tables, truncated histories, duplicate events, hash mismatches, gaps or head disagreement fail closed.
7. The writer authenticates the owner using the existing server-configured Cloudflare Access verifier and binds the reviewer to the persisted independent-review event. Caller-supplied identities are never authoritative.
8. Consuming a grant means only that its one-time authorization record has been consumed. It does **not** requeue a task, start execution, mutate leases, touch the technical effect ledger, call a provider, enqueue work or trigger retry.
9. `RESERVED`, `UNKNOWN` and `COMMITTED` remain blocked. This ledger cannot turn unresolved or applied technical effects into `NOT_APPLIED`.
10. This implementation is isolated: local D1 migrations and synthetic identities only. No route, cron, executor, retry, real Access configuration, credential, remote D1, production Worker, merge or deployment is added.

## Consequences

- Authorization decisions survive restarts and are auditable independently of operational execution.
- Duplicate nonces and grants, replay, revocation and concurrent terminal transitions are governed by durable database constraints rather than caller-provided arrays.
- The separate chain can be independently inspected without changing historical `WLF-AUDIT` records.
- A future separately reviewed integration may consume the verified record as an input to a human-controlled workflow, but this ADR grants no execution permission.
