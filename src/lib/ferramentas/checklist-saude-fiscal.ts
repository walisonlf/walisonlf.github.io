/**
 * Ferramenta 2 — Checklist de Saúde Fiscal.
 * Pontuação orientativa, sem qualquer pretensão de auditoria.
 */

export type RespostaSaude = 'pronto' | 'parcial' | 'pendente' | 'nao-sei';
export type StatusSaude = RespostaSaude | 'nao-avaliado';
export type NivelSaude = 'boa' | 'atencao' | 'critica';

export interface DimensaoSaude {
  id: string;
  nome: string;
  descricao: string;
  recomendacao: string;
}

export interface ItemSaude {
  id: string;
  dimensaoId: string;
  texto: string;
  detalhe: string;
  peso: number;
}

export interface DimensaoResultado {
  id: string;
  nome: string;
  percentual: number;
  nivel: NivelSaude;
  rotulo: string;
  recomendacao: string;
  pendencias: number;
}

export interface ResultadoSaude {
  total: number;
  respondidos: number;
  pontosObtidos: number;
  pontosMaximos: number;
  pontuacao: number;
  nivel: NivelSaude;
  rotuloNivel: string;
  resumo: string;
  dimensoes: DimensaoResultado[];
  prioridades: DimensaoResultado[];
}

export const ROTULOS_SAUDE: Record<NivelSaude, string> = {
  boa: 'Saúde fiscal boa',
  atencao: 'Requer atenção',
  critica: 'Situação crítica',
};

export const PESOS_SAUDE: Record<StatusSaude, number> = {
  pronto: 1,
  parcial: 0.5,
  pendente: 0,
  'nao-sei': 0,
  'nao-avaliado': 0,
};

export const dimensoesSaude: DimensaoSaude[] = [
  {
    id: 'cadastro',
    nome: 'Cadastro de produtos',
    descricao: 'Consistência de NCM, CST, origem, unidade e descrição dos itens ativos.',
    recomendacao:
      'Crie uma rotina de revisão do cadastro por representatividade financeira e defina um responsável formal.',
  },
  {
    id: 'sped',
    nome: 'SPED',
    descricao: 'Prazos, retificações e aderência entre escrituração e documentos.',
    recomendacao:
      'Implante uma conferência prévia à transmissão e acompanhe retificações por motivo, não apenas por volume.',
  },
  {
    id: 'nfe',
    nome: 'NF-e',
    descricao: 'Rejeições, contingência, cancelamentos e devoluções.',
    recomendacao:
      'Monitore rejeições por tipo de erro e trate devoluções com procedimento próprio, incluindo efeitos fiscais.',
  },
  {
    id: 'icms-st',
    nome: 'ICMS-ST',
    descricao: 'Regras de substituição, MVA, pauta e controle de ressarcimento.',
    recomendacao:
      'Revise as regras de ST por NCM e UF de destino e mantenha controle dos valores passíveis de ressarcimento.',
  },
  {
    id: 'difal',
    nome: 'DIFAL',
    descricao: 'Cálculo em vendas interestaduais a consumidor final não contribuinte.',
    recomendacao:
      'Valide o cálculo do DIFAL em amostra de notas e acompanhe a transição das regras até a substituição pelo IBS.',
  },
  {
    id: 'creditos',
    nome: 'Créditos',
    descricao: 'Apuração, conciliação e documentos hábeis de crédito.',
    recomendacao:
      'Concilie créditos mensalmente e revise aquisições com direito a crédito, inclusive serviços e despesas.',
  },
  {
    id: 'divergencias',
    nome: 'Divergências',
    descricao: 'Conciliação entre NF-e, SPED, EFD e contabilidade.',
    recomendacao:
      'Estabeleça conciliação mensal com responsável, prazo e registro das causas das divergências.',
  },
  {
    id: 'controles',
    nome: 'Controles internos',
    descricao: 'Responsabilidades, documentação e indicadores da área fiscal.',
    recomendacao:
      'Documente as rotinas, defina responsáveis e acompanhe indicadores simples de prazo, erro e retrabalho.',
  },
];

