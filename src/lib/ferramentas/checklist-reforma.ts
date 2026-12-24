/**
 * Ferramenta 1 — Checklist de Prontidão para a Reforma 2027.
 * Lógica pura, sem dependências, testável com node --test.
 */

export type StatusResposta = 'pronto' | 'parcial' | 'pendente' | 'nao-sei';
export type StatusAvaliado = StatusResposta | 'nao-avaliado';

export interface ItemReforma {
  id: string;
  area: string;
  texto: string;
  detalhe: string;
  peso: number;
  critico: boolean;
  plano: '30' | '60' | '90';
}

export interface Pendencia {
  id: string;
  area: string;
  texto: string;
  detalhe: string;
  status: StatusAvaliado;
  peso: number;
  critico: boolean;
  plano: '30' | '60' | '90';
}

export interface AreaResultado {
  area: string;
  percentual: number;
  nivel: NivelAtencao;
}

export interface PlanoAcao {
  prazo: '30' | '60' | '90';
  titulo: string;
  itens: string[];
}

export interface ResultadoReforma {
  total: number;
  respondidos: number;
  percentual: number;
  pontosObtidos: number;
  pontosMaximos: number;
  nivel: NivelAtencao;
  rotuloNivel: string;
  resumo: string;
  pendencias: Pendencia[];
  prioridades: Pendencia[];
  porArea: AreaResultado[];
  plano: PlanoAcao[];
}

export type NivelAtencao = 'baixo' | 'moderado' | 'alto';

export const ROTULOS_NIVEL: Record<NivelAtencao, string> = {
  baixo: 'Atenção baixa',
  moderado: 'Atenção moderada',
  alto: 'Atenção alta',
};

export const PESOS_RESPOSTA: Record<StatusAvaliado, number> = {
  pronto: 1,
  parcial: 0.5,
  pendente: 0,
  'nao-sei': 0,
  'nao-avaliado': 0,
};

/** Limites de prontidão (%) para classificação do nível de atenção. */
export const LIMITE_BAIXO = 75;
export const LIMITE_MODERADO = 45;

export const areasReforma = [
  'Cadastro de produtos',
  'NCM',
  'CST',
  'cClassTrib',
  'ERP',
  'NF-e',
  'Créditos tributários',
  'Formação de preços',
  'Margem',
  'Fluxo de caixa',
  'Contabilidade',
  'Processos internos',
] as const;

