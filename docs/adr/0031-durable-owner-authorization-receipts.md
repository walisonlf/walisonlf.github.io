# ADR 0031 — Durable Owner Authorization Receipts & Separation of Duties

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0027 and ADR 0029 (durable human authorization ledger)

## Context

Critical provider-trust changes need durable, narrowly scoped human approval. A transient boolean callback is not sufficient evidence that the exact action, provider, key fingerprint and fencing context were approved, nor does it prevent the same approval from being replayed across isolates.

## Decision

1. Persist an immutable receipt bound to the exact action, provider ID, SHA-256 public-key fingerprint, canonical scope hash and optional fencing token.
2. Store only hashes of the one-time nonce and principal identifiers. The raw one-time token is returned once and never persisted.
3. Require the registering principal and approving principal to be distinct. Principal identifiers must originate from a trusted host authentication boundary, never caller-supplied identity claims.
4. Limit receipt lifetime to 1 second–15 minutes (default 5 minutes). Expired receipts cannot be consumed.
5. Record consumption in a separate append-only table with a unique receipt primary key. The database uniqueness constraint is the cross-isolate single-use guard.
6. Commit receipt issue/consumption and their audit-chain events through the ADR 0027 D1 transaction coordinator. The existing hash chain remains continuous across the audit event vocabulary migration.
7. A scope mismatch, invalid token, expired receipt, same-person approval or replay fails closed. No action execution is performed by this module.
8. Fencing tokens are included in the canonical scope when supplied; a receipt for one token cannot authorize another.
9. Preserve RESERVED/UNKNOWN blocking and requeueEligible=false, executionStarted=false, automaticRetry=false. No executor, queue mutation, task retry, provider call or external network integration is introduced.

## Consequences

- Approval evidence is durable, time-bounded, action-specific, provider-specific and key-specific.
- One approval can be consumed at most once across independent D1 connections.
- Audit events are append-only and hash chained with the existing registry history.
- This module supplies a durable authorization primitive; production identity verification and call-site enforcement remain outside this local-only PR and require a separately reviewed integration.

## Validation

Local SQLite fixtures apply migrations 0010–0013, including the human authorization ledger (0012) before owner receipts (0013). Tests cover distinct principals, self-approval rejection, expiry, action/provider/key/scope divergence, fencing-token mismatch, token tampering, concurrent cross-isolate consumption, immutable receipt/consumption rows, audit integrity and unchanged blocked execution flags.