export const itensSaude: ItemSaude[] = [
  {
    id: 'cadastro-1',
    dimensaoId: 'cadastro',
    texto: 'O cadastro de produtos é revisado periodicamente e não tem itens duplicados ou inativos.',
    detalhe: 'A revisão considera, no mínimo, os itens de maior faturamento.',
    peso: 2,
  },
  {
    id: 'cadastro-2',
    dimensaoId: 'cadastro',
    texto: 'NCM, CST, origem e unidade estão preenchidos em todos os itens ativos.',
    detalhe: 'Campos em branco ou genéricos impedem a validação da tributação.',
    peso: 3,
  },
  {
    id: 'sped-1',
    dimensaoId: 'sped',
    texto: 'As obrigações SPED são entregues no prazo, sem retificações recorrentes.',
    detalhe: 'Retificações frequentes podem indicar falha de processo, não apenas de digitação.',
    peso: 3,
  },
  {
    id: 'sped-2',
    dimensaoId: 'sped',
    texto: 'As informações do SPED conferem com a NF-e e com a contabilidade.',
    detalhe: 'Teste uma amostra de notas do mês e compare com o arquivo transmitido.',
    peso: 2,
  },
  {
    id: 'nfe-1',
    dimensaoId: 'nfe',
    texto: 'A empresa monitora rejeições e notas emitidas em contingência.',
    detalhe: 'Rejeições recorrentes por cadastro geram retrabalho e risco de multa.',
    peso: 2,
  },
  {
    id: 'nfe-2',
    dimensaoId: 'nfe',
    texto: 'Cancelamentos, inutilizações e devoluções são tratados em rotina definida.',
    detalhe: 'Cada evento tem prazo, documento e efeito fiscal próprio.',
    peso: 2,
  },
  {
    id: 'st-1',
    dimensaoId: 'icms-st',
    texto: 'As regras de substituição tributária (MVA, pauta, ST interna e interestadual) estão atualizadas no sistema.',
    detalhe: 'Regras desatualizadas geram recolhimento a menor ou a maior.',
    peso: 3,
  },
  {
    id: 'st-2',
    dimensaoId: 'icms-st',
    texto: 'A empresa controla ressarcimento ou restituição de ICMS-ST quando aplicável.',
    detalhe: 'Vendas a não contribuinte e operações posteriores podem gerar direito.',
    peso: 2,
  },
  {
    id: 'difal-1',
    dimensaoId: 'difal',
    texto: 'O DIFAL é calculado corretamente nas vendas interestaduais a consumidor final não contribuinte.',
    detalhe: 'Valide uma amostra com a legislação da UF de destino.',
    peso: 3,
  },
  {
    id: 'difal-2',
    dimensaoId: 'difal',
    texto: 'A empresa acompanha as regras de partilha e as mudanças de cálculo do DIFAL.',
    detalhe: 'As regras mudam ao longo da transição e exigem acompanhamento.',
    peso: 1,
  },
  {
    id: 'cred-1',
    dimensaoId: 'creditos',
    texto: 'Os créditos de ICMS, PIS e COFINS são apurados e conciliados mensalmente.',
    detalhe: 'Compare o crédito escriturado com os documentos de aquisição.',
    peso: 3,
  },
  {
    id: 'cred-2',
    dimensaoId: 'creditos',
    texto: 'A empresa revisa aquisições com direito a crédito e a existência de documento hábil.',
    detalhe: 'Documento inidôneo ou fora do prazo compromete o crédito.',
    peso: 2,
  },
  {
    id: 'div-1',
    dimensaoId: 'divergencias',
    texto: 'Existe rotina de conciliação entre NF-e, SPED, EFD e contabilidade.',
    detalhe: 'A conciliação deve comparar valores, não apenas totais de notas.',
    peso: 3,
  },
  {
    id: 'div-2',
    dimensaoId: 'divergencias',
    texto: 'As divergências identificadas são tratadas com prazo e responsável.',
    detalhe: 'Sem responsável e prazo, a divergência volta no mês seguinte.',
    peso: 2,
  },
  {
    id: 'ctrl-1',
    dimensaoId: 'controles',
    texto: 'As rotinas fiscais têm responsáveis definidos e documentados.',
    detalhe: 'Inclua calendário de obrigações e matriz de responsabilidades.',
    peso: 2,
  },
  {
    id: 'ctrl-2',
    dimensaoId: 'controles',
    texto: 'A empresa usa indicadores ou painéis para acompanhar a área fiscal.',
    detalhe: 'Exemplos: prazo de entrega, rejeições, divergências e retrabalho.',
    peso: 1,
  },
];

