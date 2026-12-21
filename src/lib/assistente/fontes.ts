import {
  buscarNaBase,
  ROTULOS_TIPO_ASSISTENTE,
  type EntradaAssistente,
  type ResultadoConsulta,
} from '../assistente-fiscal.ts';
import { normalizarTexto } from '../assistente-fiscal.ts';
import { FONTES_TABELAS_OFICIAIS } from './tabelas-oficiais.ts';
import { validarGovernancaFonte, validarGovernancaFontes, type ResultadoGovernancaFontes } from './governanca-fontes.ts';
import type { FonteRastreavel, StatusFonte } from './tipos.ts';

function statusDaEntrada(entrada: EntradaAssistente): StatusFonte {
  if (entrada.tipo === 'legislacao' || entrada.tipo === 'regulamentacao') return 'vigente';
  if (entrada.tipo === 'radar') return 'noticia';
  if (entrada.tipo === 'analise_juridica') return 'interpretacao';
  return 'interpretacao';
}

function vigenciaDaEntrada(entrada: EntradaAssistente): string {
  if (entrada.tipo === 'legislacao' || entrada.tipo === 'regulamentacao') {
    return 'Conferir redação vigente e cronograma de efeitos na fonte oficial';
  }
  if (entrada.tipo === 'radar') return 'Publicação monitorada; verificar o ato vigente antes de aplicar';
  return 'Conteúdo de apoio; a norma oficial prevalece';
}

function relacaoDaEntrada(entrada: EntradaAssistente): string {
  return ROTULOS_TIPO_ASSISTENTE[entrada.tipo] ?? 'Conteúdo fiscal';
}

export function fonteDaEntrada(entrada: EntradaAssistente): FonteRastreavel {
  const url = entrada.fonteOficial?.url ?? entrada.fonteUrl;
  return {
    id: entrada.id,
    orgao: entrada.fonteOficial?.nome ?? entrada.fonteNome,
    documento: entrada.titulo,
    data: entrada.data,
    vigencia: vigenciaDaEntrada(entrada),
    url,
    parteRelevante: entrada.texto.slice(0, 320),
    relacao: relacaoDaEntrada(entrada),
    status: statusDaEntrada(entrada),
    tipo: entrada.tipo,
    href: entrada.href,
    externo: /^https:\/\//i.test(url) || Boolean(entrada.externo),
  };
}

/** Catálogo ordenado de fontes da base local, sem duplicar IDs. */
export function catalogoDeFontes(base: EntradaAssistente[]): FonteRastreavel[] {
  const vistos = new Set<string>();
  const fontes: FonteRastreavel[] = [];
  for (const entrada of base) {
    if (vistos.has(entrada.id)) continue;
    vistos.add(entrada.id);
    fontes.push(fonteDaEntrada(entrada));
  }
  return fontes;
}

export type ResultadoFontes = {
  fontes: FonteRastreavel[];
  consulta: ResultadoConsulta | null;
};

/** Pesquisa a base local já existente e devolve fontes rastreáveis. */
export function selecionarFontes(
  consulta: string,
  base: EntradaAssistente[],
  limite = 5,
): ResultadoFontes {
  const resultado = buscarNaBase(consulta, base, { limite });
  if (!resultado.encontrou) return { fontes: [], consulta: resultado };
  return {
    fontes: resultado.entradas.map((entrada) => ({
      ...fonteDaEntrada(entrada),
      relacao: relacaoDaEntrada(entrada) + ' · correspondências: ' + entrada.correspondencias.join(', '),
    })),
    consulta: resultado,
  };
}

