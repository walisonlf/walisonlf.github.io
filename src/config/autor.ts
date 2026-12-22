/**
 * Autor assinado do conteúdo editorial da WLF (guias, Radar e glossário).
 * Reutiliza a fonte única de src/config/editorial.ts (página /autor/),
 * sem duplicar nome/registro e sem foto, por decisão do responsável.
 */
import { site } from './site';
import { autorEditorial } from './editorial';

export const autor = {
  nome: autorEditorial.nome,
  cargo: site.responsavelCargo,
  /** Assinatura pública exatamente como informada pelo titular. */
  registro: autorEditorial.registro,
  url: `${site.url}${autorEditorial.caminho}`,
  linkedin: autorEditorial.linkedin,
} as const;

/** "Walison Leopoldino Ferreira — CRC MG-132497/O" */
export const assinaturaAutor = `${autor.nome} — ${autor.registro}`;

/**
 * JSON-LD Person consistente em guias, notícias do Radar e glossário,
 * com o mesmo @id da página /autor/. Sem `image`.
 */
export const jsonLdAutor: Record<string, unknown> = {
  '@type': 'Person',
  '@id': `${site.url}/autor/#autor`,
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
