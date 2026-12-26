const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EMAIL_PATTERN = /^[^\s@]{1,128}@[^\s@]{1,190}$/;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function decodeBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('cloudflare_access_token_invalid');
  }
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJsonSegment(value) {
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
  } catch {
    throw new Error('cloudflare_access_token_invalid');
  }
  if (!isRecord(parsed)) throw new Error('cloudflare_access_token_invalid');
  return parsed;
}

function validAudience(claim, expected) {
  return typeof claim === 'string'
    ? claim === expected
    : Array.isArray(claim) && claim.length <= 20 && claim.includes(expected)
      && claim.every((item) => typeof item === 'string');
}

/**
 * Verifies a Cloudflare Access RS256 JWT against a server-configured JWKS.
 * The expected issuer, audience and owner email must come from trusted server
 * configuration; none are accepted from the caller or token as policy input.
 * The email is used only for the allowlist check. The audit identity is an
 * opaque SHA-256 digest of issuer + subject, never the raw email or JWT.
 */
export async function verifyCloudflareAccessIdentity(token, {
  issuer,
  audience,
  ownerEmail,
  jwks,
  now,
  cryptoApi = globalThis.crypto,
} = {}) {
  if (typeof issuer !== 'string' || !/^https:\/\//.test(issuer)
    || typeof audience !== 'string' || audience.length < 8 || audience.length > 512
    || typeof ownerEmail !== 'string' || !EMAIL_PATTERN.test(ownerEmail)
    || !isRecord(jwks) || !Array.isArray(jwks.keys) || jwks.keys.length < 1
    || jwks.keys.length > 50
    || !(now instanceof Date) || !Number.isFinite(now.getTime())
    || !cryptoApi || typeof cryptoApi.subtle?.importKey !== 'function'
    || typeof cryptoApi.subtle?.verify !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('cloudflare_access_configuration_invalid');
  }

  if (typeof token !== 'string' || token.length < 40 || token.length > 16_384) {
    throw new Error('cloudflare_access_identity_invalid');
  }
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('cloudflare_access_identity_invalid');

  const header = decodeJsonSegment(parts[0]);
  const claims = decodeJsonSegment(parts[1]);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string'
    || header.kid.length < 1 || header.kid.length > 256
    || (header.typ !== undefined && header.typ !== 'JWT')) {
    throw new Error('cloudflare_access_identity_invalid');
  }

  const jwk = jwks.keys.find((candidate) => isRecord(candidate)
    && candidate.kid === header.kid
    && candidate.kty === 'RSA'
    && (candidate.alg === undefined || candidate.alg === 'RS256')
    && (candidate.use === undefined || candidate.use === 'sig')
    && (candidate.key_ops === undefined
      || (Array.isArray(candidate.key_ops) && candidate.key_ops.includes('verify'))));
  if (!jwk) throw new Error('cloudflare_access_identity_invalid');

  let publicKey;
  let signatureValid = false;
  try {
    publicKey = await cryptoApi.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    signatureValid = await cryptoApi.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      publicKey,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1]),
    );
  } catch {
    throw new Error('cloudflare_access_identity_invalid');
  }
  if (!signatureValid) throw new Error('cloudflare_access_identity_invalid');

  const nowSeconds = Math.floor(now.getTime() / 1000);
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  const configuredOwnerEmail = ownerEmail.trim().toLowerCase();
  if (claims.iss !== issuer
    || !validAudience(claims.aud, audience)
    || typeof claims.sub !== 'string'
    || claims.sub.length < 1 || claims.sub.length > 512
    || /[\u0000-\u001f\u007f]/.test(claims.sub)
    || !EMAIL_PATTERN.test(email)
    || email !== configuredOwnerEmail
    || !Number.isSafeInteger(claims.exp)
    || claims.exp <= nowSeconds
    || (claims.nbf !== undefined
      && (!Number.isSafeInteger(claims.nbf) || claims.nbf > nowSeconds))
    || (claims.iat !== undefined
      && (!Number.isSafeInteger(claims.iat) || claims.iat > nowSeconds + 60))) {
    throw new Error('cloudflare_access_identity_invalid');
  }

  const principalBytes = await cryptoApi.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(issuer + '\n' + claims.sub),
  );
  const ownerPrincipalHash = Array.from(new Uint8Array(principalBytes),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (!HASH_PATTERN.test(ownerPrincipalHash)) {
    throw new Error('cloudflare_access_identity_invalid');
  }

  return Object.freeze({ ownerPrincipalHash });
}
