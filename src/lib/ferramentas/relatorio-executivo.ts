/**
 * WLF — Relatório executivo educativo em 11 seções.
 *
 * Consolida dados já salvos no navegador (diagnóstico guiado, plano de
 * preparação e resumo da análise local de arquivos). Nenhuma informação é
 * enviada à WLF e nenhuma IA generativa é chamada: o texto é montado por regras
 * determinísticas e separa informação fornecida, leitura por regras,
 * inferência educativa e pontos que exigem validação humana.
 *
 * Revisão editorial: 16/12/2026.
 */

import type { ResultadoDiagnostico } from './diagnostico-guiado';
import {
  ROTULOS_STATUS_ETAPA,
  etapasPlanoPreparacao,
  normalizarEstadoPlano,
  resumirPlanoPreparacao,
  type EstadoPlanoPreparacao,
  type ResumoPlanoPreparacao,
} from './plano-preparacao.ts';
import {
  DESCRICAO_CODIGOS_ACHADO,
  type ResumoAnaliseSalvo,
} from './analisador-fiscal.ts';

export const REVISAO_RELATORIO_EXECUTIVO = '2026-12-16';

export type SecaoResumoRelatorio = {
  numero: number;
  id: string;
  titulo: string;
};

export const SECOES_RELATORIO_EXECUTIVO: SecaoResumoRelatorio[] = [
  { numero: 1, id: 'identificacao', titulo: 'Identificação e escopo' },
  { numero: 2, id: 'sumario', titulo: 'Sumário executivo' },
  { numero: 3, id: 'dados-fornecidos', titulo: 'Dados fornecidos' },
  { numero: 4, id: 'leitura-diagnostico', titulo: 'Leitura do diagnóstico' },
  { numero: 5, id: 'progresso-plano', titulo: 'Progresso do plano de preparação' },
  { numero: 6, id: 'achados-analise', titulo: 'Achados da análise local de arquivos' },
  { numero: 7, id: 'prioridades', titulo: 'Prioridades iniciais' },
  { numero: 8, id: 'origem-metodo', titulo: 'Origem da informação e método' },
  { numero: 9, id: 'limitacoes', titulo: 'Limitações e riscos' },
  { numero: 10, id: 'plano-acao', titulo: 'Plano de ação 30/60/90' },
  { numero: 11, id: 'fontes-validacao', titulo: 'Fontes, revisão e validação humana' },
];

export type BlocoRelatorio = {
  titulo?: string;
  paragrafos: string[];
  itens: string[];
};

export type SecaoRelatorio = {
  numero: number;
  id: string;
  titulo: string;
  blocos: BlocoRelatorio[];
};

export type DadosRelatorioExecutivo = {
  diagnostico?: ResultadoDiagnostico | null;
  plano?: {
    status?: EstadoPlanoPreparacao | unknown;
    atualizadoEm?: string;
  } | null;
  analise?: ResumoAnaliseSalvo | null;
  geradoEm?: string;
};

export type RelatorioExecutivo = {
  versao: 1;
  geradoEm: string;
  revisaoTecnica: string;
  responsavel: string;
  aviso: string;
  secoes: SecaoRelatorio[];
  mensagemWhatsApp: string;
};

export const AVISO_RELATORIO_EXECUTIVO =
  'Documento educativo gerado localmente no navegador a partir de dados fornecidos pelo usuário. Não é auditoria, parecer, apuração fiscal, confirmação de classificação ou crédito, nem garantia de resultado. Exige validação humana e conferência nas fontes oficiais.';

