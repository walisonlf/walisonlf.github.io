# ADR 0034 — Durable Registry Mutation Idempotency & Crash Recovery Proof

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0027, ADR 0031, ADR 0032 and ADR 0033

## Context

ADR 0032 makes owner receipt consumption, critical registry mutation and audit append atomic. A client can still lose the response after the database commits. Without a durable operation result, a retry sees an already-consumed receipt and cannot distinguish a completed operation from an interrupted attempt.

## Decision

1. Derive a deterministic idempotency key from receipt ID, operation name and SHA-256 request fingerprint.
2. Bind the request fingerprint to provider, operation and canonical mutation inputs, including key fingerprint, scope and fencing token. Never persist the raw nonce or authorization token.
3. Insert an immutable idempotency row containing a sanitized result projection in the same transaction as receipt consumption, registry mutation and append-only audit events.
4. A retry with the same receipt and exact fingerprint returns the stored result before attempting receipt consumption. Reuse of that receipt with different operation inputs fails closed.
5. A failure before commit rolls back the idempotency row, receipt consumption, registry mutation and audit events together. A lost response after commit is recovered by reading the immutable row.
6. Concurrent retries race on unique constraints; exactly one transaction commits and matching retries resolve to the same stored result.
7. Recovery is observational only: no queue operation, requeue, executor, provider call, automatic retry or side effect is initiated.

## Validation

SQLite/D1-compatible local fixtures prove sequential replay, cross-isolate concurrent replay, same-receipt/different-fingerprint rejection, rollback before commit and response-loss recovery after durable commit. The audit hash-chain remains valid and RESERVED/UNKNOWN, requeueEligible=false, executionStarted=false and automaticRetry=false remain unchanged.

No remote D1, real identity, Access association, secrets, DNS, production Worker, deployment or paid service is used.
