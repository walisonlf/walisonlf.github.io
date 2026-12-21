import {
  CLASSIFICACAO_TRIBUTARIA_OFICIAL,
  CCLASS_TRIB,
  CST_IBSCBS,
} from '../../data/tabelas/classificacao-tributaria-oficial.ts';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../../data/tabelas/ncm-oficial.ts';
import { CREDITO_PRESUMIDO_IBSCBS, CREDITO_PRESUMIDO_OFICIAL, type CreditoPresumidoOficial } from '../../data/tabelas/credito-presumido-oficial.ts';
import { REGISTRO_TABELAS_OFICIAIS } from './registro-tabelas.ts';
import type { FonteRastreavel } from './tipos.ts';

export type InfoNcmOficial = { codigo: string; valido: boolean };
export type InfoCstIbsCbsOficial = { codigo: string; descricao: string };
export type InfoCClassTribOficial = { codigo: string; cst: string; nome: string };\nexport type InfoCreditoPresumidoOficial = CreditoPresumidoOficial;

const NCM_VALIDOS = new Set(
  NCM_CODIGOS_BRUTO.split('\n').map((item) => item.trim()).filter((item) => item.length > 0),
);
const CST_POR_CODIGO = new Map(CST_IBSCBS.map(([codigo, descricao]) => [codigo, descricao] as const));
const CCLASS_POR_CODIGO = new Map(
  CCLASS_TRIB.map(([codigo, cst, nome]) => [codigo, { codigo, cst, nome }] as const),
);
const CREDITO_PRESUMIDO_POR_CODIGO = new Map(
  CREDITO_PRESUMIDO_IBSCBS.map((item) => [item.codigo, item] as const),
);

export function normalizarCodigoFiscal(valor: string): string {
  return valor.replace(/\D+/g, '');
}

export function consultarNcmOficial(valor: string): InfoNcmOficial {
  const codigo = normalizarCodigoFiscal(valor);
  return { codigo, valido: codigo.length === 8 && NCM_VALIDOS.has(codigo) };
}

export function consultarCstIbsCbsOficial(valor: string): InfoCstIbsCbsOficial | null {
  const codigo = normalizarCodigoFiscal(valor);
  const descricao = CST_POR_CODIGO.get(codigo);
  return descricao ? { codigo, descricao } : null;
}

export function consultarCClassTribOficial(valor: string): InfoCClassTribOficial | null {
  const codigo = normalizarCodigoFiscal(valor);
  return CCLASS_POR_CODIGO.get(codigo) ?? null;
}

/** Consulta existência, indicadores e vigências publicados para o código cCredPres. */
export function consultarCreditoPresumidoOficial(valor: string): InfoCreditoPresumidoOficial | null {
  const codigo = normalizarCodigoFiscal(valor);
  return CREDITO_PRESUMIDO_POR_CODIGO.get(codigo) ?? null;
}

export const DADOS_TABELAS_OFICIAIS = {
  ncm: NCM_OFICIAL,
  classificacaoTributaria: CLASSIFICACAO_TRIBUTARIA_OFICIAL,
  creditoPresumido: CREDITO_PRESUMIDO_OFICIAL,
} as const;

export function resumoNcmOficial(): string {
  return `${NCM_OFICIAL.vigenciaTexto} · ${NCM_OFICIAL.ato} · ${NCM_OFICIAL.totalCodigos} códigos`;
}

export function resumoClassificacaoOficial(): string {
  return `${CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao} · ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.ato} · ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCst} CST e ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCClassTrib} cClassTrib`;
}

export function resumoCreditoPresumidoOficial(): string {
  return `${CREDITO_PRESUMIDO_OFICIAL.versao} · ${CREDITO_PRESUMIDO_OFICIAL.totalCodigos} códigos cCredPres · ${CREDITO_PRESUMIDO_OFICIAL.publicadoEm}`;
}

export function versaoClassificacaoOficial(): string {
  return CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao;
}

const REGISTRO_NCM = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'ncm-siscomex');
const REGISTRO_CLASSIFICACAO = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'classificacao-tributaria-rt');
const REGISTRO_CREDITO_PRESUMIDO = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'credito-presumido-ibscbs');