export const FONTES_RELATORIO_EXECUTIVO = [
  {
    nome: 'Emenda Constitucional 132/2023 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
  },
  {
    nome: 'Lei Complementar 214/2025 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  },
  {
    nome: 'Lei Complementar 227/2026 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
  },
  {
    nome: 'Receita Federal — Reforma Tributária do Consumo',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
  },
  {
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
  },
];

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatarDataHoraLocal(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(data);
}

function formatarDataLocal(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(data);
}

function normalizarResumoPlano(plano: DadosRelatorioExecutivo['plano']): {
  resumo: ResumoPlanoPreparacao;
  status: EstadoPlanoPreparacao;
  atualizadoEm?: string;
} | null {
  if (!plano || typeof plano !== 'object') return null;
  if (!plano.status || typeof plano.status !== 'object') return null;
  const status = normalizarEstadoPlano(plano.status);
  const resumo = resumirPlanoPreparacao(status);
  const atualizadoEm =
    typeof plano.atualizadoEm === 'string' && !Number.isNaN(Date.parse(plano.atualizadoEm))
      ? plano.atualizadoEm
      : undefined;
  return { resumo, status, atualizadoEm };
}

export function temDadosRelatorio(dados: DadosRelatorioExecutivo): boolean {
  return Boolean(dados.diagnostico || normalizarResumoPlano(dados.plano) || dados.analise);
}

function construirSecoes(dados: DadosRelatorioExecutivo): {
  secoes: SecaoRelatorio[];
  dataGeracao: string;
} {
  const dataGeracao =
    typeof dados.geradoEm === 'string' && !Number.isNaN(Date.parse(dados.geradoEm))
      ? dados.geradoEm
      : new Date().toISOString();
  const diagnostico = dados.diagnostico ?? null;
  const resumoPlano = normalizarResumoPlano(dados.plano);
  const analise = dados.analise ?? null;
  const fontesIncluidas: string[] = [];
  const fontesAusentes: string[] = [];
  if (diagnostico) fontesIncluidas.push('Diagnóstico guiado');
  else fontesAusentes.push('Diagnóstico guiado');
  if (resumoPlano) fontesIncluidas.push('Plano de preparação');
  else fontesAusentes.push('Plano de preparação');
  if (analise) fontesIncluidas.push('Resumo da análise local de arquivos');
  else fontesAusentes.push('Resumo da análise local de arquivos');

  const secoes: SecaoRelatorio[] = [];

  // 1. Identificação e escopo
  secoes.push({
    numero: 1,
    id: 'identificacao',
    titulo: 'Identificação e escopo',
    blocos: [
      {
        paragrafos: [
          `Relatório executivo educativo gerado localmente em ${formatarDataHoraLocal(dataGeracao)} por WLF Soluções Fiscais.`,
          'O documento organiza apenas informações fornecidas pelo próprio usuário neste navegador e leituras determinísticas delas derivadas. Não há envio de dados para a WLF nesta geração.',
          fontesIncluidas.length > 0
            ? `Fontes locais incluídas: ${fontesIncluidas.join('; ')}.`
            : 'Nenhuma fonte local foi incluída neste relatório.',
          fontesAusentes.length > 0
            ? `Fontes não incluídas: ${fontesAusentes.join('; ')}.`
            : 'Todas as fontes locais disponíveis foram incluídas.',
        ],
        itens: [],
      },
    ],
  });

  // 2. Sumário executivo
  const sumarioItens: string[] = [];
  if (diagnostico) {
    sumarioItens.push(
      `Diagnóstico guiado: ${diagnostico.pontuacao} de ${diagnostico.pontuacaoMaxima} pontos (exposição ${diagnostico.nivelRotulo.toLowerCase()}). Plano sugerido para conversa: ${diagnostico.plano.nome} — ${diagnostico.plano.preco}.`,
    );
  }
  if (resumoPlano) {
    const proxima = resumoPlano.resumo.proximaEtapa;
    sumarioItens.push(
      `Plano de preparação: ${resumoPlano.resumo.concluidas} de ${resumoPlano.resumo.total} etapas concluídas (${resumoPlano.resumo.percentual}%), ${resumoPlano.resumo.emAndamento} em andamento. Próxima pendência: ${proxima ? proxima.titulo : 'nenhuma'}.`,
    );
  }
  if (analise) {
    sumarioItens.push(
      `Análise local de arquivos: ${analise.arquivos} arquivo(s) resumido(s), ${analise.achados} achado(s), sendo ${analise.altos} de atenção alta, ${analise.medios} média e ${analise.baixos} baixa.`,
    );
  }
  if (sumarioItens.length === 0) {
    sumarioItens.push(
      'Nenhum dado local foi selecionado para este relatório. Use o diagnóstico guiado, o plano de preparação ou o analisador fiscal e gere novamente.',
    );
  }
  secoes.push({
    numero: 2,
    id: 'sumario',
    titulo: 'Sumário executivo',
    blocos: [
      {
        paragrafos: [
          'As leituras abaixo são geradas por regras determinísticas e não passaram por revisão humana nem conferência documental.',
        ],
        itens: sumarioItens,
      },
    ],
  });

  // 3. Dados fornecidos
  const blocosDados: BlocoRelatorio[] = [];
  if (diagnostico) {
    blocosDados.push({
      titulo: 'Diagnóstico guiado — respostas declaradas (informação fornecida)',
      paragrafos: [
        `Gerado em ${formatarDataHoraLocal(diagnostico.geradoEm)}. Cada dimensão foi respondida em uma escala de 0 a 3.`,
      ],
      itens: diagnostico.dimensoes.map(
        (dimensao) =>
          `${dimensao.titulo} — resposta selecionada: "${dimensao.leitura}" (valor ${dimensao.valor}/3).`,
      ),
    });
  }
  if (resumoPlano) {
    blocosDados.push({
      titulo: 'Plano de preparação — status marcados (informação fornecida)',
      paragrafos: [
        resumoPlano.atualizadoEm
          ? `Última atualização local registrada em ${formatarDataHoraLocal(resumoPlano.atualizadoEm)}.`
          : 'Data de atualização local não informada.',
      ],
      itens: etapasPlanoPreparacao.map(
        (etapa) =>
          `Etapa ${etapa.numero} — ${etapa.titulo}: ${ROTULOS_STATUS_ETAPA[resumoPlano.status[etapa.id] ?? 'nao_iniciado']}.`,
      ),
    });
  }
  if (analise) {
    blocosDados.push({
      titulo: 'Análise local de arquivos — resumo agregado (informação fornecida)',
      paragrafos: [
        `Resumo gerado em ${formatarDataHoraLocal(analise.geradoEm)}. Foram guardados apenas contagens e códigos de achados; nomes e conteúdos dos arquivos não foram armazenados. O resumo não carrega o conteúdo das notas nem dados pessoais.`,
      ],
      itens: [
        `Arquivos analisados: ${analise.arquivos}.`,
        `Achados: ${analise.achados} no total — ${analise.altos} alta, ${analise.medios} média, ${analise.baixos} baixa.`,
        `Códigos de achados não informativos: ${analise.codigos.length > 0 ? analise.codigos.join(', ') : 'nenhum'}.`,
      ],
    });
  }
  if (blocosDados.length === 0) {
    blocosDados.push({
      paragrafos: ['Nenhum dado fornecido foi incluído.'],
      itens: [],
    });
  }
  secoes.push({
    numero: 3,
    id: 'dados-fornecidos',
    titulo: 'Dados fornecidos',
    blocos: blocosDados,
  });

  // 4. Leitura do diagnóstico
  const blocosDiagnostico: BlocoRelatorio[] = [];
  if (diagnostico) {
    blocosDiagnostico.push({
      titulo: 'Leitura por regras determinísticas',
      paragrafos: [
        `Pontuação = soma das sete respostas (0 a 3), totalizando ${diagnostico.pontuacao} de ${diagnostico.pontuacaoMaxima} pontos (${diagnostico.percentualExposicao}%). Nível geral classificado como exposição ${diagnostico.nivelRotulo.toLowerCase()}.`,
        diagnostico.resumo,
        `Plano sugerido para conversa: ${diagnostico.plano.nome} (${diagnostico.plano.preco}). ${diagnostico.plano.justificativa}`,
        'A sugestão de plano é uma referência comercial baseada apenas nas respostas declaradas. Não representa contratação, diagnóstico fechado nem obrigação.',
      ],
      itens: diagnostico.dimensoes.map(
        (dimensao) =>
          `${dimensao.titulo}: ${dimensao.valor}/3 — ${dimensao.nivelRotulo}. Ação inicial sugerida: ${dimensao.acaoSugerida}`,
      ),
    });
  } else {
    blocosDiagnostico.push({
      paragrafos: ['O diagnóstico guiado não foi incluído neste relatório.'],
      itens: [],
    });
  }
  secoes.push({
    numero: 4,
    id: 'leitura-diagnostico',
    titulo: 'Leitura do diagnóstico',
    blocos: blocosDiagnostico,
  });

  // 5. Progresso do plano
  const blocosPlano: BlocoRelatorio[] = [];
  if (resumoPlano) {
    const { resumo, status, atualizadoEm } = resumoPlano;
    blocosPlano.push({
      titulo: 'Leitura por regras determinísticas',
      paragrafos: [
        `Percentual de conclusão = etapas concluídas ÷ ${resumo.total} × 100 = ${resumo.percentual}%.`,
        `Resumo: ${resumo.concluidas} concluída(s), ${resumo.emAndamento} em andamento, ${resumo.naoIniciadas} não iniciada(s).`,
        atualizadoEm ? `Última atualização local: ${formatarDataHoraLocal(atualizadoEm)}.` : 'Data de atualização local não informada.',
        'O status é uma marcação declarada pelo usuário; não comprova que a etapa foi executada na prática.',
      ],
      itens: resumo.pendentes.length > 0
        ? resumo.pendentes.map(
            (etapa) =>
              `Etapa ${etapa.numero} — ${etapa.titulo}: ${ROTULOS_STATUS_ETAPA[status[etapa.id] ?? 'nao_iniciado']}.`,
          )
        : ['Todas as dez etapas foram marcadas como concluídas.'],
    });
  } else {
    blocosPlano.push({
      paragrafos: [
        'O plano de preparação não foi incluído neste relatório. O plano possui dez etapas e o progresso fica salvo apenas neste navegador.',
      ],
      itens: [],
    });
  }
  secoes.push({
    numero: 5,
    id: 'progresso-plano',
    titulo: 'Progresso do plano de preparação',
    blocos: blocosPlano,
  });

  // 6. Achados da análise local
  const blocosAnalise: BlocoRelatorio[] = [];
  if (analise) {
    blocosAnalise.push({
      titulo: 'Leitura por regras determinísticas',
      paragrafos: [
        `Foram analisados ${analise.arquivos} arquivo(s). O resumo registra ${analise.achados} achado(s): ${analise.altos} de atenção alta, ${analise.medios} média e ${analise.baixos} baixa.`,
        'A análise é estrutural (presença e formato de campos) e foi feita localmente, com limite de 2 MB por arquivo e 5.000 linhas por CSV. Os arquivos originais não foram enviados, alterados ou armazenados.',
        'Achados estruturais não confirmam obrigação, classificação fiscal correta, crédito ou imposto devido. O conteúdo detalhado de cada arquivo não está disponível neste relatório; consulte os XMLs e o cadastro na fonte.',
      ],
      itens: analise.codigos.length > 0
        ? analise.codigos.map(
            (codigo) =>
              `${codigo}: ${DESCRICAO_CODIGOS_ACHADO[codigo] ?? 'Achado estrutural registrado no resumo local.'}`,
          )
        : ['Nenhum código de achado não informativo foi registrado no resumo.'],
    });
  } else {
    blocosAnalise.push({
      paragrafos: ['O resumo da análise local de arquivos não foi incluído neste relatório.'],
      itens: [],
    });
  }
  secoes.push({
    numero: 6,
    id: 'achados-analise',
    titulo: 'Achados da análise local de arquivos',
    blocos: blocosAnalise,
  });

  // 7. Prioridades iniciais
  const prioridades: string[] = [];
  if (diagnostico) {
    for (const prioridade of diagnostico.prioridades) {
      prioridades.push(
        `Diagnóstico — ${prioridade.titulo} (${prioridade.nivelRotulo.toLowerCase()}): ${prioridade.acaoSugerida}`,
      );
    }
  }
  if (resumoPlano) {
    for (const etapa of resumoPlano.resumo.pendentes.slice(0, 3)) {
      prioridades.push(`Plano — Etapa ${etapa.numero}: ${etapa.titulo}`);
    }
  }
  if (analise) {
    for (const codigo of analise.codigos) {
      if (codigo === 'ARQUIVO_MUITO_GRANDE' || codigo === 'ARQUIVO_VAZIO') continue;
      prioridades.push(
        `Análise local — ${DESCRICAO_CODIGOS_ACHADO[codigo] ?? codigo}. Conferir documentos e cadastro antes de qualquer alteração.`,
      );
    }
  }
  secoes.push({
    numero: 7,
    id: 'prioridades',
    titulo: 'Prioridades iniciais',
    blocos: [
      {
        titulo: 'Inferência educativa — não é fato apurado',
        paragrafos: [
          'As prioridades abaixo foram ordenadas por regras simples a partir dos dados incluídos (maior pontuação declarada, etapas pendentes e códigos de achados). Não constituem plano de ação auditado nem garantia de redução de risco.',
        ],
        itens:
          prioridades.length > 0
            ? Array.from(new Set(prioridades)).slice(0, 12)
            : ['Nenhuma prioridade foi derivada dos dados incluídos. Confirme manualmente os pontos ainda não documentados.'],
      },
    ],
  });

  // 8. Origem e método
  secoes.push({
    numero: 8,
    id: 'origem-metodo',
    titulo: 'Origem da informação e método',
    blocos: [
      {
        paragrafos: [
          'O relatório foi montado por lógica determinística no navegador, sem chamada a modelo de IA generativa nesta geração.',
        ],
        itens: [
          'Informação fornecida: respostas do diagnóstico guiado, marcações de status do plano de preparação e resumo agregado da análise local de arquivos, quando selecionados.',
          'Leitura por regras determinísticas: soma das respostas (0 a 3), classificação por faixas de pontuação, recomendação de plano, percentual de etapas concluídas e contagem de achados.',
          'Inferência educativa: prioridades iniciais, ações sugeridas por dimensão e plano de ação 30/60/90; são orientações genéricas e podem não se aplicar ao caso concreto.',
          'Validação humana — exigem confirmação: classificação fiscal (NCM, cClassTrib, CST, CFOP), créditos, obrigações, preço, contratos, fluxo de caixa, testes de ERP e qualquer decisão da empresa.',
        ],
      },
    ],
  });

  // 9. Limitações e riscos
  secoes.push({
    numero: 9,
    id: 'limitacoes',
    titulo: 'Limitações e riscos',
    blocos: [
      {
        paragrafos: [
          'Este documento não substitui apuração oficial, auditoria, parecer ou análise individualizada por responsável técnico habilitado.',
        ],
        itens: [
          'O diagnóstico guiado é uma autoavaliação declarada; não verifica documentos, cadastros, ERP, apuração ou conformidade legal.',
          'O plano de preparação registra apenas status marcados pelo usuário; não comprova execução, evidência ou conclusão de etapa.',
          'O analisador fiscal faz conferência estrutural de campos e formatos; não valida classificação fiscal, alíquota, crédito, cálculo ou obrigação.',
          'O resumo da análise guarda somente contagens e códigos; o conteúdo original dos arquivos não é armazenado nem recuperado por este relatório.',
          'Regras, cronograma e regulamentação da Reforma Tributária podem mudar; confira sempre as fontes oficiais vigentes antes de decidir.',
          'Os dados locais podem ser apagados pelo usuário em cada ferramenta ou ao limpar os dados do navegador.',
        ],
      },
    ],
  });

  // 10. Plano de ação 30/60/90
  const fase30: string[] = [
    'Reunir as evidências e confirmar com a equipe se as respostas e status declarados refletem a operação atual.',
  ];
  if (diagnostico?.prioridades[0]) {
    fase30.push(`Atuar na prioridade declarada de ${diagnostico.prioridades[0].titulo.toLowerCase()}: ${diagnostico.prioridades[0].acaoSugerida}`);
  }
  if (resumoPlano?.resumo.proximaEtapa) {
    fase30.push(`Avançar na etapa pendente do plano: ${resumoPlano.resumo.proximaEtapa.titulo}.`);
  }
  const fase60: string[] = [
    'Conferir documentos fiscais, cadastro de produtos/serviços e relatórios de apuração dos itens priorizados.',
  ];
  if (resumoPlano && resumoPlano.resumo.pendentes.length > 1) {
    fase60.push(
      `Revisar as próximas etapas pendentes do plano: ${resumoPlano.resumo.pendentes.slice(1, 3).map((etapa) => `${etapa.numero}. ${etapa.titulo}`).join('; ')}.`,
    );
  }
  if (analise && analise.codigos.length > 0) {
    fase60.push('Conferir os achados estruturais da análise local nos XMLs e no cadastro, registrando correções com responsável e data.');
  }
  const fase90: string[] = [
    'Revalidar as respostas e o progresso do plano e atualizar as evidências com o que foi efetivamente concluído.',
  ];
  fase90.push('Revisar as fontes oficiais e o Radar Tributário para incorporar mudanças de regulamentação antes de novas decisões.');
  if (diagnostico?.plano) {
    fase90.push(`Avaliar com a WLF se o escopo de ${diagnostico.plano.nome} faz sentido para o momento da empresa — a sugestão não é automática nem obrigatória.`);
  }
  secoes.push({
    numero: 10,
    id: 'plano-acao',
    titulo: 'Plano de ação 30/60/90',
    blocos: [
      { titulo: 'Inferência educativa — 30 dias', paragrafos: [], itens: Array.from(new Set(fase30)) },
      { titulo: 'Inferência educativa — 60 dias', paragrafos: [], itens: Array.from(new Set(fase60)) },
      { titulo: 'Inferência educativa — 90 dias', paragrafos: [], itens: Array.from(new Set(fase90)) },
    ],
  });

  // 11. Fontes, revisão e validação humana
  secoes.push({
    numero: 11,
    id: 'fontes-validacao',
    titulo: 'Fontes, revisão e validação humana',
    blocos: [
      {
        titulo: 'Fontes oficiais para conferência',
        paragrafos: [
          'Lista de referência para conferência; não esgota a legislação aplicável e não substitui a leitura da redação vigente.',
        ],
        itens: FONTES_RELATORIO_EXECUTIVO.map((fonte) => `${fonte.nome} — ${fonte.url}`),
      },
      {
        titulo: 'Revisão e responsabilidade',
        paragrafos: [
          `Revisão técnica das ferramentas: ${formatarDataLocal(REVISAO_RELATORIO_EXECUTIVO)}. Responsável técnico: Walison Leopoldino Ferreira — CRC ativo, WLF Soluções Fiscais.`,
          'Documento gerado localmente no navegador, sem envio de dados à WLF. Antes de transformar qualquer leitura em decisão, valide documentos, classificação fiscal, crédito e obrigação com responsável técnico e nas fontes oficiais.',
        ],
        itens: [],
      },
    ],
  });

  return { secoes, dataGeracao };
}

function montarMensagemWhatsApp(
  secoes: SecaoRelatorio[],
  dados: DadosRelatorioExecutivo,
): string {
  const partes: string[] = ['Olá! Gerei o Relatório Executivo Educativo da WLF com dados locais.'];
  const diagnostico = dados.diagnostico ?? null;
  if (diagnostico) {
    partes.push(
      `Diagnóstico guiado: ${diagnostico.pontuacao}/${diagnostico.pontuacaoMaxima} pontos (exposição ${diagnostico.nivelRotulo.toLowerCase()}), plano sugerido: ${diagnostico.plano.nome}.`,
    );
  }
  const plano = normalizarResumoPlano(dados.plano);
  if (plano) {
    partes.push(
      `Plano de preparação: ${plano.resumo.concluidas}/${plano.resumo.total} etapas concluídas (${plano.resumo.percentual}%).`,
    );
  }
  if (dados.analise) {
    partes.push(
      `Análise local de arquivos: ${dados.analise.arquivos} arquivo(s), ${dados.analise.achados} achado(s).`,
    );
  }
  partes.push(`O relatório tem ${secoes.length} seções e é educativo; gostaria de conversar sobre os próximos passos.`);
  return partes.join(' ');
}

export function montarRelatorioExecutivo(dados: DadosRelatorioExecutivo): RelatorioExecutivo {
  const { secoes, dataGeracao } = construirSecoes(dados);
  return {
    versao: 1,
    geradoEm: dataGeracao,
    revisaoTecnica: REVISAO_RELATORIO_EXECUTIVO,
    responsavel: 'Walison Leopoldino Ferreira — CRC ativo',
    aviso: AVISO_RELATORIO_EXECUTIVO,
    secoes,
    mensagemWhatsApp: montarMensagemWhatsApp(secoes, dados),
  };
}

export function renderizarRelatorioExecutivoHtml(relatorio: RelatorioExecutivo): string {
  const secoesHtml = relatorio.secoes
    .map((secao) => {
      const blocosHtml = secao.blocos
        .map((bloco) => {
          const titulo = bloco.titulo ? `<h3>${escaparHtml(bloco.titulo)}</h3>` : '';
          const paragrafos = bloco.paragrafos
            .map((paragrafo) => `<p>${escaparHtml(paragrafo)}</p>`)
            .join('');
          const itens = bloco.itens.length
            ? `<ul class="check-list">${bloco.itens
                .map((item) => `<li>${escaparHtml(item)}</li>`)
                .join('')}</ul>`
            : '';
          return `<div class="relatorio-exec__bloco">${titulo}${paragrafos}${itens}</div>`;
        })
        .join('');
      return `<section class="guia-secao relatorio-exec__secao" id="secao-${secao.numero}">
        <h2>${secao.numero}. ${escaparHtml(secao.titulo)}</h2>
        ${blocosHtml}
      </section>`;
    })
    .join('');

  return `<div class="relatorio-exec">
    <header class="relatorio-exec__cabecalho">
      <span class="eyebrow">WLF Soluções Fiscais · Relatório executivo educativo</span>
      <h1>Leitura integrada da preparação fiscal</h1>
      <p class="small muted">Gerado localmente em ${escaparHtml(formatarDataHoraLocal(relatorio.geradoEm))} · Revisão técnica das ferramentas: ${escaparHtml(formatarDataLocal(relatorio.revisaoTecnica))}</p>
      <p class="small muted">Responsável técnico: ${escaparHtml(relatorio.responsavel)}</p>
    </header>
    <div class="aviso aviso--warn" role="note">
      <p><strong>Leia antes de usar.</strong> ${escaparHtml(relatorio.aviso)}</p>
    </div>
    <div class="relatorio-exec__secoes">${secoesHtml}</div>
    <footer class="relatorio-exec__rodape">
      <p>WLF Soluções Fiscais · Documento gerado no navegador, sem envio de dados à WLF. As decisões exigem validação humana e conferência nas fontes oficiais.</p>
    </footer>
  </div>`;
}
