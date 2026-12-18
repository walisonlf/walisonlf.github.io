/**
 * Registro central das tabelas oficiais usadas pela plataforma WLF.
 * Guarda metadados de proveniência, vigência, hash de integridade e histórico.
 * O hash é uma impressão FNV-1a de 64 bits (não criptográfica) para detectar
 * alterações acidentais no conteúdo versionado.
 */
import {
  CLASSIFICACAO_TRIBUTARIA_OFICIAL,
  CCLASS_TRIB,
  CST_IBSCBS,
} from '../../data/tabelas/classificacao-tributaria-oficial.ts';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../../data/tabelas/ncm-oficial.ts';

export type StatusTabelaOficial = 'vigente' | 'parcial' | 'desatualizada' | 'bloqueada';

export type EntradaHistoricoTabela = {
  versao: string;
  data: string;
  hash: string;
  observacao: string;
};

export type RegistroTabelaOficial = {
  id: 'ncm-siscomex' | 'classificacao-tributaria-rt';
  nome: string;
  orgao: string;
  url: string;
  versao: string;
  ato: string;
  publicadoEm: string | null;
  atualizadoEm: string | null;
  consultadoEm: string;
  vigencia: string;
  status: StatusTabelaOficial;
  totalRegistros: number;
  unidade: string;
  hashRegistrado: string;
  algoritmoHash: string;
  metodoColeta: string;
  evidencia: string;
  historico: EntradaHistoricoTabela[];
  limitacoes: string[];
};

export type FonteOficialPendente = {
  id: string;
  nome: string;
  orgao: string;
  url: string;
  situacao: 'nao-integrada' | 'estrutural';
  motivo: string;
  usoAtual: string;
  verificadoEm: string;
};

export const ALGORITMO_HASH_TABELAS = 'FNV-1a 64 bits (impressão de integridade, não criptográfica)';

/** Hash determinístico sobre a representação UTF-8 do texto. */
export function hashIntegridade(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let hash = 0xcbf29ce484222325n;
  const primo = 0x100000001b3n;
  const mascara = 0xffffffffffffffffn;
  for (const byte of bytes) {
    hash = (hash ^ BigInt(byte)) & mascara;
    hash = (hash * primo) & mascara;
  }
  return hash.toString(16).padStart(16, '0');
}

export function conteudoHashNcm(): string {
  return NCM_CODIGOS_BRUTO.split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0)
    .join('\n');
}

export function conteudoHashClassificacao(): string {
  return JSON.stringify({
    cst: CST_IBSCBS.map(([codigo, descricao]) => [codigo, descricao]),
    cclass: CCLASS_TRIB.map(([codigo, cst, nome]) => [codigo, cst, nome]),
  });
}

export function hashNcmCalculado(): string {
  return hashIntegridade(conteudoHashNcm());
}

export function hashClassificacaoCalculado(): string {
  return hashIntegridade(conteudoHashClassificacao());
}

const HASH_NCM_REGISTRADO = NCM_OFICIAL.hashConteudo;
const HASH_CLASSIFICACAO_REGISTRADO = CLASSIFICACAO_TRIBUTARIA_OFICIAL.hashConteudo;