export const itensReforma: ItemReforma[] = [
  // Cadastro de produtos
  {
    id: 'cad-prod-1',
    area: 'Cadastro de produtos',
    texto: 'O cadastro de produtos está padronizado e reflete a operação real.',
    detalhe:
      'Descrições claras, unidade, NCM e origem preenchidos, sem duplicidades, itens inativos ou descrições genéricas.',
    peso: 2,
    critico: true,
    plano: '30',
  },
  {
    id: 'cad-prod-2',
    area: 'Cadastro de produtos',
    texto: 'Existe um responsável definido pela inclusão e pela revisão de produtos no cadastro.',
    detalhe: 'Papel formalizado entre fiscal, compras e TI, com rotina periódica de revisão.',
    peso: 1,
    critico: false,
    plano: '30',
  },
  // NCM
  {
    id: 'ncm-1',
    area: 'NCM',
    texto: 'Os NCMs dos itens de maior representatividade financeira foram revisados nos últimos 12 meses.',
    detalhe: 'Priorize os itens que concentram o faturamento e as compras.',
    peso: 3,
    critico: true,
    plano: '30',
  },
  {
    id: 'ncm-2',
    area: 'NCM',
    texto: 'Há um processo para validar o NCM de novos produtos antes da primeira venda.',
    detalhe: 'Inclui consulta às regras vigentes e registro da justificativa técnica.',
    peso: 2,
    critico: false,
    plano: '60',
  },
  // CST
  {
    id: 'cst-1',
    area: 'CST',
    texto: 'Os CST de ICMS, PIS e COFINS estão preenchidos de forma consistente nas entradas e saídas.',
    detalhe: 'Verifique se o CST usado na nota corresponde ao tratamento informado no SPED.',
    peso: 2,
    critico: true,
    plano: '30',
  },
  {
    id: 'cst-2',
    area: 'CST',
    texto: 'A equipe sabe explicar por que cada CST é usado, e não apenas replicá-lo do cadastro.',
    detalhe: 'Cadastros copiados de outro produto ou de outra época são uma fonte comum de erro.',
    peso: 1,
    critico: false,
    plano: '60',
  },
  // cClassTrib
  {
    id: 'cclass-1',
    area: 'cClassTrib',
    texto: 'A empresa já mapeou os campos de classificação tributária do IBS/CBS (cClassTrib e correlatos) previstos nos documentos fiscais.',
    detalhe: 'Consulte a documentação oficial do Portal Nacional da NF-e e as notas técnicas publicadas.',
    peso: 2,
    critico: true,
    plano: '30',
  },
  {
    id: 'cclass-2',
    area: 'cClassTrib',
    texto: 'Existe um plano para relacionar produtos e operações aos códigos de classificação tributária.',
    detalhe: 'Envolve cadastro, regras de tributação e validação com o fornecedor do ERP.',
    peso: 2,
    critico: true,
    plano: '60',
  },
  // ERP
  {
    id: 'erp-1',
    area: 'ERP',
    texto: 'O fornecedor do ERP confirmou o cronograma de atualização para a Reforma Tributária.',
    detalhe: 'Peça por escrito: versões, datas, escopo e o que depende da empresa.',
    peso: 3,
    critico: true,
    plano: '30',
  },
  {
    id: 'erp-2',
    area: 'ERP',
    texto: 'O contrato ou o canal de suporte garante atualizações e testes de emissão.',
    detalhe: 'Confirme se atualizações de layout estão cobertas e quem presta suporte.',
    peso: 1,
    critico: false,
    plano: '60',
  },
  // NF-e
  {
    id: 'nfe-1',
    area: 'NF-e',
    texto: 'A emissão de NF-e está homologada e sem rejeições recorrentes por erro de cadastro.',
    detalhe: 'Rejeições repetidas por NCM, CST ou regra de imposto indicam cadastro frágil.',
    peso: 2,
    critico: true,
    plano: '30',
  },
  {
    id: 'nfe-2',
    area: 'NF-e',
    texto: 'A empresa consegue testar novos layouts de documentos fiscais em ambiente de homologação.',
    detalhe: 'Testes em homologação reduzem o risco de parada na emissão quando o layout mudar.',
    peso: 2,
    critico: false,
    plano: '60',
  },
  // Créditos tributários
  {
    id: 'cred-1',
    area: 'Créditos tributários',
    texto: 'A empresa conhece o volume de créditos de PIS/COFINS e ICMS gerados e aproveitados por mês.',
    detalhe: 'Sem esse número não é possível estimar o efeito da não cumulatividade do IBS e da CBS.',
    peso: 2,
    critico: false,
    plano: '30',
  },
  {
    id: 'cred-2',
    area: 'Créditos tributários',
    texto: 'Há controle das aquisições que podem gerar créditos no novo modelo, inclusive serviços e itens hoje sem crédito.',
    detalhe: 'A LC 214/2025 amplia e altera as hipóteses de creditamento; vale mapear o que muda para a sua operação.',
    peso: 2,
    critico: true,
    plano: '60',
  },
  // Formação de preços
  {
    id: 'preco-1',
    area: 'Formação de preços',
    texto: 'A precificação considera a carga tributária efetiva e não apenas a alíquota nominal.',
    detalhe: 'Créditos, substituição tributária, benefícios e devoluções alteram a carga real.',
    peso: 2,
    critico: true,
    plano: '30',
  },
  {
    id: 'preco-2',
    area: 'Formação de preços',
    texto: 'Simulações de preço já foram feitas para cenários de mudança da carga tributária.',
    detalhe: 'Teste cenários de repasse total, parcial ou nenhum repasse ao cliente.',
    peso: 1,
    critico: false,
    plano: '60',
  },
  // Margem
  {
    id: 'margem-1',
    area: 'Margem',
    texto: 'A empresa acompanha margem por produto e por canal com frequência.',
    detalhe: 'Sem visão por item e canal, o impacto da reforma fica diluído e difícil de decidir.',
    peso: 2,
    critico: false,
    plano: '60',
  },
  {
    id: 'margem-2',
    area: 'Margem',
    texto: 'Os clientes B2B e B2C têm margens e prazos de recebimento conhecidos separadamente.',
    detalhe: 'O split payment tende a afetar de forma diferente vendas B2B e vendas B2C.',
    peso: 1,
    critico: false,
    plano: '90',
  },
  // Fluxo de caixa
  {
    id: 'caixa-1',
    area: 'Fluxo de caixa',
    texto: 'O fluxo de caixa mensal já considera o efeito de tributos retidos no recebimento (split payment).',
    detalhe: 'Simule o intervalo entre o pagamento do cliente e o recebimento líquido pela empresa.',
    peso: 3,
    critico: true,
    plano: '30',
  },
  {
    id: 'caixa-2',
    area: 'Fluxo de caixa',
    texto: 'A empresa tem projeção de necessidades de capital de giro para os próximos 12 meses.',
    detalhe: 'Inclua cenários de prazo de recebimento e de retenção na fonte pagadora.',
    peso: 2,
    critico: false,
    plano: '60',
  },
  // Contabilidade
  {
    id: 'contab-1',
    area: 'Contabilidade',
    texto: 'A contabilidade foi envolvida no planejamento da Reforma Tributária.',
    detalhe: 'A escrituração e as conciliações precisam acompanhar o novo desenho dos tributos.',
    peso: 2,
    critico: false,
    plano: '30',
  },
  {
    id: 'contab-2',
    area: 'Contabilidade',
    texto: 'Os saldos de ICMS-ST, DIFAL e créditos acumulados estão mapeados para a transição.',
    detalhe: 'Saldos existentes e direitos de ressarcimento/compensação exigem acompanhamento durante a transição.',
    peso: 2,
    critico: false,
    plano: '90',
  },
  // Processos internos
  {
    id: 'proc-1',
    area: 'Processos internos',
    texto: 'As rotinas fiscais estão documentadas, com responsáveis e prazos definidos.',
    detalhe: 'Fluxogramas simples e uma matriz de responsabilidades já reduzem retrabalho.',
    peso: 2,
    critico: false,
    plano: '60',
  },
  {
    id: 'proc-2',
    area: 'Processos internos',
    texto: 'A empresa mede o retrabalho fiscal e sabe onde ele se concentra.',
    detalhe: 'Use a Calculadora de Retrabalho Fiscal para estimar o custo atual.',
    peso: 1,
    critico: false,
    plano: '90',
  },
];

