# ADR 0027 — Cross-Isolate Registry Concurrency & Audit Integrity

- **Status:** Accepted for isolated local proof
- **Date:** 2026-12-26
- **Depends on:** ADR 0026 and PR #356

## Decision

1. Add a D1 transaction coordinator that builds the audit event hash chain from the persisted head and commits registry mutations plus their append-only event rows in one D1 batch.
2. Treat the database head trigger as a cross-isolate compare-and-swap. If another isolate advances the head after it was read, the complete batch rolls back; the coordinator rereads the head, rebuilds the hashes, and retries only the database transaction within a strict bounded limit.
3. Keep the per-instance promise queue only as a local optimization. Correctness must come from the shared database transaction and head guard, not an in-memory mutex.
4. Expose an independent verifier that recomputes each record hash, validates every previous-hash link, and checks the persisted head hash and version.
5. Keep evidence replay decisions immutable. A unique provider/evidence ID collision rolls back the attempted decision and its audit event; a separate rejection transaction records the replay attempt without overwriting the first ledger row.
6. Do not retry tasks, effects, provider calls, or execution. The bounded retry applies only to a rolled-back database transaction after a transient head/SQLite write conflict.

## Validation

Local tests use multiple independent SQLite connections to the same temporary database file (separate registry/coordinator instances), not one shared in-memory connection. They cover concurrent audit writers, atomic rollback, duplicate replay with distinct fencing tokens, concurrent key rotation/provider revocation/evidence rejection, and independent tamper detection.

The tests use migration 0010 only in temporary local SQLite files. No D1 remote migration, provider connection, network request, credential, secret, production Worker or Cloudflare Access integration is involved.