export const FONTES_TABELAS_OFICIAIS: Record<'ncm' | 'classificacao' | 'creditoPresumido', FonteRastreavel> = {
  ncm: {
    id: 'tabela-ncm-siscomex',
    orgao: 'Receita Federal · Portal Único Siscomex',
    documento: `Tabela oficial de NCM (${NCM_OFICIAL.totalCodigos} códigos)`,
    data: NCM_OFICIAL.atualizadoEm,
    vigencia: `${NCM_OFICIAL.vigenciaTexto}; ${NCM_OFICIAL.ato}`,
    url: NCM_OFICIAL.fonteUrl,
    parteRelevante: `Códigos NCM de 8 dígitos vigentes no Portal Único Siscomex (${NCM_OFICIAL.vigenciaTexto}).`,
    relacao: 'Tabela oficial usada para conferir a existência do NCM informado',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
    versao: REGISTRO_NCM?.versao,
    dataPublicacao: REGISTRO_NCM?.publicadoEm ?? undefined,
    dataConsulta: REGISTRO_NCM?.consultadoEm,
    dataAtualizacao: REGISTRO_NCM?.atualizadoEm ?? undefined,
    metodoColeta: REGISTRO_NCM?.metodoColeta,
    evidencia: REGISTRO_NCM?.evidencia,
    hashConteudo: REGISTRO_NCM?.hashRegistrado,
  },
  classificacao: {
    id: 'tabela-classificacao-tributaria-rt',
    orgao: 'Receita Federal e CGIBS · Portal DF-e SVRS',
    documento: `Tabela de Classificação Tributária IBS/CBS — ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao}`,
    data: CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm,
    vigencia: `Tabela oficial vigente; ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.ato}`,
    url: CLASSIFICACAO_TRIBUTARIA_OFICIAL.fonteUrl,
    parteRelevante: `${CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCst} CST de IBS/CBS e ${CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCClassTrib} códigos cClassTrib com o CST vinculado.`,
    relacao: 'Tabela oficial usada para conferir CST de IBS/CBS, cClassTrib e o vínculo entre eles',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
    versao: REGISTRO_CLASSIFICACAO?.versao,
    dataPublicacao: REGISTRO_CLASSIFICACAO?.publicadoEm ?? undefined,
    dataConsulta: REGISTRO_CLASSIFICACAO?.consultadoEm,
    dataAtualizacao: REGISTRO_CLASSIFICACAO?.atualizadoEm ?? undefined,
    metodoColeta: REGISTRO_CLASSIFICACAO?.metodoColeta,
    evidencia: REGISTRO_CLASSIFICACAO?.evidencia,
    hashConteudo: REGISTRO_CLASSIFICACAO?.hashRegistrado,
  },
  creditoPresumido: {
    id: 'tabela-credito-presumido-ibscbs',
    orgao: 'Receita Federal e CGIBS · Portal da Conformidade Fácil / SVRS',
    documento: `Tabela de Código de Crédito Presumido IBS/CBS — ${CREDITO_PRESUMIDO_OFICIAL.versao}`,
    data: CREDITO_PRESUMIDO_OFICIAL.publicadoEm,
    vigencia: 'Indicadores e períodos de vigência por código conforme o portal oficial; aplicação depende da hipótese legal.',
    url: CREDITO_PRESUMIDO_OFICIAL.fonteUrl,
    parteRelevante: `${CREDITO_PRESUMIDO_OFICIAL.totalCodigos} códigos cCredPres com indicadores de apropriação, dedução, documentos e vigência individual de IBS/CBS.`,
    relacao: 'Tabela oficial usada para consultar existência e indicadores publicados do código cCredPres; não comprova direito ao crédito.',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
    versao: REGISTRO_CREDITO_PRESUMIDO?.versao,
    dataPublicacao: REGISTRO_CREDITO_PRESUMIDO?.publicadoEm ?? undefined,
    dataConsulta: REGISTRO_CREDITO_PRESUMIDO?.consultadoEm,
    dataAtualizacao: REGISTRO_CREDITO_PRESUMIDO?.atualizadoEm ?? undefined,
    metodoColeta: REGISTRO_CREDITO_PRESUMIDO?.metodoColeta,
    evidencia: REGISTRO_CREDITO_PRESUMIDO?.evidencia,
    hashConteudo: REGISTRO_CREDITO_PRESUMIDO?.hashRegistrado,
  },
};

export function fontesTabelasOficiais(tipos: Array<'ncm' | 'classificacao' | 'creditoPresumido'> = ['ncm', 'classificacao', 'creditoPresumido']): FonteRastreavel[] {
  return tipos.map((tipo) => ({ ...FONTES_TABELAS_OFICIAIS[tipo] }));
}

export { verificarIntegridadeTabelas as verificarIntegridadeTabelasOficiais } from './registro-tabelas.ts';
