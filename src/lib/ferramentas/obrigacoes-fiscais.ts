/**
 * Calendário de obrigações fiscais recorrentes.
 *
 * Cada item traz a REGRA de prazo (não uma data de um ano específico), a base
 * legal e a fonte oficial para conferir a data exata do mês/ano — fins de
 * semana, feriados e atos de prorrogação mudam o vencimento concreto, e a
 * Agenda Tributária da Receita Federal (publicada mensalmente por ato
 * declaratório executivo) é a referência oficial dos prazos federais.
 *
 * Nada aqui substitui o calendário oficial do ano nem a legislação da UF e do
 * município do estabelecimento.
 */

export type PeriodicidadeObrigacao = 'Mensal' | 'Trimestral' | 'Anual';
export type TipoObrigacao = 'Pagamento' | 'Entrega' | 'Pagamento e entrega';

export interface ObrigacaoFiscal {
  id: string;
  nome: string;
  tipo: TipoObrigacao;
  periodicidade: PeriodicidadeObrigacao;
  /** Regimes/situações em que a obrigação costuma se aplicar. */
  aplicaA: string[];
  /** Regra recorrente do prazo, sem data de ano específico. */
  regraPrazo: string;
  /** O que acontece quando o dia cai em dia não útil, conforme a norma. */
  diaNaoUtil: string;
  baseLegal: string;
  fonteNome: string;
  fonteUrl: string;
  observacao?: string;
}

const AGENDA_RFB = {
  fonteNome: 'Receita Federal — Agenda Tributária (prazos oficiais do mês)',
  fonteUrl: 'https://www.gov.br/receitafederal/pt-br/assuntos/agenda-tributaria',
} as const;