export const FONTES_REFERENCIA: FonteRastreavel[] = [
  {
    id: 'ref-ec-132-2023',
    orgao: 'Congresso Nacional · Planalto',
    documento: 'Emenda Constitucional 132/2023',
    data: '2023-12-20',
    dataPublicacao: '2023-12-20',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicada em 20/12/2023; efeitos conforme o cronograma constitucional',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    parteRelevante: 'Altera o Sistema Tributário Nacional e institui IBS, CBS e Imposto Seletivo.',
    relacao: 'Norma constitucional da Reforma Tributária',
    status: 'vigente',
    tipo: 'legislacao',
    externo: true,
  },
  {
    id: 'ref-lc-214-2025',
    orgao: 'Congresso Nacional · Planalto',
    documento: 'Lei Complementar 214/2025',
    data: '2025-01-16',
    dataPublicacao: '2025-01-16',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicada em 16/01/2025; regulamentação e cronograma em evolução',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    parteRelevante: 'Disciplina IBS, CBS, Imposto Seletivo, regimes diferenciados e transição.',
    relacao: 'Lei complementar de regulamentação da Reforma Tributária',
    status: 'vigente',
    tipo: 'legislacao',
    externo: true,
  },
  {
    id: 'ref-rfb-reforma',
    orgao: 'Receita Federal do Brasil',
    documento: 'Reforma Tributária do Consumo — página oficial',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Página oficial atualizada periodicamente; consultada em 18/12/2026',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    parteRelevante: 'Orientações oficiais sobre IBS, CBS, transição e obrigações.',
    relacao: 'Fonte oficial de consulta e atualização',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-cgibs',
    orgao: 'Comitê Gestor do IBS',
    documento: 'Portal oficial do CGIBS',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Atos e orientações publicados pelo Comitê; página consultada em 18/12/2026',
    url: 'https://www.cgibs.gov.br/',
    parteRelevante: 'Regulamentação e operacionalização do IBS.',
    relacao: 'Fonte oficial do tributo estadual/municipal',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-nfe',
    orgao: 'Portal Nacional da NF-e',
    documento: 'Nota Fiscal Eletrônica — portal oficial',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Layouts e notas técnicas publicados pelo portal; página consultada em 18/12/2026',
    url: 'https://www.nfe.fazenda.gov.br/',
    parteRelevante: 'Layout, regras de validação e notas técnicas da NF-e.',
    relacao: 'Fonte oficial do documento fiscal',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-nfse',
    orgao: 'Ministério da Fazenda · Portal Nacional da NFS-e',
    documento: 'NFS-e Nacional — documentação atual de produção (leiautes 1.01 e 1.02)',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Documentação de produção consultada em 18/12/2026; confirmar o endpoint e a versão aplicáveis ao município e à operação.',
    url: 'https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/',
    parteRelevante: 'Documentação oficial de produção lista leiaute 1.01 (NT004 + NT007) e leiaute 1.02 (NT009), com endpoints paralelos. A WLF ainda não valida XML/XSD da NFS-e.',
    relacao: 'Fonte técnica oficial do documento fiscal de serviços',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-sped-efd-icms-ipi',
    orgao: 'Receita Federal do Brasil · SPED',
    documento: 'SPED EFD ICMS/IPI — Guia Prático versão 3.2.5',
    data: '2026-12-11',
    dataPublicacao: '2026-12-11',
    dataConsulta: '2026-12-18',
    vigencia: 'Guia Prático versão 3.2.5 publicado em 11/12/2026; consultar atualizações e atos posteriores antes de validar a escrituração.',
    url: 'https://www.gov.br/sped/pt-br/assuntos/escrituracoes-digitais/efd-icms-ipi/manuais-e-documentos-tecnicos/guia-pratico-efd-versao-3-2-5.pdf',
    parteRelevante: 'Manual técnico oficial da EFD ICMS/IPI. A referência não significa que a WLF reproduza todas as regras do PVA ou todos os registros do leiaute.',
    relacao: 'Leiaute e orientação oficial para escrituração fiscal digital',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-cfop-anexo-ii',
    orgao: 'CONFAZ · Conselho Nacional de Política Fazendária',
    documento: 'Anexo II do Convênio SINIEF — Tabela CFOP (Ajuste SINIEF 03/2024)',
    data: '2024-04-29',
    dataPublicacao: '2024-04-29',
    dataConsulta: '2026-12-18',
    vigencia: 'Redação do Ajuste SINIEF 03/2024, com efeitos desde 01/06/2024, observadas alterações posteriores específicas.',
    url: 'https://www.confaz.fazenda.gov.br/legislacao/ajustes/sinief/cfop_cvsn_1-6.24',
    parteRelevante: 'Anexo II do Convênio SINIEF com a relação e as notas explicativas dos CFOP. A escolha do código depende da operação, da finalidade, do documento e da legislação aplicável; a WLF ainda não possui a tabela completa estruturada localmente.',
    relacao: 'Fonte normativa oficial da classificação fiscal das operações e prestações',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-ajuste-sinief-39-25',
    orgao: 'CONFAZ · Conselho Nacional de Política Fazendária',
    documento: 'Ajuste SINIEF 39/2025 — alteração do CFOP 7.667',
    data: '2025-12-09',
    dataPublicacao: '2025-12-09',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicado em 09/12/2025; efeitos a partir de 01/02/2026.',
    url: 'https://www.confaz.fazenda.gov.br/legislacao/ajustes/2025/AJ039_25',
    parteRelevante: 'Altera especificamente a redação do CFOP 7.667 para saídas de combustíveis ou lubrificantes a consumidor ou usuário final em embarcações ou aeronaves em tráfego internacional com destino ao exterior, nas condições do Ajuste.',
    relacao: 'Alteração normativa específica do CFOP 7.667',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-ajuste-sinief-39-25-pb',
    orgao: 'Secretaria de Estado da Receita da Paraíba · SEFAZ-PB',
    documento: 'Decreto nº 47.809/2026 — atualização do CFOP 7.667 (Ajuste SINIEF 39/25)',
    data: '2026-01-30',
    dataPublicacao: '2026-01-30',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicado no DOE de 30/01/2026; efeitos a partir de 01/02/2026.',
    url: 'https://www.sefaz.pb.gov.br/legislacao/397-decretos-estaduais/icms/icms-2026/17247-decreto-n-47-809-de-29-de-janeiro-de-2026',
    parteRelevante: 'O art. 1º altera o CFOP 7.667 do Anexo 07, com base no Ajuste SINIEF 39/25, para saídas de combustíveis ou lubrificantes a consumidor ou usuário final em embarcações ou aeronaves em tráfego internacional com destino ao exterior, nas condições previstas.',
    relacao: 'Implementação estadual oficial de alteração específica do CFOP 7.667',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-nfe-tabela-cfop',
    orgao: 'Portal Nacional da NF-e',
    documento: 'Tabela oficial de CFOP — publicação de 04/09/2026',
    data: '2026-09-04',
    dataPublicacao: '2026-09-04',
    dataConsulta: '2026-12-18',
    vigencia: 'Tabela publicada em 04/09/2026; verificar início/fim de vigência de cada código e atos normativos posteriores.',
    url: 'https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=%2FNJarYc9nus%3D',
    parteRelevante: 'Página oficial do Portal Nacional da NF-e que lista a Tabela de CFOP e os documentos técnicos relacionados. A publicação da tabela não substitui a leitura do Anexo II do Convênio SINIEF e de seus ajustes.',
    relacao: 'Fonte oficial complementar para tabela técnica e indicadores de DF-e',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-confaz',
    orgao: 'CONFAZ',
    documento: 'Conselho Nacional de Política Fazendária',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Convênios e ajustes publicados pelo Conselho; página consultada em 18/12/2026',
    url: 'https://www.confaz.fazenda.gov.br/',
    parteRelevante: 'Convênios e regras de ICMS, inclusive substituição tributária e DIFAL.',
    relacao: 'Fonte oficial do ICMS',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  { ...FONTES_TABELAS_OFICIAIS.ncm },
  { ...FONTES_TABELAS_OFICIAIS.classificacao },
  { ...FONTES_TABELAS_OFICIAIS.creditoPresumido },
];

/** Retorna fontes oficiais gerais relacionadas aos termos do tema. */
/** Audita as fontes de referência contra as regras de governança. */
export function auditarFontesReferencia(hoje?: string): ResultadoGovernancaFontes {
  return validarGovernancaFontes(FONTES_REFERENCIA, { hoje, exigirDominioOficial: true });
}

export function fontesDeReferencia(tema: string, limite = 3): FonteRastreavel[] {
  const normalizado = normalizarTexto(tema);
  const fontesAprovadas = FONTES_REFERENCIA.filter(
    (fonte) => validarGovernancaFonte(fonte, { exigirDominioOficial: true }).every((p) => p.severidade !== 'critico'),
  );
  const pontuadas = fontesAprovadas.map((fonte) => {
    const texto = normalizarTexto(fonte.documento + ' ' + fonte.parteRelevante + ' ' + fonte.orgao);
    let pontos = 0;
    const termosConsulta = normalizado.split(' ').filter((item) => item.length >= 3);
    const palavrasFonte = new Set(texto.split(' ').filter(Boolean));
    for (const termo of termosConsulta) {
      if (palavrasFonte.has(termo)) pontos += 1;
    }
    const contem = (padrao: RegExp) => padrao.test(' ' + normalizado + ' ');
    const textoFonte = normalizarTexto(fonte.parteRelevante + ' ' + fonte.documento + ' ' + fonte.orgao);
    if (contem(/ (ibs|cbs|reforma|transicao|imposto seletivo) /) && /reforma|ibs|cbs|seletivo/.test(textoFonte)) pontos += 2;
    if (contem(/ (icms|st|difal|confaz) /) && /confaz|icms/.test(textoFonte)) pontos += 2;
    // Mantém a LC 214/2025 como fundamento transversal nas análises de operação,
    // sem permitir que novas fontes específicas de CFOP/SPED a expulsem do conjunto.
    if (contem(/ (operacao|icms|st|difal) /) && /214\/2025/.test(fonte.documento)) pontos += 3;
    if (contem(/ (xml|nfe) /) && /nfe/.test(normalizarTexto(fonte.documento))) pontos += 2;
    if (contem(/ (nfse|servico|iss) /) && /nfse/.test(normalizarTexto(fonte.documento + ' ' + fonte.parteRelevante))) pontos += 2;
    if (contem(/ (ncm|classificacao|cadastro|produto) /) && /ncm/.test(normalizarTexto(fonte.documento + ' ' + fonte.id))) pontos += 2;
    if (contem(/ (cclasstrib|classtrib|cst|csosn|ibs|cbs|reforma) /) && /classificacao tributaria/.test(normalizarTexto(fonte.documento + ' ' + fonte.id))) pontos += 2;
    return { fonte, pontos };
  }).filter((item) => item.pontos > 0);
  pontuadas.sort((a, b) => b.pontos - a.pontos);
  return pontuadas.slice(0, limite).map((item) => item.fonte);
}

export function combinarFontes(
  ...listas: Array<FonteRastreavel[] | undefined>
): FonteRastreavel[] {
  const vistos = new Set<string>();
  const resultado: FonteRastreavel[] = [];
  for (const lista of listas) {
    for (const fonte of lista ?? []) {
      if (vistos.has(fonte.id)) continue;
      vistos.add(fonte.id);
      resultado.push(fonte);
    }
  }
  return resultado;
}
