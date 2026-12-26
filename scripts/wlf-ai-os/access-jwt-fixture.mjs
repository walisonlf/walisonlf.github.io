// Test-only Cloudflare Access signing material. Never use in a deployed Access app.
// This public repository fixture intentionally contains no production credential.
const PRIVATE_JWK = {
  kty: 'RSA',
  kid: 'wlf-test-key-1',
  alg: 'RS256',
  n: '2sATyRaqMpUOmyQoQmSEO46hz6stetZ2v_7g7QPKMMvVzKAW3xMcJ6mZNYCQ3lek_DKY9S11oT4XDvbjFksNJoZCgfq_aqTwZawYfCCKPgZNotVZ96K9ZJZZR48s9z_qaR51I9o4C8SVHD9Vvm-KNAHZ7ZbiQSy-AEiosdK1ZIlLR4O5k7xvRPDYFsj6GwBcAt3-xvpKCob2SN9kRp1YzquU1AOHhPe18pcjhLqXR6hHsNA_TaBw8V31YQK_soyrcKf_0aiy6oF37P7NYPHVwAnN5A0cC53FYp_t1aSDGdjhjuoJJSNpDvJdfRTTSgc_zoGC_4q91Wq0YwheTxj6oQ',
  e: 'AQAB',
  d: 'DtW84cPIOhLywSG0G0CO2S0kmx1MQcrelcm2vkwl_6YrMyveMTWuEKCHU-IKsRF3jmTuC56QHiXEUY77uozPcP_k7cSwC47xAKwpou1gArHRvQvEBK_EMVii6F_02DW883EN16caau3jgN1otrgAwuMnQN4dLPdYUVOcIScdhxpKYlxQY7E_Wwb9tIlzoMc-MAemGU0WEXBX6oh1p7UrxEr5UfGlpSf6eZah_QduQtloQggoMlBXRbCA3EH4mSagK4LBnqnuMsh47HPK8wlgbb4rvnoB55wDbzoCidHQlWq3bk52Rh2tx9NF65uJhcfv9Mx3s6ljb9v0Km2wl1Y1YQ',
  p: '9crgWOrOnKeJr_-xktjQ34kgVcNt6i8advObAhQFRB7hyebvGqx2Fe_QhTBBS9C-5XR9K9WWjts6tctxpYkU_Qu7xPfsxxQGhr2Y-Lj97umrIN1mXdAoJEldP6h7bh0kmvaDlHrU9ctO1wWCFVolX8CbINOKtUcyfbEUEc6sTOk',
  q: '49W0PWFEgcIo_lugInFlQdLimkzVL_2dNLhnE4lDH5M0hIQFRXzql5j1s5Mlf_qaSzMOUXKJJNBA_ts-KuM2WFyh-hWxKHpBA58KoL154S-Oe-oCkCzGwV6G3Nd2EaltWdxm_4-6I1hQVncHSV3XdwIncRyHjxB8lSLMsr0lTPk',
  dp: 'URaWPx9v_GSVWxf7CFw5RJXjsgegWnMhwv6JM_1Q43FgwhBK77zX1FLisx4BXLbIU8DDjtOPMSAIVXOB0b_Qyc62Krw0RFVJ9efU8LFvLQOv7k68d9S1eYsulVLLLb-1lN4g-LoxScnB_9QUX2D3FYjgZMsFZtrPQIJMAbfyRgk',
  dq: 'ybS4JqNHiG2B53bs9bFYyQbP8XVWRG-Oz072irg6AelMVImhNRzbgC0-UaZTS9Ns6GiiI394ZWwuLrOhfUy9H0ubZ5Huzvw1NOSH_zjgf3mf9pp9fHD34dgzI69pa0eJdUYItfbj_0i_j10_yTdYe5cfnid46DLbaRlvCkski9k',
  qi: 'jXro7dFZITejfMZsTOjMdamJtLqA0JBS9wPCIL8U_S47Fr1xp0aLyZgDXSA8GqpXnGnTcSNj9eOc4Q_g6LXnCg005hFJcpDfM6vpkqiccm-HZDzI9rtbvVG2r0kXJV6XvHVNKEAN-efzWUza7QxxJSN6jkzoqdwHZW4hIHVZnaw',
};

const PUBLIC_JWK = Object.freeze({
  kty: 'RSA',
  kid: 'wlf-test-key-1',
  alg: 'RS256',
  use: 'sig',
  n: PRIVATE_JWK.n,
  e: PRIVATE_JWK.e,
});

export const TEST_OWNER_ACCESS_CONFIG = Object.freeze({
  issuer: 'https://wlf-test.cloudflareaccess.com',
  audience: 'wlf-test-app-audience',
  ownerEmail: 'owner@example.test',
  jwks: Object.freeze({ keys: Object.freeze([PUBLIC_JWK]) }),
});

// Separate allowlist identity for dual-control tests; synthetic key material only.
export const TEST_REVIEWER_ACCESS_CONFIG = Object.freeze({
  ...TEST_OWNER_ACCESS_CONFIG,
  ownerEmail: 'reviewer@example.test',
});

function base64Url(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/**
 * Generates signed, expiring tokens solely for local/CI tests.
 * @param {{now?: Date, email?: string, subject?: string, issuer?: string, audience?: string, cryptoApi?: Crypto}} [options]
 */
export async function createTestOwnerAccessJwt({
  now = new Date(),
  email = TEST_OWNER_ACCESS_CONFIG.ownerEmail,
  subject = 'wlf-test-owner-subject',
  issuer = TEST_OWNER_ACCESS_CONFIG.issuer,
  audience = TEST_OWNER_ACCESS_CONFIG.audience,
  cryptoApi = globalThis.crypto,
} = {}) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('invalid_test_access_clock');
  }
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: PRIVATE_JWK.kid }));
  const payload = base64Url(JSON.stringify({
    iss: issuer,
    aud: audience,
    sub: subject,
    email,
    iat: nowSeconds,
    nbf: nowSeconds - 1,
    exp: nowSeconds + 300,
  }));
  const signingInput = header + '.' + payload;
  const key = await cryptoApi.subtle.importKey(
    'jwk',
    PRIVATE_JWK,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await cryptoApi.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    key,
    new TextEncoder().encode(signingInput),
  );
  return signingInput + '.' + base64Url(signature);
}


/** Generates a distinct synthetic Access identity for second-person review tests. */
export async function createTestReviewerAccessJwt(options = {}) {
  return createTestOwnerAccessJwt({
    ...options,
    email: options.email ?? TEST_REVIEWER_ACCESS_CONFIG.ownerEmail,
    subject: options.subject ?? 'wlf-test-reviewer-subject',
  });
}
