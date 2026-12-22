import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/news' }),
  schema: z.object({
    id: z.string(),
    titulo: z.string(),
    fonte: z.string(),
    fonteId: z.string(),
    orgao: z.string(),
    url: z.url().refine(
      (valor) => /^https?:\/\//i.test(valor),
      'A URL da publicação deve usar HTTP ou HTTPS.',
    ),
    publicadoEm: z.string().nullable(),
    coletadoEm: z.string(),
    categoria: z.string(),
    relevancia: z.enum(['Informativo', 'Atenção', 'Relevante', 'Urgente']),
    motivoRelevancia: z.string(),
    resumoOficial: z.string(),
    resumo: z.string(),
    analiseWlf: z.string(),
    origemResumo: z.enum(['automatico', 'ia']).default('automatico'),
    // Natureza da fonte e camadas separadas (aditivo; itens antigos ficam com o padrão).
    naturezaFonte: z
      .enum(['oficial', 'analise_juridica', 'analise_jornalistica'])
      .default('oficial'),
    naturezaConteudo: z.enum(['norma', 'noticia', 'proposta', 'analise']).optional(),
    statusVerificacao: z
      .enum([
        'fonte_original_localizada',
        'confirmada_fonte_oficial',
        'analise_jornalistica_juridica',
        'interpretacao_preliminar',
        'aguardando_confirmacao',
      ])
      .optional(),
    oQueInforma: z.string().optional(),
    interpretacaoAnalise: z.string().optional(),
    impactoEmpresarial: z.string().optional(),
    confirmacaoOficial: z.string().optional(),
    // Ficha de impacto estruturada (gerada com apoio de IA e conferida no coletor).
    oQueMudou: z.string().optional(),
    quemAfetado: z.array(z.string()).default([]),
    prazo: z.string().nullable().optional(),
    acaoSugerida: z.string().optional(),
    trechoApoio: z.string().optional(),
    confianca: z.enum(['alta', 'media', 'baixa']).optional(),
    iaModelo: z.string().nullable().optional(),
    iaVerificacao: z.enum(['confirmada', 'parcial', 'nao_verificada']).optional(),
    verificado: z.boolean().default(false),
    revisado: z.boolean().default(false),
  }),
});

export const collections = { noticias };