export const obrigacoesFiscais: ObrigacaoFiscal[] = [
  {
    id: 'pgdas-d-das-simples',
    nome: 'PGDAS-D e DAS — Simples Nacional',
    tipo: 'Pagamento e entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Simples Nacional', 'MEI'],
    regraPrazo:
      'Apuração no PGDAS-D e pagamento do DAS até o dia 20 do mês seguinte ao da receita bruta.',
    diaNaoUtil:
      'Se o dia 20 não for dia útil, o vencimento do DAS é prorrogado para o primeiro dia útil seguinte.',
    baseLegal: 'LC 123/2006 e Resolução CGSN nº 140/2018, arts. 38 e 40',
    fonteNome: 'Receita Federal — PGDAS-D e DEFIS (prazos e multas)',
    fonteUrl:
      'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2025/dezembro/receita-federal-orienta-contribuintes-sobre-a-entrega-do-pgdas-d-e-da-defis-antes-da-entrada-em-vigor-das-novas-regras-de-multa-por-atraso/',
    observacao:
      'Para o MEI, o DAS-MEI segue o mesmo dia 20. A partir de 2026, a multa por atraso do PGDAS-D corre do dia seguinte ao prazo (LC 214/2025 e Resolução CGSN nº 183/2025).',
  },
  {
    id: 'esocial-eventos-periodicos',
    nome: 'eSocial — eventos periódicos da folha',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Empregador', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Eventos periódicos de remuneração e fechamento da folha até o dia 15 do mês seguinte à competência.',
    diaNaoUtil:
      'Se o dia 15 não for dia útil para fins fiscais, o prazo passa para o primeiro dia útil seguinte.',
    baseLegal: 'Manual de Orientação do eSocial (MOS), eventos periódicos',
    ...AGENDA_RFB,
    observacao: 'Eventos não periódicos (admissão, desligamento etc.) têm prazos próprios no MOS.',
  },
  {
    id: 'efd-reinf',
    nome: 'EFD-Reinf — retenções e outras informações fiscais',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real', 'Simples Nacional'],
    regraPrazo: 'Transmissão mensal até o dia 15 do mês subsequente ao mês da escrituração.',
    diaNaoUtil:
      'Se o dia 15 não for dia útil para fins fiscais, o prazo passa para o primeiro dia útil seguinte.',
    baseLegal: 'IN RFB nº 2.043/2021, art. 6º (redação da IN RFB nº 2.163/2023)',
    ...AGENDA_RFB,
    observacao:
      'Substituiu a DIRF para fatos geradores a partir de 2025, junto com eventos do eSocial. Sem fatos a informar no período, em regra não há envio naquele mês.',
  },
  {
    id: 'contribuicoes-folha-irrf',
    nome: 'Contribuições previdenciárias da folha e IRRF sobre salários',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Empregador', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Recolhimento até o dia 20 do mês seguinte à competência, por DARF gerado a partir da DCTFWeb.',
    diaNaoUtil: 'Se o dia 20 não for dia útil, o pagamento é antecipado para o dia útil anterior.',
    baseLegal: 'Lei nº 8.212/1991, art. 30; Lei nº 11.196/2005, art. 70 (IRRF)',
    ...AGENDA_RFB,
    observacao:
      'Prazo de pagamento não é prazo de entrega da DCTFWeb: a guia vence antes da declaração mensal.',
  },
  {
    id: 'fgts-digital',
    nome: 'FGTS Digital — recolhimento mensal',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Empregador'],
    regraPrazo: 'Guia mensal com vencimento até o dia 20 do mês seguinte à competência.',
    diaNaoUtil:
      'Não há vencimento em dia não útil: se o dia 20 coincidir com dia não útil, antecipa para o primeiro dia útil anterior.',
    baseLegal: 'Lei nº 8.036/1990, arts. 17, 17-A e 23 (redação da Lei nº 14.438/2022)',
    fonteNome: 'Ministério do Trabalho e Emprego — FGTS Digital',
    fonteUrl:
      'https://www.gov.br/trabalho-e-emprego/pt-br/servicos/empregador/fgtsdigital/conheca-o-fgts-digital/direto-ao-ponto',
    observacao: 'O recolhimento rescisório tem prazo próprio, contado do desligamento.',
  },
  {
    id: 'retencoes-irrf-csrf',
    nome: 'Retenções na fonte — IRRF e CSLL/PIS/Cofins (CSRF)',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real', 'Simples Nacional'],
    regraPrazo:
      'Recolhimento até o último dia útil do segundo decêndio do mês seguinte ao pagamento ou crédito (em regra, dia 20).',
    diaNaoUtil: 'A própria regra já é em dia útil: sem expediente bancário, antecipa.',
    baseLegal: 'Lei nº 11.196/2005, art. 70; Lei nº 10.833/2003, art. 35',
    ...AGENDA_RFB,
    observacao: 'Há hipóteses com prazos diferentes; confira o código de receita na Agenda do mês.',
  },
  {
    id: 'pis-cofins',
    nome: 'PIS/Pasep e Cofins sobre o faturamento',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Pagamento até o dia 25 do mês subsequente ao dos fatos geradores (entidades financeiras e equiparadas: dia 20).',
    diaNaoUtil: 'Se o dia do vencimento não for dia útil, antecipa para o primeiro dia útil anterior.',
    baseLegal: 'MP nº 2.158-35/2001, art. 18 (redação da Lei nº 11.933/2009)',
    fonteNome: 'Planalto — Lei nº 11.933/2009 (prazos de PIS/Cofins, IPI e contribuições)',
    fonteUrl:
      'https://portaldalegislacao.presidencia.gov.br/ccivil_03/_ato2007-2010/2009/lei/l11933.htm',
    observacao:
      'Na transição da Reforma Tributária, confira os atos vigentes para a competência: a cobrança da CBS altera este recolhimento.',
  },
  {
    id: 'ipi',
    nome: 'IPI — recolhimento mensal (regra geral)',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo: 'Para os demais produtos, até o dia 25 do mês subsequente ao dos fatos geradores.',
    diaNaoUtil: 'Se o dia do vencimento não for dia útil, antecipa para o primeiro dia útil anterior.',
    baseLegal: 'Lei nº 8.383/1991, art. 52 (redação da Lei nº 11.933/2009)',
    fonteNome: 'Planalto — Lei nº 11.933/2009 (prazos de PIS/Cofins, IPI e contribuições)',
    fonteUrl:
      'https://portaldalegislacao.presidencia.gov.br/ccivil_03/_ato2007-2010/2009/lei/l11933.htm',
    observacao:
      'Produtos específicos têm prazos próprios. Na transição da Reforma, o IPI é reduzido/extinto para a maioria dos produtos, com exceções — confira a norma da competência.',
  },
  {
    id: 'efd-contribuicoes',
    nome: 'EFD-Contribuições (PIS/Cofins)',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Transmissão mensal até o 10º dia útil do 2º mês subsequente ao mês a que a escrituração se refere.',
    diaNaoUtil: 'A regra já é contada em dias úteis.',
    baseLegal: 'IN RFB nº 1.252/2012, art. 7º',
    ...AGENDA_RFB,
  },
  {
    id: 'efd-icms-ipi',
    nome: 'EFD ICMS/IPI (SPED Fiscal)',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Arquivo mensal por estabelecimento. O Ajuste SINIEF fixa o dia 5 do mês seguinte à apuração, mas autoriza cada UF a alterar o prazo — vale o calendário da SEFAZ do estado do estabelecimento.',
    diaNaoUtil: 'Conforme a norma da UF; não há regra nacional única.',
    baseLegal: 'Ajuste SINIEF nº 02/2009, cláusula décima segunda',
    fonteNome: 'CONFAZ — Conselho Nacional de Política Fazendária',
    fonteUrl: 'https://www.confaz.fazenda.gov.br/',
    observacao: 'Empresa com estabelecimentos em estados diferentes segue o prazo de cada UF.',
  },
  {
    id: 'icms-iss-pagamento',
    nome: 'ICMS e ISS — pagamento (fora do Simples Nacional)',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Sem data nacional única: o vencimento do ICMS é definido pela legislação de cada UF e o do ISS, pela lei de cada município.',
    diaNaoUtil: 'Conforme a norma estadual/municipal aplicável.',
    baseLegal: 'Regulamento do ICMS de cada UF; Código Tributário de cada município',
    fonteNome: 'CONFAZ — secretarias de fazenda das UFs',
    fonteUrl: 'https://www.confaz.fazenda.gov.br/menu-de-apoio/secretarias%20de%20fazenda%20financas%20e%20tributacao',
    observacao:
      'ICMS-ST, DIFAL e regimes especiais podem ter vencimentos próprios. Na transição da Reforma, ICMS e ISS são reduzidos gradualmente em favor do IBS.',
  },
  {
    id: 'dctfweb-mensal',
    nome: 'DCTFWeb mensal (com MIT)',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real', 'Simples Nacional', 'Empregador'],
    regraPrazo:
      'Apresentação até o último dia útil do mês seguinte ao da ocorrência dos fatos geradores.',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'IN RFB nº 2.237/2024, art. 6º (redação da IN RFB nº 2.248/2025)',
    ...AGENDA_RFB,
    observacao:
      'Desde os fatos geradores de janeiro de 2025, reúne eSocial, EFD-Reinf e o Módulo de Inclusão de Tributos (MIT). A DCTFWeb anual do 13º salário vai até 20 de dezembro (ou dia útil anterior).',
  },
  {
    id: 'dirbi',
    nome: 'DIRBI — benefícios fiscais usufruídos',
    tipo: 'Entrega',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Apresentação até o dia 20 do segundo mês subsequente ao do período de apuração, para quem usufrui benefício do Anexo Único da norma.',
    diaNaoUtil:
      'A norma não prevê prorrogação expressa: o caminho seguro é transmitir até o último dia útil anterior.',
    baseLegal: 'IN RFB nº 2.198/2024, art. 5º (lista de benefícios atualizada por atos posteriores)',
    fonteNome: 'Receita Federal — Benefícios Fiscais e DIRBI (perguntas frequentes)',
    fonteUrl:
      'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/perguntas-frequentes/beneficios-fiscais/beneficios-fiscais',
  },
  {
    id: 'irpj-csll-trimestral',
    nome: 'IRPJ e CSLL trimestrais (Presumido e Real trimestral)',
    tipo: 'Pagamento',
    periodicidade: 'Trimestral',
    aplicaA: ['Lucro Presumido', 'Lucro Real'],
    regraPrazo:
      'Quota única até o último dia útil do mês seguinte ao encerramento do trimestre, ou em até três quotas mensais nos últimos dias úteis dos três meses seguintes (respeitados os valores mínimos por quota).',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'Lei nº 9.430/1996, arts. 5º e 28',
    ...AGENDA_RFB,
  },
  {
    id: 'irpj-csll-estimativa',
    nome: 'IRPJ e CSLL por estimativa mensal (Lucro Real anual)',
    tipo: 'Pagamento',
    periodicidade: 'Mensal',
    aplicaA: ['Lucro Real'],
    regraPrazo: 'Estimativa mensal até o último dia útil do mês seguinte ao da apuração.',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'Lei nº 9.430/1996, arts. 6º e 28',
    ...AGENDA_RFB,
    observacao:
      'O saldo positivo apurado em 31 de dezembro é pago em quota única até o último dia útil de março do ano seguinte.',
  },
  {
    id: 'opcao-simples-nacional',
    nome: 'Opção pelo Simples Nacional (empresa já constituída)',
    tipo: 'Entrega',
    periodicidade: 'Anual',
    aplicaA: ['Simples Nacional'],
    regraPrazo: 'Pedido de opção até o último dia útil do mês de janeiro.',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'LC 123/2006 e Resolução CGSN nº 140/2018',
    fonteNome: 'Portal do Simples Nacional',
    fonteUrl: 'https://www8.receita.fazenda.gov.br/simplesnacional/',
    observacao: 'Pendências cadastrais e fiscais podem impedir a opção; regularize antes do prazo.',
  },
  {
    id: 'defis',
    nome: 'DEFIS — declaração anual do Simples Nacional',
    tipo: 'Entrega',
    periodicidade: 'Anual',
    aplicaA: ['Simples Nacional'],
    regraPrazo: 'Entrega até 31 de março do ano-calendário seguinte ao dos fatos geradores.',
    diaNaoUtil:
      'Confira o calendário oficial do ano: atos da Receita podem ajustar o prazo quando a data cai em dia não útil.',
    baseLegal: 'Resolução CGSN nº 140/2018, art. 72',
    fonteNome: 'Receita Federal — PGDAS-D e DEFIS (prazos e multas)',
    fonteUrl:
      'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2025/dezembro/receita-federal-orienta-contribuintes-sobre-a-entrega-do-pgdas-d-e-da-defis-antes-da-entrada-em-vigor-das-novas-regras-de-multa-por-atraso/',
  },
  {
    id: 'dasn-simei',
    nome: 'DASN-SIMEI — declaração anual do MEI',
    tipo: 'Entrega',
    periodicidade: 'Anual',
    aplicaA: ['MEI'],
    regraPrazo: 'Entrega até 31 de maio do ano seguinte ao do faturamento declarado.',
    diaNaoUtil:
      'Confira o calendário oficial do ano: atos da Receita podem ajustar o prazo quando a data cai em dia não útil.',
    baseLegal: 'LC 123/2006 e Resolução CGSN nº 140/2018',
    fonteNome: 'Portal do Simples Nacional',
    fonteUrl: 'https://www8.receita.fazenda.gov.br/simplesnacional/',
  },
  {
    id: 'ecd',
    nome: 'ECD — Escrituração Contábil Digital',
    tipo: 'Entrega',
    periodicidade: 'Anual',
    aplicaA: ['Lucro Real', 'Lucro Presumido'],
    regraPrazo:
      'Transmissão anual até o último dia útil do mês de junho do ano seguinte ao ano-calendário da escrituração.',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'IN RFB nº 2.003/2021, art. 5º (redação da IN RFB nº 2.142/2023)',
    ...AGENDA_RFB,
    observacao: 'Situações especiais (extinção, cisão, fusão, incorporação) têm prazos próprios.',
  },
  {
    id: 'ecf',
    nome: 'ECF — Escrituração Contábil Fiscal',
    tipo: 'Entrega',
    periodicidade: 'Anual',
    aplicaA: ['Lucro Real', 'Lucro Presumido'],
    regraPrazo:
      'Transmissão anual até o último dia útil do mês de julho do ano seguinte ao ano-calendário a que se refere.',
    diaNaoUtil: 'A regra já é em dia útil.',
    baseLegal: 'IN RFB nº 2.004/2021, art. 3º',
    ...AGENDA_RFB,
    observacao:
      'Em regra não se aplica a optantes do Simples Nacional. Situações especiais têm prazos próprios.',
  },
];

