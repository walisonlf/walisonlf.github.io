/**
 * Núcleo puro de leitura, validação, comparação e geração da tabela oficial de
 * classificação tributária IBS/CBS (CST e cClassTrib), extraída da página do
 * Portal DF-e SVRS. Usado pelo script de atualização controlada e pelos testes.
 */
import { hashIntegridade, hojeIso, isoParaDataBr } from './comum.mjs';

export const CLASSIFICACAO_URL = 'https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria';

export function normalizarTextoOficial(valor) {
  return String(valor ?? '')
    .normalize('NFC')
    .replace(/[\u00a0\u2007\u202f\u200b]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extrairArrayDadosOriginais(html) {
  if (typeof html !== 'string' || html.length === 0) throw new Error('Conteúdo HTML vazio.');
  const marcador = /var\s+dadosOriginais\s*=\s*/.exec(html);
  if (!marcador) throw new Error('Página oficial sem o bloco "var dadosOriginais".');
  const inicio = marcador.index + marcador[0].length;
  if (html[inicio] !== '[') throw new Error('Bloco dadosOriginais não começa com um vetor JSON.');
  let nivel = 0;
  let emTexto = false;
  let escape = false;
  let fim = -1;
  for (let i = inicio; i < html.length; i += 1) {
    const ch = html[i];
    if (emTexto) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') emTexto = false;
      continue;
    }
    if (ch === '"') emTexto = true;
    else if (ch === '[') nivel += 1;
    else if (ch === ']') {
      nivel -= 1;
      if (nivel === 0) { fim = i; break; }
    }
  }
  if (fim === -1) throw new Error('Bloco dadosOriginais incompleto (vetor JSON não fechado).');
  let dados;
  try {
    dados = JSON.parse(html.slice(inicio, fim + 1));
  } catch (erro) {
    throw new Error('Bloco dadosOriginais não é um JSON válido: ' + (erro instanceof Error ? erro.message : String(erro)));
  }
  if (!Array.isArray(dados) || dados.length === 0) throw new Error('Bloco dadosOriginais vazio.');
  return dados;
}

export function extrairClassificacaoHtml(html) {
  const grupos = extrairArrayDadosOriginais(html);
  const cst = [];
  const cclass = [];
  const cstVistos = new Set();
  const classeVista = new Set();
  let maiorAtualizacao = '';
  for (const grupo of grupos) {
    const codigoCst = String(grupo?.Cst ?? '').trim();
    if (!/^\d{3}$/.test(codigoCst)) throw new Error('CST fora do formato de 3 dígitos: ' + codigoCst);
    if (cstVistos.has(codigoCst)) throw new Error('CST duplicado na fonte: ' + codigoCst);
    cstVistos.add(codigoCst);
    const descricaoCst = normalizarTextoOficial(grupo?.NomeCst);
    if (!descricaoCst) throw new Error('CST sem descrição: ' + codigoCst);
    cst.push([codigoCst, descricaoCst]);
    if (typeof grupo?.DthPublicacao === 'string' && grupo.DthPublicacao.slice(0, 10) > maiorAtualizacao) {
      maiorAtualizacao = grupo.DthPublicacao.slice(0, 10);
    }
    const classes = Array.isArray(grupo?.ClassificacoesTributarias) ? grupo.ClassificacoesTributarias : [];
    for (const classe of classes) {
      const codigo = String(classe?.CodClassTrib ?? '').trim();
      const cstVinculado = String(classe?.Cst ?? codigoCst).trim();
      if (!/^\d{6}$/.test(codigo)) throw new Error('cClassTrib fora do formato de 6 dígitos: ' + codigo);
      if (classeVista.has(codigo)) throw new Error('cClassTrib duplicado na fonte: ' + codigo);
      classeVista.add(codigo);
      if (cstVinculado !== codigoCst) throw new Error('cClassTrib ' + codigo + ' vinculado a CST divergente do grupo (' + cstVinculado + ' ≠ ' + codigoCst + ').');
      if (!codigo.startsWith(cstVinculado)) throw new Error('Prefixo do cClassTrib ' + codigo + ' difere do CST ' + cstVinculado + '.');
      if (!cstVistos.has(cstVinculado)) throw new Error('cClassTrib ' + codigo + ' vinculado a CST inexistente: ' + cstVinculado);
      const nome = normalizarTextoOficial(classe?.NomeReduzido) || normalizarTextoOficial(classe?.NomeClassTrib);
      if (!nome) throw new Error('cClassTrib sem nome: ' + codigo);
      cclass.push([codigo, cstVinculado, nome]);
      if (typeof classe?.DthPublicacao === 'string' && classe.DthPublicacao.slice(0, 10) > maiorAtualizacao) {
        maiorAtualizacao = classe.DthPublicacao.slice(0, 10);
      }
    }
  }
  if (cst.length === 0) throw new Error('Nenhum CST localizado na fonte.');
  if (cclass.length === 0) throw new Error('Nenhum cClassTrib localizado na fonte.');
  cst.sort((a, b) => a[0].localeCompare(b[0]));
  cclass.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    cst,
    cclass,
    totalCst: cst.length,
    totalCClassTrib: cclass.length,
    maiorAtualizacao: maiorAtualizacao || null,
  };
}

