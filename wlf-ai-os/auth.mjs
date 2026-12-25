/**
 * Identidade administrativa verificada pelo Cloudflare Access.
 * Passe somente o ctx.access recebido diretamente pelo handler do Worker.
 * Nunca construa este objeto a partir de headers, cookies ou dados do browser.
 */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** @param {unknown} value */
function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/**
 * Resolve o principal proprietário usando a identidade do runtime Access.
 * Retorna somente o papel; o e-mail não é propagado para eventos de auditoria.
 * @param {{getIdentity?: () => Promise<{email?: string}>} | undefined} access
 * @param {string | undefined} ownerEmail E-mail fixado na configuração do Worker.
 * @returns {Promise<Readonly<{actor: 'owner'}> | null>}
 */
export async function resolveOwnerPrincipal(access, ownerEmail) {
  const expectedEmail = normalizeEmail(ownerEmail);
  if (!expectedEmail || !isRecord(access) || typeof access.getIdentity !== 'function') return null;

  let identity;
  try {
    identity = await access.getIdentity();
  } catch {
    return null;
  }

  if (!isRecord(identity)) return null;
  const authenticatedEmail = normalizeEmail(identity.email);
  if (!authenticatedEmail || authenticatedEmail !== expectedEmail) return null;

  return Object.freeze({ actor: 'owner' });
}
