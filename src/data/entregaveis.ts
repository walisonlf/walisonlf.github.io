/**
 * WLF — Exemplos ilustrativos de entregáveis.
 *
 * APENAS para ilustrar o formato do que é entregue. Não descreve cliente
 * real, não usa dados reais e não representa resultado obtido. Nenhum
 * número aqui é prova social nem garantia de resultado.
 */

export type Entregavel = {
  id: string;
  nome: string;
  descricao: string;
  conteudo: string[];
  ilustracao: string;
};

export const entregaveis: Entregavel[] = [
  {
    id: 'mapa-riscos',
    nome: 'Mapa de riscos fiscais',
    descricao:
      'Classificação dos achados por gravidade (alta, média, baixa), com responsável sugerido e prazo para correção.',
    conteudo: [
      '12 achados classificados na amostra de 50 itens.',
      '4 de gravidade alta (ex.: divergência NCM/CEST em produto de maior faturamento).',
      '5 de gravidade média e 3 de gravidade baixa.',
      'Cada achado aponta o documento de origem e a regra aplicável.',
    ],
    ilustracao:
      'Tabela com colunas: Achado | Gravidade | Regra | Documento | Responsável | Prazo.',
  },
  {
    id: 'resumo-uma-pagina',
    nome: 'Resumo executivo de uma página',
    descricao:
      'Síntese para decisão da diretoria: o que foi encontrado, o impacto estimado e o que precisa ser decidido agora.',
    conteudo: [
      'Visão geral da operação fiscal analisada.',
      'Impacto estimado em margem e caixa, com premissas explícitas.',
      'Top 3 prioridades para os próximos 30 dias.',
      'Decisões que dependem da empresa versus da WLF.',
    ],
    ilustracao:
      'Página única com blocos: Situação | Impacto | Prioridades | Próximos passos.',
  },
  {
    id: 'matriz-30-60-90',
    nome: 'Matriz de ação 30/60/90 dias',
    descricao:
      'Plano de ação organizado por horizonte temporal, com responsável e entregável de cada etapa.',
    conteudo: [
      '30 dias: correção de cadastros críticos e ajuste de documentos.',
      '60 dias: revisão de contratos e parametrização de ERP (por conta da empresa/fornecedor).',
      '90 dias: validação de apuração, treinamento da equipe e balanço da transição.',
    ],
    ilustracao:
      'Cronograma visual dividido em três blocos de tempo, cada um com tarefas e responsáveis.',
  },
];