export const REGISTRO_TABELAS_OFICIAIS: RegistroTabelaOficial[] = [
  {
    id: 'ncm-siscomex',
    nome: 'Nomenclatura Comum do Mercosul (NCM)',
    orgao: 'Receita Federal — Portal Único Siscomex',
    url: NCM_OFICIAL.fonteUrl,
    versao: NCM_OFICIAL.vigenciaTexto,
    ato: NCM_OFICIAL.ato,
    publicadoEm: null,
    atualizadoEm: NCM_OFICIAL.atualizadoEm,
    consultadoEm: NCM_OFICIAL.consultadoEm,
    vigencia: NCM_OFICIAL.vigenciaTexto,
    status: 'vigente',
    totalRegistros: NCM_OFICIAL.totalCodigos,
    unidade: 'códigos NCM de 8 dígitos',
    hashRegistrado: HASH_NCM_REGISTRADO,
    algoritmoHash: ALGORITMO_HASH_TABELAS,
    metodoColeta: 'Download HTTPS do JSON oficial do Portal Único Siscomex; extração dos códigos de 8 dígitos do campo Nomenclaturas; atualização controlada por scripts/tabelas/atualizar-ncm.mjs (dry-run por padrão).',
    evidencia: 'Resposta JSON oficial com Ato = Resolução Gecex nº 948/2026 e Data_Ultima_Atualizacao_NCM = Vigente em 18/12/2026; 10.516 códigos de 8 dígitos no formato 0000.00.00.',
    historico: [
      {
        versao: 'Vigente em 18/12/2026',
        data: '2026-12-18',
        hash: HASH_NCM_REGISTRADO,
        observacao: 'Primeira versão registrada no repositório; snapshots anteriores não foram arquivados.',
      },
    ],
    limitacoes: [
      'A existência do NCM na tabela oficial não confirma a classificação fiscal correta do produto.',
      'A tabela não inclui descrições nem tratamento tributário por NCM; apenas a lista de códigos vigentes.',
    ],
  },
  {
    id: 'classificacao-tributaria-rt',
    nome: 'Tabela de Classificação Tributária IBS/CBS (CST e cClassTrib)',
    orgao: 'Receita Federal e CGIBS — Portal DF-e SVRS',
    url: CLASSIFICACAO_TRIBUTARIA_OFICIAL.fonteUrl,
    versao: CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao,
    ato: CLASSIFICACAO_TRIBUTARIA_OFICIAL.ato,
    publicadoEm: CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm,
    atualizadoEm: '2026-10-30',
    consultadoEm: CLASSIFICACAO_TRIBUTARIA_OFICIAL.consultadoEm,
    vigencia: 'Tabela oficial vigente; conferir cronograma e ato vigente antes de aplicar.',
    status: 'vigente',
    totalRegistros: CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCst + CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCClassTrib,
    unidade: '18 CST e 173 cClassTrib',
    hashRegistrado: HASH_CLASSIFICACAO_REGISTRADO,
    algoritmoHash: ALGORITMO_HASH_TABELAS,
    metodoColeta: 'Leitura do JSON embutido (dadosOriginais) na página oficial do Portal DF-e SVRS; extração de CST, cClassTrib e vínculo CST; atualização controlada por scripts/tabelas/atualizar-classificacao.mjs (dry-run por padrão).',
    evidencia: 'Página oficial do Portal DF-e SVRS com 18 CST e 173 cClassTrib; maior data de atualização dos registros = 30/10/2026; vínculo CST validado em todos os cClassTrib.',
    historico: [
      {
        versao: CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao,
        data: CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm,
        hash: HASH_CLASSIFICACAO_REGISTRADO,
        observacao: 'Versão IT 2025.002 v1.71 extraída da planilha oficial; snapshots anteriores não foram arquivados.',
      },
    ],
    limitacoes: [
      'A existência do CST ou cClassTrib não confirma o enquadramento correto da operação.',
      'Alíquotas, reduções e regras de crédito não fazem parte desta tabela local.',
    ],
  },
];

export const FONTES_OFICIAIS_PENDENTES: FonteOficialPendente[] = [
  {
    id: 'cfop',
    nome: 'Tabela de CFOP (Código Fiscal de Operações e Prestações)',
    orgao: 'CONFAZ — Conselho Nacional de Política Fazendária',
    url: 'https://www.confaz.fazenda.gov.br/legislacao/ajustes/sinief/cfop_cvsn_70_vigente',
    situacao: 'nao-integrada',
    motivo: 'A página oficial do CONFAZ apresenta o histórico de redações em HTML, sem tabela estruturada estável. A tabela completa ainda não foi integrada como base local.',
    usoAtual: 'A plataforma confere formato, tipo de operação (entrada/saída) e abrangência (interna, interestadual ou exterior) do CFOP, sem afirmar existência do código.',
    verificadoEm: '2026-12-18',
  },
  {
    id: 'sped',
    nome: 'Leiautes da EFD ICMS/IPI e da EFD-Contribuições',
    orgao: 'Receita Federal — SPED',
    url: 'http://sped.rfb.gov.br/',
    situacao: 'estrutural',
    motivo: 'O portal oficial do SPED usa HTTP e publica os leiautes em páginas e guias próprios. O validador local cobre apenas regras estruturais documentadas, sem reproduzir o PVA oficial.',
    usoAtual: 'Validação estrutural local de arquivos SPED (0000/9999, campos, datas, CFOP/CST em C170 e registros de crédito), sem transmissão e sem consulta ao ambiente SPED.',
    verificadoEm: '2026-12-18',
  },
  {
    id: 'nfse',
    nome: 'Leiaute nacional da NFS-e (incluindo IBS/CBS)',
    orgao: 'Ministério da Fazenda — Portal NFS-e',
    url: 'https://www.gov.br/nfse/pt-br',
    situacao: 'nao-integrada',
    motivo: 'O portal oficial está disponível, mas o leiaute nacional da NFS-e e os campos de IBS/CBS exigem validação específica ainda não implementada.',
    usoAtual: 'A leitura local atual cobre XML de NF-e modelo 55; NFS-e não é validada nesta versão.',
    verificadoEm: '2026-12-18',
  },
];

export type ResultadoVerificacaoTabela = {
  id: RegistroTabelaOficial['id'];
  ok: boolean;
  hashRegistrado: string;
  hashCalculado: string;
  totalEncontrado: number;
  erros: string[];
};

export type ResultadoIntegridadeTabelas = {
  ok: boolean;
  itens: ResultadoVerificacaoTabela[];
};

function dataIsoValida(valor: string | null): boolean {
  if (!valor) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor + 'T12:00:00Z'));
}