export function classificarNivel(percentual: number): NivelAtencao {
  if (percentual >= LIMITE_BAIXO) return 'baixo';
  if (percentual >= LIMITE_MODERADO) return 'moderado';
  return 'alto';
}

function rotuloStatus(status: StatusAvaliado): string {
  const rotulos: Record<StatusAvaliado, string> = {
    pronto: 'Pronto',
    parcial: 'Parcial',
    pendente: 'Pendente',
    'nao-sei': 'Não sei',
    'nao-avaliado': 'Não avaliado',
  };
  return rotulos[status];
}

function rotuloPlano(prazo: '30' | '60' | '90'): string {
  if (prazo === '30') return 'Primeiros 30 dias — organizar o essencial';
  if (prazo === '60') return '30 a 60 dias — estruturar e testar';
  return '60 a 90 dias — consolidar e acompanhar';
}

export function avaliarReforma(respostas: Record<string, string | undefined>): ResultadoReforma {
  const total = itensReforma.length;
  let pontosObtidos = 0;
  let pontosMaximos = 0;
  let respondidos = 0;
  const pendencias: Pendencia[] = [];
  const mapaRespostas = new Map<string, StatusAvaliado>();

  for (const item of itensReforma) {
    const bruta = respostas[item.id];
    const status: StatusAvaliado =
      bruta === 'pronto' || bruta === 'parcial' || bruta === 'pendente' || bruta === 'nao-sei'
        ? bruta
        : 'nao-avaliado';

    mapaRespostas.set(item.id, status);
    if (status !== 'nao-avaliado') respondidos += 1;
    pontosMaximos += item.peso;
    pontosObtidos += item.peso * PESOS_RESPOSTA[status];

    if (status !== 'pronto') {
      pendencias.push({
        id: item.id,
        area: item.area,
        texto: item.texto,
        detalhe: item.detalhe,
        status,
        peso: item.peso,
        critico: item.critico,
        plano: item.plano,
      });
    }
  }

  const percentual = pontosMaximos > 0 ? Math.round((pontosObtidos / pontosMaximos) * 100) : 0;
  const nivel = classificarNivel(percentual);

  // Ordena pendências: críticas primeiro, depois por peso e ordem original.
  const prioridades = [...pendencias].sort((a, b) => {
    if (a.critico !== b.critico) return a.critico ? -1 : 1;
    return b.peso - a.peso;
  });

  const porArea: AreaResultado[] = areasReforma.map((area) => {
    const itensArea = itensReforma.filter((i) => i.area === area);
    let obtido = 0;
    let maximo = 0;
    for (const item of itensArea) {
      const status = mapaRespostas.get(item.id) ?? 'nao-avaliado';
      maximo += item.peso;
      obtido += item.peso * PESOS_RESPOSTA[status];
    }
    const pct = maximo > 0 ? Math.round((obtido / maximo) * 100) : 0;
    return { area, percentual: pct, nivel: classificarNivel(pct) };
  });

  const prazos: ('30' | '60' | '90')[] = ['30', '60', '90'];
  const plano: PlanoAcao[] = prazos.map((prazo) => ({
    prazo,
    titulo: rotuloPlano(prazo),
    itens: prioridades
      .filter((p) => p.plano === prazo)
      .map((p) => `${p.area}: ${rotuloStatus(p.status)} — ${p.detalhe}`),
  }));

  const rotulo = ROTULOS_NIVEL[nivel];
  let resumo: string;
  if (respondidos === 0) {
    resumo = 'Nenhum item foi respondido. Marque a situação de cada item para gerar o diagnóstico.';
  } else if (nivel === 'baixo') {
    resumo = `Sua operação demonstra ${percentual}% de prontidão nos itens avaliados. Os fundamentos estão encaminhados; mantenha a revisão periódica e priorize o que ainda está pendente.`;
  } else if (nivel === 'moderado') {
    resumo = `Sua operação demonstra ${percentual}% de prontidão. Há frentes importantes em andamento, mas ainda existem lacunas que podem gerar retrabalho e custo na transição.`;
  } else {
    resumo = `Sua operação demonstra ${percentual}% de prontidão. Há lacunas relevantes em frentes estruturais (cadastro, ERP, preços ou caixa) que merecem atenção antes da transição.`;
  }

  return {
    total,
    respondidos,
    percentual,
    pontosObtidos,
    pontosMaximos,
    nivel,
    rotuloNivel: rotulo,
    resumo,
    pendencias,
    prioridades,
    porArea,
    plano,
  };
}
