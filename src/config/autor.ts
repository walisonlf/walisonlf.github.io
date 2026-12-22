/**
 * Autor assinado do conteúdo editorial da WLF (guias, Radar e glossário).
 * Fonte única da assinatura pública — sem foto, por decisão do responsável.
 * O número de registro foi fornecido pelo próprio titular em 22/12/2026.
 */
import { site } from './site';

export const autor = {
  nome: site.responsavel,
  cargo: site.responsavelCargo,
  /** Assinatura pública exatamente como informada pelo titular. */
  registro: 'CRC MG-132497/O',
  url: `${site.url}/sobre/`,
  linkedin: site.linkedin,
} as const;

/** "Walison Leopoldino Ferreira — CRC MG-132497/O" */
export const assinaturaAutor = `${autor.nome} — ${autor.registro}`;

/**
 * JSON-LD Person consistente em guias, notícias do Radar e glossário.
 * Sem `image`: a autoridade vem de nome, registro e perfil público.
 */
export const jsonLdAutor: Record<string, unknown> = {
  '@type': 'Person',
  '@id': `${site.url}/sobre/#autor`,
  name: autor.nome,
  jobTitle: autor.cargo,
  identifier: {
    '@type': 'PropertyValue',
    name: 'CRC',
    value: 'MG-132497/O',
  },
  url: autor.url,
  sameAs: [autor.linkedin],
  worksFor: { '@id': `${site.url}/#organizacao` },
};
