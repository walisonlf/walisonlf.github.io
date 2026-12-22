/**
 * Registro central das tabelas oficiais usadas pela plataforma WLF.
 * Guarda metadados de proveniência, vigência, hash de integridade e histórico.
 * O SHA-256 detecta alterações no conteúdo versionado; não substitui assinatura
 * digital, cadeia de custódia nem confirmação independente da origem do arquivo.
 */
import {
  CLASSIFICACAO_TRIBUTARIA_OFICIAL,
  CCLASS_TRIB,
  CST_IBSCBS,
} from '../../data/tabelas/classificacao-tributaria-oficial.ts';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../../data/tabelas/ncm-oficial.ts';
import { CREDITO_PRESUMIDO_IBSCBS, CREDITO_PRESUMIDO_OFICIAL } from '../../data/tabelas/credito-presumido-oficial.ts';

export type StatusTabelaOficial = 'vigente' | 'parcial' | 'desatualizada' | 'bloqueada';

export type EntradaHistoricoTabela = {
  versao: string;
  data: string;
  hash: string;
  observacao: string;
};

export type RegistroTabelaOficial = {
  id: 'ncm-siscomex' | 'classificacao-tributaria-rt' | 'credito-presumido-ibscbs';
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

export const ALGORITMO_HASH_TABELAS = 'SHA-256 (hash criptográfico; não é assinatura digital)';

/** SHA-256 síncrono sobre a representação UTF-8, compatível com navegador e Node. */
export function hashIntegridade(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const constantes = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const estado: [number, number, number, number, number, number, number, number] = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const comprimentoBits = bytes.length * 8;
  const tamanhoPadded = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(tamanhoPadded);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const parteAlta = Math.floor(comprimentoBits / 0x100000000);
  const parteBaixa = comprimentoBits >>> 0;
  const cauda = tamanhoPadded - 8;
  padded[cauda] = (parteAlta >>> 24) & 0xff;
  padded[cauda + 1] = (parteAlta >>> 16) & 0xff;
  padded[cauda + 2] = (parteAlta >>> 8) & 0xff;
  padded[cauda + 3] = parteAlta & 0xff;
  padded[cauda + 4] = (parteBaixa >>> 24) & 0xff;
  padded[cauda + 5] = (parteBaixa >>> 16) & 0xff;
  padded[cauda + 6] = (parteBaixa >>> 8) & 0xff;
  padded[cauda + 7] = parteBaixa & 0xff;

  const rotr = (valor: number, bits: number) => (valor >>> bits) | (valor << (32 - bits));
  const palavras = new Uint32Array(64);
  for (let deslocamento = 0; deslocamento < tamanhoPadded; deslocamento += 64) {
    for (let indice = 0; indice < 16; indice += 1) {
      const posicao = deslocamento + indice * 4;
      palavras[indice] = (
        ((padded[posicao] ?? 0) << 24) |
        ((padded[posicao + 1] ?? 0) << 16) |
        ((padded[posicao + 2] ?? 0) << 8) |
        (padded[posicao + 3] ?? 0)
      ) >>> 0;
    }
    for (let indice = 16; indice < 64; indice += 1) {
      const x = palavras[indice - 15] ?? 0;
      const y = palavras[indice - 2] ?? 0;
      const sigma0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
      const sigma1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
      palavras[indice] = (
        (palavras[indice - 16] ?? 0) + sigma0 +
        (palavras[indice - 7] ?? 0) + sigma1
      ) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = estado;
    for (let indice = 0; indice < 64; indice += 1) {
      const sigma1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const escolha = (e & f) ^ (~e & g);
      const t1 = (h + sigma1 + escolha + (constantes[indice] ?? 0) + (palavras[indice] ?? 0)) >>> 0;
      const sigma0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maioria = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (sigma0 + maioria) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    estado[0] = ((estado[0] ?? 0) + a) >>> 0;
    estado[1] = ((estado[1] ?? 0) + b) >>> 0;
    estado[2] = ((estado[2] ?? 0) + c) >>> 0;
    estado[3] = ((estado[3] ?? 0) + d) >>> 0;
    estado[4] = ((estado[4] ?? 0) + e) >>> 0;
    estado[5] = ((estado[5] ?? 0) + f) >>> 0;
    estado[6] = ((estado[6] ?? 0) + g) >>> 0;
    estado[7] = ((estado[7] ?? 0) + h) >>> 0;
  }
  return estado.map((valor) => valor.toString(16).padStart(8, '0')).join('');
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

export function conteudoHashCreditoPresumido(): string {
  return JSON.stringify(CREDITO_PRESUMIDO_IBSCBS.map((item) => ({
    codigo: item.codigo,
    descricao: item.descricao,
    apropriaDfe: item.apropriaDfe,
    apropriaEvento: item.apropriaEvento,
    deduzCreditoPresumido: item.deduzCreditoPresumido,
    declaracaoPagamento: item.declaracaoPagamento,
    documentos: { nfe: item.documentos.nfe, nfce: item.documentos.nfce, cte: item.documentos.cte, nfse: item.documentos.nfse },
    ibs: { aplicavel: item.ibs.aplicavel, inicioVigencia: item.ibs.inicioVigencia, fimVigencia: item.ibs.fimVigencia },
    cbs: { aplicavel: item.cbs.aplicavel, inicioVigencia: item.cbs.inicioVigencia, fimVigencia: item.cbs.fimVigencia },
  })));
}

export function hashCreditoPresumidoCalculado(): string {
  return hashIntegridade(conteudoHashCreditoPresumido());
}

const HASH_NCM_REGISTRADO = NCM_OFICIAL.hashConteudo;
const HASH_CLASSIFICACAO_REGISTRADO = CLASSIFICACAO_TRIBUTARIA_OFICIAL.hashConteudo;
const HASH_CREDITO_PRESUMIDO_REGISTRADO = CREDITO_PRESUMIDO_OFICIAL.hashConteudo;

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
  {
    id: 'credito-presumido-ibscbs',
    nome: 'Tabela de Código de Crédito Presumido IBS/CBS (cCredPres)',
    orgao: 'Receita Federal e CGIBS · Portal da Conformidade Fácil / SVRS',
    url: CREDITO_PRESUMIDO_OFICIAL.fonteUrl,
    versao: CREDITO_PRESUMIDO_OFICIAL.versao,
    ato: CREDITO_PRESUMIDO_OFICIAL.ato,
    publicadoEm: CREDITO_PRESUMIDO_OFICIAL.publicadoEm,
    atualizadoEm: CREDITO_PRESUMIDO_OFICIAL.publicadoEm,
    consultadoEm: CREDITO_PRESUMIDO_OFICIAL.consultadoEm,
    vigencia: 'Indicadores e vigências individuais conforme a tabela cCredPres publicada; conferir a hipótese legal e a operação.',
    status: 'vigente',
    totalRegistros: CREDITO_PRESUMIDO_OFICIAL.totalCodigos,
    unidade: 'códigos cCredPres',
    hashRegistrado: CREDITO_PRESUMIDO_OFICIAL.hashConteudo,
    algoritmoHash: ALGORITMO_HASH_TABELAS,
    metodoColeta: 'Extração dos blocos de detalhe, indicadores por DF-e e vigências IBS/CBS da página pública oficial do Portal da Conformidade Fácil / SVRS; script de atualização com dry-run por padrão.',
    evidencia: 'Portal público exibe 13 códigos cCredPres, descrição, apropriação DFE/evento, dedução, declaração de pagamento, permissões por modelo documental e vigências separadas de IBS/CBS.',
    historico: [
      {
        versao: CREDITO_PRESUMIDO_OFICIAL.versao,
        data: CREDITO_PRESUMIDO_OFICIAL.publicadoEm,
        hash: CREDITO_PRESUMIDO_OFICIAL.hashConteudo,
        observacao: 'Snapshot inicial integrado a partir da página pública oficial; atualização controlada e snapshots anteriores não foram arquivados.',
      },
    ],
    limitacoes: [
      'A existência do código e seus indicadores publicados não comprovam, isoladamente, direito ao crédito presumido.',
      'A aplicação depende da hipótese legal, dos requisitos, do adquirente/fornecedor, do documento, da operação e da vigência.',
      'A WLF não calcula valor de crédito nem substitui a análise da LC 214/2025, regulamentos e atos aplicáveis.',
    ],
  },
];

export const FONTES_OFICIAIS_PENDENTES: FonteOficialPendente[] = [
  {
    id: 'nfe-rtc-nt-2025-002-v1-61',
    nome: 'Nota Técnica 2025.002 v1.61 — regras de validação RTC da NF-e/NFC-e',
    orgao: 'Portal Nacional da NF-e — Receita Federal e CGIBS',
    url: 'https://www.nfe.fazenda.gov.br/PORTal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=04BIflQt1aY%3D',
    situacao: 'estrutural',
    motivo: 'A NT 2025.002 v1.61 foi publicada em 09/12/2026 e ajustou regras de validação da versão 1.60. A WLF lê estruturalmente NF-e modelo 55 e extrai grupos selecionados, mas não implementa o conjunto completo de regras da NT, não valida integralmente XSD nem reproduz o autorizador da SEFAZ.',
    usoAtual: 'A leitura WLF serve para conferência preliminar de campos selecionados. Não certifica a validade fiscal do XML, não substitui testes do emissor/SEFAZ e não cobre NFC-e modelo 65.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'nfe-split-nt-2026-006-v1-02',
    nome: 'Nota Técnica 2026.006 v1.02 — vinculação entre NF-e e transação financeira',
    orgao: 'Portal Nacional da NF-e — Receita Federal e CGIBS',
    url: 'https://www.nfe.fazenda.gov.br/PORTal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=04BIflQt1aY%3D',
    situacao: 'nao-integrada',
    motivo: 'A NT 2026.006 v1.02, publicada em 02/12/2026, especifica a vinculação entre NF-e e transação financeira sujeita ao split payment. A WLF não implementa essa vinculação, conciliação por documento/pagamento nem os eventos e integrações operacionais correspondentes.',
    usoAtual: 'A calculadora Split Payment faz somente estimativa educativa de capital de giro com premissas informadas. Não processa transações, não concilia recebimentos por NF-e e não simula a execução técnica da NT 2026.006.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'imposto-seletivo-classificacao',
    nome: 'Informe Técnico 2026.004 v1.00 — tabelas cClassTribIS, CSTIS e NCMIS',
    orgao: 'Portal Nacional da NF-e — Receita Federal e CGIBS',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=7%2FpL4JcNqWM%3D',
    situacao: 'nao-integrada',
    motivo: 'Publicado em 18/12/2026, o IT 2026.004 v1.00 divulga três conjuntos relevantes ao Imposto Seletivo: tabela cClassTribIS (abas cClassIS e CSTIS) e tabela NCMIS (relação NCM × EXTIPI). É uma base separada das tabelas IBS/CBS do IT 2025.002 v1.71. O Informe Técnico descreve as abas cClassIS, CSTIS e NCM × EXTIPI, com vigências, indicadores, alíquotas e regras de base. As planilhas oficiais ainda não foram baixadas, extraídas, versionadas com hash e submetidas a testes; por isso não há validação automática local de cClassIS, CSTIS ou NCMIS.',
    usoAtual: 'A consulta local abrange NCM geral e CST/cClassTrib de IBS/CBS. Não use essas tabelas para classificar Imposto Seletivo nem presuma incidência do IS por NCM; a validação automática de cClassIS, CSTIS e NCMIS permanece indisponível.',
    verificadoEm: '2026-12-22',
  },
  {
    id: 'imposto-seletivo-nt-2026-013',
    nome: 'Nota Técnica 2026.013 v1.00 — leiaute e validações do IS na NF-e/NFC-e',
    orgao: 'Portal Nacional da NF-e — Receita Federal e CGIBS',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=BEIigWk%2BJUg%3D',
    situacao: 'nao-integrada',
    motivo: 'Publicada em 18/12/2026, a NT 2026.013 v1.00 especifica os grupos e campos do Imposto Seletivo e suas regras de validação para NF-e/NFC-e modelos 55/65. O cronograma distingue implantação de campos em produção em 02/02/2027 e implantação de regras de validação em 15/03/2027; o ambiente de teste está previsto para 25/01/2027. A WLF não implementa os grupos IS, as regras UB/W de validação nem o consumo das tabelas cClassTribIS e NCMIS.',
    usoAtual: 'O parser WLF lê grupos tributários selecionados de NF-e modelo 55, mas não implementa o grupo completo do IS, as validações da NT 2026.013 ou NFC-e modelo 65. Não certifica autorização fiscal.',
    verificadoEm: '2026-12-22',
  },
  {
    id: 'cfop',
    nome: 'Tabela de CFOP e Informe Técnico 2023.002 v2.10',
    orgao: 'CONFAZ — Conselho Nacional de Política Fazendária · Portal Nacional NF-e',
    url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?conteudo=74KmX8poGpM%3D',
    situacao: 'nao-integrada',
    motivo: 'O Portal Nacional da NF-e publicou a tabela em 04/09/2026; o arquivo oficial para download é IT_2023_002_v2_10_Tabela_CFOP_Descrição.xlsx. O IT 2023.002 v2.10 documenta início/fim de vigência e indicadores indNFe, indComunica, indTransp, indDevol, indRetor, indAnula, indRemes, indComb e indExclBSCBS. As colunas Título/Descrição reproduzem o Anexo II do Convênio SINIEF s/nº e são apenas informativas: não alteram indicadores, hipóteses de uso nem regras de autorização. A redação dos códigos/descrições continua vinculada ao Anexo II e aos Ajustes SINIEF; em caso de divergência, prevalece o Convênio. A planilha integral ainda não foi baixada, importada, versionada e validada como base local. A alteração pontual do CFOP 7.667 pelo Ajuste SINIEF 39/2025 é monitorada separadamente.',
    usoAtual: 'A plataforma confere somente formato, tipo de operação (entrada/saída) e abrangência (interna, interestadual ou exterior). Ainda não verifica existência oficial, vigência, indicadores por documento, indExclBSCBS ou adequação do código à operação.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'cfop-ajuste-39-25',
    nome: 'Ajuste SINIEF 39/2025 — atualização do CFOP 7.667',
    orgao: 'CONFAZ · SEFAZ-PB',
    url: 'https://www.sefaz.pb.gov.br/legislacao/397-decretos-estaduais/icms/icms-2026/17247-decreto-n-47-809-de-29-de-janeiro-de-2026',
    situacao: 'nao-integrada',
    motivo: 'O Ajuste SINIEF 39/2025 alterou especificamente o CFOP 7.667, com efeitos desde 01/02/2026. O Decreto SEFAZ-PB nº 47.809/2026 reproduz a alteração no regulamento estadual. É uma atualização pontual e não equivale à integração da tabela completa de CFOP.',
    usoAtual: 'Fonte oficial usada para conferir a alteração do CFOP 7.667; a plataforma ainda não mantém uma base estruturada completa de CFOP com vigências e regras por documento.',
    verificadoEm: '2026-12-18',
  },
  {
    id: 'sped',
    nome: 'Leiaute da EFD ICMS/IPI — Guia Prático versão 3.2.5',
    orgao: 'Receita Federal — SPED',
    url: 'https://www.gov.br/sped/pt-br/assuntos/escrituracoes-digitais/efd-icms-ipi/manuais-e-documentos-tecnicos/guia-pratico-efd-versao-3-2-5.pdf',
    situacao: 'estrutural',
    motivo: 'A Receita Federal publicou o Guia Prático EFD ICMS/IPI versão 3.2.5 em 11/12/2026 e o PVA versão corretiva 6.2.1 na mesma data. A versão 6.2.1 inclui correções de validação do campo IND_BENEFICIO em registros selecionados e de exibição da NFGás para o perfil B. O parser local cobre somente campos e registros selecionados; não reproduz o PVA 6.2.1 nem todas as validações oficiais.',
    usoAtual: 'Validação estrutural local e parcial de EFD ICMS/IPI (0000/9999, datas, CFOP/CST em C170 e registros selecionados). A aprovação final deve ocorrer no PVA oficial 6.2.1, sem transmissão nem consulta ao ambiente SPED pela WLF.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'sped-pva-icms-ipi-6-2-1',
    nome: 'PVA EFD ICMS/IPI versão corretiva 6.2.1',
    orgao: 'Receita Federal — SPED',
    url: 'https://www.gov.br/sped/pt-br/assuntos/comunicados/efd-icms-ipi/publicacao-do-programa-efd-icms-ipi-versao-6-2.1',
    situacao: 'estrutural',
    motivo: 'A versão corretiva 6.2.1, publicada em 11/12/2026, atualiza a validação do campo IND_BENEFICIO nos registros C197, C597, D197 e D737 e corrige a exibição de informações da NFGás para o perfil B. O validador WLF não executa o PVA nem replica essas regras integralmente.',
    usoAtual: 'Use o PVA oficial 6.2.1 para a validação final da EFD ICMS/IPI. A WLF realiza somente conferências estruturais locais e parciais.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'sped-contribuicoes',
    nome: 'EFD-Contribuições — PGE oficial e leiaute',
    orgao: 'Receita Federal — SPED',
    url: 'https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/download/sped/efdc',
    situacao: 'estrutural',
    motivo: 'A Receita Federal disponibilizou o PGE EFD-Contribuições versão 6.2.1 em 16/12/2026, corrigindo erro na apuração de Sociedades em Conta de Participação (SCP); a versão 6.2.0 continua disponível para transmissão até 27/12/2026. O Guia Prático v1.35 (18/06/2021) documenta registros como 0000 e C170. O parser local confere apenas campos selecionados (DT_INI/DT_FIN e CST_PIS/CST_COFINS, entre outros) e não reproduz o PGE/PVA oficial.',
    usoAtual: 'Leitura local estrutural de campos selecionados de EFD-Contribuições (registro 0000, C100/C170, datas e CST), sem apuração, transmissão, consulta ao ambiente da Receita ou certificação do arquivo.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'nfse',
    nome: 'Leiaute nacional da NFS-e (incluindo IBS/CBS)',
    orgao: 'Ministério da Fazenda — Portal NFS-e',
    url: 'https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/',
    situacao: 'nao-integrada',
    motivo: 'A documentação de produção, modificada em 18/12/2026, confirma dois endpoints paralelos: leiaute 1.01 (NT004+NT007) e 1.02 (NT009), com esquemas XSD e anexos específicos por versão. As Releases 1, 2 e 3 da NT009 passaram a produção em 08/12/2026. A WLF ainda não implementa validação local dos XSD, regras de negócio ou grupos IBS/CBS da NFS-e; material de homologação não é tratado como produção.',
    usoAtual: 'A leitura local atual cobre somente XML de NF-e modelo 55; NFS-e não é validada nesta versão. A WLF não escolhe nem mistura endpoints 1.01 e 1.02 e não valida os XSD ou anexos específicos de produção.',
    verificadoEm: '2026-12-21',
  },
  {
    id: 'nfse-anexo-c-indop-ibscbs',
    nome: 'Anexo C — Indicadores INDOP IBS/CBS da NFS-e Nacional v1.01',
    orgao: 'Ministério da Fazenda — Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/anexo-c-indop-ibscbs-snnfse-v1.01.xlsx',
    situacao: 'nao-integrada',
    motivo: 'O Portal Nacional publica o Anexo C em XLSX, versão v1.01, com metadados atualizados em 25/11/2026. A referência é comum aos documentos de produção; o arquivo ainda não foi extraído, versionado com hash ou submetido a testes de consistência. Portanto, nenhum código INDOP deste anexo é usado como regra automática pela WLF.',
    usoAtual: 'Referência oficial para consulta manual e acompanhamento. Não existe validação automática de NFS-e nem regra local baseada neste XLSX.',
    verificadoEm: '2026-12-19',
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

  const errosCreditoPresumido: string[] = [];
  const creditosVistos = new Set<string>();
  let codigoAnterior = 0;
  for (const item of CREDITO_PRESUMIDO_IBSCBS) {
    const codigo = String(item.codigo);
    if (!/^\d{1,3}$/.test(codigo)) errosCreditoPresumido.push('Código cCredPres fora do formato: ' + codigo + '.');
    if (creditosVistos.has(codigo)) errosCreditoPresumido.push('Código cCredPres duplicado: ' + codigo + '.');
    creditosVistos.add(codigo);
    const codigoNumero = Number(codigo);
    if (codigoNumero <= codigoAnterior) errosCreditoPresumido.push('Códigos cCredPres não estão em ordem numérica crescente.');
    codigoAnterior = codigoNumero;
    if (!item.descricao.trim()) errosCreditoPresumido.push('cCredPres sem descrição: ' + codigo + '.');
    for (const [nome, valor] of [
      ['apropriaDfe', item.apropriaDfe],
      ['apropriaEvento', item.apropriaEvento],
      ['deduzCreditoPresumido', item.deduzCreditoPresumido],
      ['declaracaoPagamento', item.declaracaoPagamento],
      ['NFe', item.documentos.nfe],
      ['NFCe', item.documentos.nfce],
      ['CTe', item.documentos.cte],
      ['NFSe', item.documentos.nfse],
    ] as const) {
      if (typeof valor !== 'boolean') errosCreditoPresumido.push('Indicador ' + nome + ' inválido no cCredPres ' + codigo + '.');
    }
    for (const tributo of ['ibs', 'cbs'] as const) {
      const vigencia = item[tributo];
      if (typeof vigencia.aplicavel !== 'boolean') errosCreditoPresumido.push('Aplicabilidade ' + tributo + ' inválida no cCredPres ' + codigo + '.');
      if (!dataIsoValida(vigencia.inicioVigencia)) errosCreditoPresumido.push('Início de vigência ' + tributo + ' inválido no cCredPres ' + codigo + '.');
      if (!dataIsoValida(vigencia.fimVigencia)) errosCreditoPresumido.push('Fim de vigência ' + tributo + ' inválido no cCredPres ' + codigo + '.');
      if (!vigencia.aplicavel && (vigencia.inicioVigencia || vigencia.fimVigencia)) {
        errosCreditoPresumido.push('Vigência preenchida para ' + tributo + ' não aplicável no cCredPres ' + codigo + '.');
      }
      if (vigencia.inicioVigencia && vigencia.fimVigencia && vigencia.fimVigencia < vigencia.inicioVigencia) {
        errosCreditoPresumido.push('Período de vigência invertido no cCredPres ' + codigo + ' (' + tributo + ').');
      }
    }
    if (!item.ibs.aplicavel && !item.cbs.aplicavel) errosCreditoPresumido.push('cCredPres sem tributo aplicável: ' + codigo + '.');
  }
  if (CREDITO_PRESUMIDO_IBSCBS.length !== CREDITO_PRESUMIDO_OFICIAL.totalCodigos) {
    errosCreditoPresumido.push('Total de cCredPres diferente do metadado: ' + CREDITO_PRESUMIDO_IBSCBS.length + ' ≠ ' + CREDITO_PRESUMIDO_OFICIAL.totalCodigos + '.');
  }
  const hashCreditoPresumido = hashCreditoPresumidoCalculado();
  if (hashCreditoPresumido !== HASH_CREDITO_PRESUMIDO_REGISTRADO) {
    errosCreditoPresumido.push('Hash do conteúdo cCredPres difere do hash registrado (' + hashCreditoPresumido + ' ≠ ' + HASH_CREDITO_PRESUMIDO_REGISTRADO + ').');
  }
  if (!dataIsoValida(CREDITO_PRESUMIDO_OFICIAL.publicadoEm)) errosCreditoPresumido.push('Data de publicação cCredPres inválida.');
  if (!dataIsoValida(CREDITO_PRESUMIDO_OFICIAL.consultadoEm)) errosCreditoPresumido.push('Data de consulta cCredPres inválida.');
  if (!/^https:\/\//.test(CREDITO_PRESUMIDO_OFICIAL.fonteUrl)) errosCreditoPresumido.push('URL da fonte cCredPres não usa HTTPS.');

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
    {
      id: 'credito-presumido-ibscbs',
      ok: errosCreditoPresumido.length === 0,
      hashRegistrado: HASH_CREDITO_PRESUMIDO_REGISTRADO,
      hashCalculado: hashCreditoPresumido,
      totalEncontrado: CREDITO_PRESUMIDO_IBSCBS.length,
      erros: errosCreditoPresumido,
    },
  ];
  return { ok: itens.every((item) => item.ok), itens };
}