export function compararClassificacao(atual, nova) {
  const atualCls = new Map((atual.cclass ?? []).map(([codigo, cst, nome]) => [codigo, { cst, nome }]));
  const novaCls = new Map((nova.cclass ?? []).map(([codigo, cst, nome]) => [codigo, { cst, nome }]));
  const adicionados = [...novaCls.keys()].filter((codigo) => !atualCls.has(codigo)).sort();
  const removidos = [...atualCls.keys()].filter((codigo) => !novaCls.has(codigo)).sort();
  const vinculosAlterados = [];
  const descricoesAlteradas = [];
  for (const [codigo, novo] of novaCls) {
    const anterior = atualCls.get(codigo);
    if (!anterior) continue;
    if (anterior.cst !== novo.cst) vinculosAlterados.push({ codigo, de: anterior.cst, para: novo.cst });
    if (anterior.nome !== novo.nome) {
      descricoesAlteradas.push({
        tipo: 'cClassTrib',
        codigo,
        de: anterior.nome,
        para: novo.nome,
      });
    }
  }
  const atualCst = new Map((atual.cst ?? []).map(([codigo, descricao]) => [codigo, descricao]));
  const novoCst = new Map((nova.cst ?? []).map(([codigo, descricao]) => [codigo, descricao]));
  const cstAdicionados = [...novoCst.keys()].filter((codigo) => !atualCst.has(codigo)).sort();
  const cstRemovidos = [...atualCst.keys()].filter((codigo) => !novoCst.has(codigo)).sort();
  for (const [codigo, descricao] of novoCst) {
    const anterior = atualCst.get(codigo);
    if (anterior !== undefined && anterior !== descricao) {
      descricoesAlteradas.push({
        tipo: 'CST',
        codigo,
        de: anterior,
        para: descricao,
      });
    }
  }
  descricoesAlteradas.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.codigo.localeCompare(b.codigo));
  const estruturalMudou = adicionados.length > 0 || removidos.length > 0 || vinculosAlterados.length > 0 ||
    cstAdicionados.length > 0 || cstRemovidos.length > 0;
  return {
    adicionados,
    removidos,
    vinculosAlterados,
    cstAdicionados,
    cstRemovidos,
    descricoesAlteradas,
    descricoesDiferentes: descricoesAlteradas.length,
    estruturalMudou,
  };
}

export function hashClassificacaoDados(dados) {
  return hashIntegridade(JSON.stringify({
    cst: dados.cst.map(([codigo, descricao]) => [codigo, descricao]),
    cclass: dados.cclass.map(([codigo, cst, nome]) => [codigo, cst, nome]),
  }));
}