export function classificarSaude(percentual: number): NivelSaude {
  if (percentual >= 80) return 'boa';
  if (percentual >= 55) return 'atencao';
  return 'critica';
}

export function avaliarSaudeFiscal(respostas: Record<string, string | undefined>): ResultadoSaude {
  const mapa = new Map<string, StatusSaude>();
  for (const item of itensSaude) {
    const bruta = respostas[item.id];
    const status: StatusSaude =
      bruta === 'pronto' || bruta === 'parcial' || bruta === 'pendente' || bruta === 'nao-sei'
        ? bruta
        : 'nao-avaliado';
    mapa.set(item.id, status);
  }

  let pontosObtidos = 0;
  let pontosMaximos = 0;
  let respondidos = 0;

  for (const item of itensSaude) {
    const status = mapa.get(item.id) ?? 'nao-avaliado';
    if (status !== 'nao-avaliado') respondidos += 1;
    pontosMaximos += item.peso;
    pontosObtidos += item.peso * PESOS_SAUDE[status];
  }

  const pontuacao = pontosMaximos > 0 ? Math.round((pontosObtidos / pontosMaximos) * 100) : 0;
  const nivel = classificarSaude(pontuacao);

  const dimensoes: DimensaoResultado[] = dimensoesSaude.map((dim) => {
    const itens = itensSaude.filter((i) => i.dimensaoId === dim.id);
    let obtido = 0;
    let maximo = 0;
    let pendencias = 0;
    for (const item of itens) {
      const status = mapa.get(item.id) ?? 'nao-avaliado';
      maximo += item.peso;
      obtido += item.peso * PESOS_SAUDE[status];
      if (status !== 'pronto') pendencias += 1;
    }
    const percentual = maximo > 0 ? Math.round((obtido / maximo) * 100) : 0;
    const nivelDim = classificarSaude(percentual);
    return {
      id: dim.id,
      nome: dim.nome,
      percentual,
      nivel: nivelDim,
      rotulo: ROTULOS_SAUDE[nivelDim],
      recomendacao: dim.recomendacao,
      pendencias,
    };
  });

  const prioridades = [...dimensoes].sort((a, b) => a.percentual - b.percentual);

  let resumo: string;
  if (respondidos === 0) {
    resumo = 'Nenhum item foi respondido. Avalie cada frente para gerar a pontuação orientativa.';
  } else if (nivel === 'boa') {
    resumo = `Pontuação orientativa de ${pontuacao}/100. A base está organizada; o foco passa a ser manter a rotina e antecipar a transição para o IBS e a CBS.`;
  } else if (nivel === 'atencao') {
    resumo = `Pontuação orientativa de ${pontuacao}/100. Há frentes funcionando, mas também lacunas que podem gerar retrabalho, divergências ou perda de crédito.`;
  } else {
    resumo = `Pontuação orientativa de ${pontuacao}/100. Existem lacunas estruturais em várias frentes; priorize as dimensões com menor pontuação antes de ampliar o escopo.`;
  }

  return {
    total: itensSaude.length,
    respondidos,
    pontosObtidos,
    pontosMaximos,
    pontuacao,
    nivel,
    rotuloNivel: ROTULOS_SAUDE[nivel],
    resumo,
    dimensoes,
    prioridades,
  };
}
