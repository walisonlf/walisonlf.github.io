import { normalizarTexto } from '../assistente-fiscal.ts';
import type { AtividadeId, IntencaoId } from './tipos.ts';

export type ResultadoIntencao = {
  intencao: IntencaoId;
  confianca: number;
  termos: string[];
  justificativa: string;
};

const PALAVRAS: Record<IntencaoId, string[]> = {
  'consulta-conceitual': ['o que e', 'o que sao', 'conceito', 'significa', 'funciona', 'diferenca', 'explica', 'entender'],
  'interpretacao-normativa': ['lei', 'lc', 'ec', 'artigo', 'dispositivo', 'norma', 'interpretacao', 'vigencia', 'aplica'],
  'analise-operacao': ['operacao', 'venda', 'compra', 'prestacao', 'servico', 'mercadoria', 'destino', 'origem', 'interestadual', 'interna', 'revenda', 'uso e consumo'],
  'analise-documento': ['xml', 'nfe', 'nota', 'documento', 'escrituracao', 'rejeicao', 'campo', 'cadastro'],
  'calculo-tributario': ['calcular', 'calculo', 'aliquota', 'base', 'valor', 'margem', 'preco', 'split', 'retencao'],
  'comparacao-cenarios': ['comparar cenario', 'comparar cenarios', 'comparacao de cenarios', 'cenario', 'comparar', 'simular', 'simulacao', 'sensibilidade', 'otimista', 'pessimista'],
  'diagnostico-risco': ['risco fiscal', 'diagnostico de risco', 'riscos', 'risco', 'diagnostico', 'exposicao', 'prioridade', 'inconsistencia', 'contingencia'],
  'reforma-tributaria': ['reforma', 'ibs', 'cbs', 'imposto seletivo', 'transicao', 'cclasstrib', 'split payment'],
  'obrigacao-acessoria': ['obrigacao', 'prazo', 'calendario', 'declaracao', 'sped', 'nfe', 'nfse', 'entrega'],
  'auditoria-cadastro': ['cadastro', 'produto', 'csv', 'ncm', 'cfop', 'cst', 'csosn', 'cclasstrib', 'unidade'],
  'pesquisa-legislacao': ['legislacao', 'fonte', 'planalto', 'receita federal', 'cgibs', 'confaz', 'onde encontro', 'fundamento'],
};

const POR_ATIVIDADE: Record<AtividadeId, IntencaoId> = {
  operacao: 'analise-operacao',
  xml: 'analise-documento',
  erros: 'analise-documento',
  icms: 'analise-operacao',
  'pis-cofins': 'analise-operacao',
  'ibs-cbs': 'consulta-conceitual',
  reforma: 'reforma-tributaria',
  codigos: 'auditoria-cadastro',
  cenarios: 'comparacao-cenarios',
  obrigacoes: 'obrigacao-acessoria',
  riscos: 'diagnostico-risco',
  diagnostico: 'diagnostico-risco',
  legislacao: 'pesquisa-legislacao',
  relatorio: 'pesquisa-legislacao',
};

export function intencaoDaAtividade(atividade: AtividadeId): IntencaoId {
  return POR_ATIVIDADE[atividade];
}

/**
 * Classificação determinística por termos. A atividade escolhida pelo usuário
 * funciona como desempate; o texto nunca é executado como comando.
 */
export function classificarIntencao(texto: string, atividade?: AtividadeId | null): ResultadoIntencao {
  const normalizado = normalizarTexto(texto);
  const pontuacao = new Map<IntencaoId, number>();
  const termos = new Map<IntencaoId, string[]>();

  for (const [id, palavras] of Object.entries(PALAVRAS) as Array<[IntencaoId, string[]]>) {
    let pontos = 0;
    const encontrados: string[] = [];
    for (const palavra of palavras) {
      if (normalizado.includes(palavra)) {
        pontos += palavra.includes(' ') ? 3 : 2;
        encontrados.push(palavra);
      }
    }
    pontuacao.set(id, pontos);
    termos.set(id, encontrados);
  }

  if (atividade) {
    const base = POR_ATIVIDADE[atividade];
    pontuacao.set(base, (pontuacao.get(base) ?? 0) + 4);
    const atuais = termos.get(base) ?? [];
    termos.set(base, [...atuais, 'atividade escolhida']);
  }

  let melhor: IntencaoId = atividade ? POR_ATIVIDADE[atividade] : 'consulta-conceitual';
  let melhorPontos = pontuacao.get(melhor) ?? 0;
  for (const [id, pontos] of pontuacao) {
    if (pontos > melhorPontos) {
      melhor = id;
      melhorPontos = pontos;
    }
  }

  const totalPalavras = Math.max(1, normalizado.split(' ').filter(Boolean).length);
  const confianca = Math.min(0.95, 0.35 + melhorPontos / (totalPalavras * 2));
  return {
    intencao: melhor,
    confianca: Math.round(confianca * 100) / 100,
    termos: termos.get(melhor) ?? [],
    justificativa: melhorPontos > 0
      ? 'A pergunta contém termos associados a ' + melhor + '.'
      : 'Não há sinal suficiente; a atividade escolhida orienta a análise.',
  };
}