export function verificarIntegridadeTabelas(): ResultadoIntegridadeTabelas {
  const errosNcm: string[] = [];
  const codigos = conteudoHashNcm().split('\n');
  const unicos = new Set(codigos);
  if (codigos.length !== NCM_OFICIAL.totalCodigos) {
    errosNcm.push('Total de NCM diferente do metadado: ' + codigos.length + ' ≠ ' + NCM_OFICIAL.totalCodigos + '.');
  }
  if (unicos.size !== codigos.length) errosNcm.push('Há códigos NCM duplicados.');
  if (codigos.some((codigo) => !/^\d{8}$/.test(codigo))) errosNcm.push('Há NCM fora do formato de 8 dígitos.');
  for (let i = 1; i < codigos.length; i += 1) {
    const anterior = codigos[i - 1] ?? '';
    const atual = codigos[i] ?? '';
    if (anterior >= atual) {
      errosNcm.push('Ordem não estritamente crescente próxima ao índice ' + i + '.');
      break;
    }
  }
  const hashNcm = hashNcmCalculado();
  if (hashNcm !== HASH_NCM_REGISTRADO) {
    errosNcm.push('Hash do conteúdo NCM difere do hash registrado (' + hashNcm + ' ≠ ' + HASH_NCM_REGISTRADO + ').');
  }
  if (!dataIsoValida(NCM_OFICIAL.atualizadoEm)) errosNcm.push('Data de atualização da NCM inválida.');
  if (!/^https:\/\//.test(NCM_OFICIAL.fonteUrl)) errosNcm.push('URL da NCM não usa HTTPS.');

  const errosClassificacao: string[] = [];
  const cstPorCodigo = new Map<string, string>();
  for (const [codigo, descricao] of CST_IBSCBS) {
    if (!/^\d{3}$/.test(codigo)) errosClassificacao.push('CST fora do formato de 3 dígitos: ' + codigo + '.');
    if (cstPorCodigo.has(codigo)) errosClassificacao.push('CST duplicado: ' + codigo + '.');
    if (!descricao.trim()) errosClassificacao.push('CST sem descrição: ' + codigo + '.');
    cstPorCodigo.set(codigo, descricao);
  }
  const cclassVistos = new Set<string>();
  for (const [codigo, cst, nome] of CCLASS_TRIB) {
    if (!/^\d{6}$/.test(codigo)) errosClassificacao.push('cClassTrib fora do formato de 6 dígitos: ' + codigo + '.');
    if (cclassVistos.has(codigo)) errosClassificacao.push('cClassTrib duplicado: ' + codigo + '.');
    cclassVistos.add(codigo);
    if (!cstPorCodigo.has(cst)) errosClassificacao.push('cClassTrib ' + codigo + ' vinculado a CST inexistente: ' + cst + '.');
    if (!codigo.startsWith(cst)) errosClassificacao.push('Prefixo do cClassTrib ' + codigo + ' difere do CST vinculado ' + cst + '.');
    if (!nome.trim()) errosClassificacao.push('cClassTrib sem nome: ' + codigo + '.');
  }
  if (CST_IBSCBS.length !== CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCst) {
    errosClassificacao.push('Total de CST diferente do metadado: ' + CST_IBSCBS.length + ' ≠ ' + CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCst + '.');
  }
  if (CCLASS_TRIB.length !== CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCClassTrib) {
    errosClassificacao.push('Total de cClassTrib diferente do metadado: ' + CCLASS_TRIB.length + ' ≠ ' + CLASSIFICACAO_TRIBUTARIA_OFICIAL.totalCClassTrib + '.');
  }
  const hashClassificacao = hashClassificacaoCalculado();
  if (hashClassificacao !== HASH_CLASSIFICACAO_REGISTRADO) {
    errosClassificacao.push('Hash do conteúdo de classificação difere do hash registrado (' + hashClassificacao + ' ≠ ' + HASH_CLASSIFICACAO_REGISTRADO + ').');
  }
  if (!dataIsoValida(CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm)) errosClassificacao.push('Data de publicação da classificação inválida.');
  if (!/^https:\/\//.test(CLASSIFICACAO_TRIBUTARIA_OFICIAL.fonteUrl)) errosClassificacao.push('URL da classificação não usa HTTPS.');

  const itens: ResultadoVerificacaoTabela[] = [
    {
      id: 'ncm-siscomex',
      ok: errosNcm.length === 0,
      hashRegistrado: HASH_NCM_REGISTRADO,
      hashCalculado: hashNcm,
      totalEncontrado: codigos.length,
      erros: errosNcm,
    },
    {
      id: 'classificacao-tributaria-rt',
      ok: errosClassificacao.length === 0,
      hashRegistrado: HASH_CLASSIFICACAO_REGISTRADO,
      hashCalculado: hashClassificacao,
      totalEncontrado: CST_IBSCBS.length + CCLASS_TRIB.length,
      erros: errosClassificacao,
    },
  ];
  return { ok: itens.every((item) => item.ok), itens };
}