export const periodicidadesObrigacoes: PeriodicidadeObrigacao[] = ['Mensal', 'Trimestral', 'Anual'];

export const regimesObrigacoes: string[] = Array.from(
  new Set(obrigacoesFiscais.flatMap((obrigacao) => obrigacao.aplicaA)),
).sort((a, b) => a.localeCompare(b, 'pt-BR'));

export function normalizarTextoObrigacao(texto: string | null | undefined): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface FiltrosObrigacoes {
  periodicidade?: PeriodicidadeObrigacao | 'todas';
  regime?: string;
  busca?: string;
}

export function filtrarObrigacoes(
  obrigacoes: readonly ObrigacaoFiscal[],
  filtros: FiltrosObrigacoes = {},
): ObrigacaoFiscal[] {
  const busca = normalizarTextoObrigacao(filtros.busca);
  const regime = normalizarTextoObrigacao(filtros.regime);
  return obrigacoes.filter((obrigacao) => {
    if (filtros.periodicidade && filtros.periodicidade !== 'todas') {
      if (obrigacao.periodicidade !== filtros.periodicidade) return false;
    }
    if (regime && regime !== 'todos') {
      const aplica = obrigacao.aplicaA.some(
        (item) => normalizarTextoObrigacao(item) === regime,
      );
      if (!aplica) return false;
    }
    if (busca) {
      const alvo = normalizarTextoObrigacao(
        `${obrigacao.nome} ${obrigacao.regraPrazo} ${obrigacao.baseLegal} ${obrigacao.aplicaA.join(' ')}`,
      );
      if (!busca.split(/\s+/).every((termo) => alvo.includes(termo))) return false;
    }
    return true;
  });
}
