# ADR 0036 — Durable cross-isolate executor reservations

- **Status:** Integrated in the D1 lease-claim transaction behind explicit opt-in flags; remote D1 and all execution remain disabled.
- **Date:** 2026-12-26
- **Decision:** Add D1 primitives for atomic execution reservations, quota accounting and single-use R2/R3 approval nonces. Keep every agent contract disabled and do not register handlers.

## Context

The existing executor authorization gate uses an in-memory quota object (calls, taskCalls, activeByAgent, and usedApprovalNonces). This is suitable only for isolated tests. It is not a cross-isolate ledger: concurrent Workers can each observe independent counters, and a failed D1 lease commit can leave memory counters consumed.

Migrations 0012–0016 already provide durable owner authorization/recovery records, one-time receipts, revocations and owner-principal attestation consumption. Those records have narrower semantics and are not the generic per-execution quota ledger.

## Decision

Migration 0017 adds:
- An append-only quota event for each accepted reservation.
- A D1 reservation row tied to task, attempt, fencing token, agent, action, tool, resource, operation, risk, environment, canonical payload SHA-256 and authenticated principal hash.
- Database-side checks for per-agent rolling-minute quota, per-task quota and active concurrency.
- A single-use approval nonce table bound to owner principal, agent, action, resource, environment, payload hash and expiry.
- A database trigger that consumes an approval nonce as part of the same reservation insert; replay, expiry or any binding mismatch aborts the insert.
- A controlled ACTIVE → RELEASED transition. Quota events remain immutable.

The D1 batch operation executes the reservation insert and trigger effects atomically. A failed insert must not consume the nonce or quota event. The adapter returns executionStarted: false and never invokes a handler.

## Security boundaries

- issueApprovalNonce now verifies the Cloudflare Access JWT inside the D1 adapter using server-configured issuer, audience, owner email and JWKS. It does not accept ownerVerified, ownerPrincipalHash, nonce, or timestamps from the caller.
- The server generates the nonce with Web Crypto, persists only its SHA-256 hash, and returns the raw nonce once to the trusted caller. The identity hash is derived from the verified Access issuer + subject.
- Access token material is never persisted or included in audit records. A missing Access configuration or invalid token fails closed.
- R0/R1 reservations must not carry an approval nonce. R2/R3 reservations must carry one.
- The database compares all approval bindings and expiry at consumption time.
- Unknown action/tool/resource, disabled contract, missing D1 binding, invalid principal, missing approval or failed audit must deny.
- No model, network, queue dispatch, publication, messaging, payment, tax-document issue, production write or external handler is enabled.

## Deliberately not done

The adapter is now called by createD1LeaseStorage.claimTask only when durableReservations.enabled=true. The reservation INSERT is appended to the same db.batch() as the attempt/lease claim, WLF-AUDIT append and lease event. Migration 0018 adds an immutable owner nonce issuance event; nonce row + issuance event are inserted in one D1 batch. R2/R3 nonce consumption is triggered by the reservation INSERT in the same lease/audit transaction. No real handler is registered. No D1 remote binding, database creation, migration apply, queue, scheduled trigger or agent activation is configured.

## Validation required before integration

1. Apply migrations 0001–0017 to a disposable local D1 database.
2. Prove two concurrent reservations at concurrency=1 yield exactly one winner.
3. Prove the minute/task quota boundaries, expiry, wrong owner/action/resource/environment/payload, nonce replay and fencing mismatch all fail closed.
4. Force a batch failure and prove the nonce remains unused and no quota event/reservation remains.
5. The code path now integrates reservation + lease + audit in one D1 batch; real SQLite integration tests verify owner-bound R2 claim, nonce consumption, missing nonce denial and rollback after forced audit failure.
6. A separate local in-memory R0/R1 simulation is available; it is not the D1-backed production executor and never invokes a handler. Real contracts remain disabled until a separate owner-approved activation ADR.

## Rollback

Do not drop append-only tables or delete audit records. Disable the future executor integration via its server-side kill switch and keep contracts disabled. Migration 0017 is additive and does not change existing task, approval, audit or production Worker behavior.
