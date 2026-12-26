# ADR 0033 — Cryptographic Owner Principal Attestation Verification

- Status: Accepted for isolated local implementation
- Date: 2026-12-26
- Depends on: ADR 0028 explicit human authorization, ADR 0031 durable owner receipts, ADR 0032 receipt-gated registry mutations

## Context

The current receipt ledger hashes registrar and approver labels and checks that the labels differ. This proves separation of supplied identifiers, but does not prove that either identifier was asserted by a trusted identity authority. A production trust boundary must not treat caller-supplied strings as authenticated identities.

## Decision

1. Define a compact, signed owner-principal attestation contract using Ed25519 (EdDSA) and a pinned local trust store keyed by kid.
2. Require exact issuer, audience and action binding; non-empty subject; UUID jti; issued-at and expiry claims; and a bounded lifetime (default maximum 300 seconds).
3. Reject unknown keys, malformed claims, invalid signatures, future-issued, expired, overlong, wrong-issuer, wrong-audience and wrong-action attestations.
4. Return only canonical verified claims and a SHA-256 fingerprint of the signed token. Do not log or persist the bearer token.
5. Keep the verifier deterministic and offline: the host supplies trusted public keys and the expected issuer/audience; no discovery endpoint, external identity provider, network request or credential is used.
6. Use synthetic Ed25519 keypairs in tests. Private keys exist only in test memory and are never committed.
7. Treat this verifier as an identity-proof primitive, not as a complete authorization decision or task execution permission.

## Consequences

- A future receipt-issuance integration can require two independently verified principals and bind their verified subjects to the action.
- This ADR does not claim that a real person has been authenticated. Production use remains blocked until the host identity boundary, trusted issuer, key rotation and real identity verification are deliberately configured.
- No automatic execution, retry, requeue or provider invocation is enabled.

## Validation

Offline tests cover valid signatures, token tampering, untrusted key IDs, malformed claims, issuer/audience/action mismatch, expiry, future issuance, excessive lifetime and invalid trust-store configuration.

No secrets, real identities, external IdP, network, D1 remote, DNS/domain change, production deletion, merge or deployment are part of this implementation.