export function gerarArquivoClassificacao(dados, meta) {
  const versao = String(meta.versao ?? '').trim();
  const ato = String(meta.ato ?? '').trim();
  const publicadoEm = String(meta.publicadoEm ?? '').trim();
  const fonteNome = String(meta.fonteNome ?? '').trim() || 'Portal DF-e SVRS — Tabela de Classificação Tributária da Reforma Tributária';
  const fonteUrl = String(meta.fonteUrl ?? '').trim() || CLASSIFICACAO_URL;
  const consultadoEm = String(meta.consultadoEm ?? '').trim() || hojeIso();
  if (!versao || !ato) throw new Error('Versão e ato são obrigatórios para gerar o arquivo de classificação.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publicadoEm)) throw new Error('Data de publicação inválida: ' + publicadoEm);
  if (!/^https:\/\//.test(fonteUrl)) throw new Error('URL da fonte deve usar HTTPS.');
  const cst = [...dados.cst].map(([codigo, descricao]) => [String(codigo), normalizarTextoOficial(descricao)]);
  const cclass = [...dados.cclass].map(([codigo, cstCodigo, nome]) => [String(codigo), String(cstCodigo), normalizarTextoOficial(nome)]);
  cst.sort((a, b) => a[0].localeCompare(b[0]));
  cclass.sort((a, b) => a[0].localeCompare(b[0]));
  const hashConteudo = hashClassificacaoDados({ cst, cclass });
  const linhas = [
    '/**',
    ' * Tabelas oficiais de CST e cClassTrib do IBS e da CBS (' + versao + ').',
    ' * Ato de referência: ' + ato + '.',
    ' * Fonte: ' + fonteUrl,
    ' * Uso: conferir existência e coerência entre CST e cClassTrib no XML e no CSV. Não substitui a análise da operação.',
    ' * Arquivo gerado por scripts/tabelas/atualizar-classificacao.mjs a partir da página oficial.',
    ' */',
    '',
    'export const CLASSIFICACAO_TRIBUTARIA_OFICIAL = {',
    '  versao: ' + JSON.stringify(versao) + ',',
    '  ato: ' + JSON.stringify(ato) + ',',
    '  publicadoEm: ' + JSON.stringify(publicadoEm) + ',',
    '  fonteNome: ' + JSON.stringify(fonteNome) + ',',
    '  fonteUrl: ' + JSON.stringify(fonteUrl) + ',',
    '  totalCst: ' + cst.length + ',',
    '  totalCClassTrib: ' + cclass.length + ',',
    '  hashConteudo: ' + JSON.stringify(hashConteudo) + ',',
    '  consultadoEm: ' + JSON.stringify(consultadoEm) + ',',
    '} as const;',
    '',
    '/** CST do IBS/CBS: [código, descrição]. */',
    'export const CST_IBSCBS: ReadonlyArray<readonly [string, string]> = [',
    ...cst.map(([codigo, descricao]) => '  [' + JSON.stringify(codigo) + ', ' + JSON.stringify(descricao) + '],'),
    '];',
    '',
    '/** cClassTrib: [código, CST vinculado, nome oficial]. */',
    'export const CCLASS_TRIB: ReadonlyArray<readonly [string, string, string]> = [',
    ...cclass.map(([codigo, cstCodigo, nome]) => '  [' + JSON.stringify(codigo) + ', ' + JSON.stringify(cstCodigo) + ', ' + JSON.stringify(nome) + '],'),
    '];',
    '',
  ];
  return { conteudo: linhas.join('\n'), hashConteudo, cst, cclass };
}

export function lerMetadadosClassificacaoArquivo(texto) {
  const lerCampo = (nome) => {
    const match = texto.match(new RegExp(nome + ':\\s*"((?:[^"\\\\]|\\\\.)*)"'));
    return match ? JSON.parse('"' + match[1] + '"') : null;
  };
  const numero = (nome) => {
    const match = texto.match(new RegExp(nome + ':\\s*(\\d+)'));
    return match ? Number(match[1]) : null;
  };
  return {
    versao: lerCampo('versao'),
    ato: lerCampo('ato'),
    publicadoEm: lerCampo('publicadoEm'),
    fonteNome: lerCampo('fonteNome'),
    fonteUrl: lerCampo('fonteUrl'),
    totalCst: numero('totalCst'),
    totalCClassTrib: numero('totalCClassTrib'),
    hashConteudo: lerCampo('hashConteudo'),
    consultadoEm: lerCampo('consultadoEm'),
  };
}

export function prepararAtualizacaoClassificacao({ html, atual, metaAtual, metaNovos = {}, consultadoEm, incluirDescricoes = false }) {
  const nova = extrairClassificacaoHtml(html);
  const comparacao = compararClassificacao(atual, nova);
  const meta = {
    versao: metaNovos.versao || metaAtual.versao,
    ato: metaNovos.ato || metaAtual.ato,
    publicadoEm: metaNovos.publicadoEm || metaAtual.publicadoEm,
    fonteNome: metaNovos.fonteNome || metaAtual.fonteNome,
    fonteUrl: metaNovos.fonteUrl || metaAtual.fonteUrl,
    consultadoEm: consultadoEm || hojeIso(),
  };
  const metaMudou = meta.versao !== metaAtual.versao || meta.ato !== metaAtual.ato ||
    meta.publicadoEm !== metaAtual.publicadoEm || meta.fonteNome !== metaAtual.fonteNome || meta.fonteUrl !== metaAtual.fonteUrl;
  const descricoesAplicaveis = incluirDescricoes && comparacao.descricoesDiferentes > 0;
  const mudou = comparacao.estruturalMudou || metaMudou || descricoesAplicaveis;
  const gerado = gerarArquivoClassificacao(nova, { ...meta, consultadoEm: metaAtual.consultadoEm || meta.consultadoEm });
  if (!mudou) {
    return { nova, comparacao, meta, metaMudou, mudou: false, novoConteudo: null, hashConteudo: gerado.hashConteudo };
  }
  const final = gerarArquivoClassificacao(nova, meta);
  return { nova, comparacao, meta, metaMudou, mudou: true, novoConteudo: final.conteudo, hashConteudo: final.hashConteudo };
}

export { isoParaDataBr };
