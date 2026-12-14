import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/news' }),
  schema: z.object({
    id: z.string(),
    titulo: z.string(),
    fonte: z.string(),
    fonteId: z.string(),
    orgao: z.string(),
    url: z.string().url(),
    publicadoEm: z.string().nullable(),
    coletadoEm: z.string(),
    categoria: z.string(),
    relevancia: z.enum(['Informativo', 'Atenção', 'Relevante', 'Urgente']),
    motivoRelevancia: z.string(),
    resumoOficial: z.string(),
    resumo: z.string(),
    analiseWlf: z.string(),
    origemResumo: z.enum(['automatico', 'ia']).default('automatico'),
    revisado: z.boolean().default(false),
  }),
});

export const collections = { noticias };
