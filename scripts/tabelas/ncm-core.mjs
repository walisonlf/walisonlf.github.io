/**
 * Núcleo puro de leitura, validação e geração da tabela oficial de NCM.
 * Usado pelo script de atualização controlada e pelos testes.
 */
import {
  argumentos,
  dataBrParaIso,
  hashIntegridade,
  isoParaDataBr,
  hojeIso,
} from './comum.mjs';

export const NCM_API_URL = 'https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json';
export const NCM_FONTE_NOME = 'Portal Único Siscomex — Nomenclatura Comum do Mercosul (NCM)';
export const NCM_FONTE_URL = 'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/classificacao-fiscal-de-mercadorias/download-ncm-nomenclatura-comum-do-mercosul';

export function extrairNcmDoJsonSiscomex(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new Error('JSON do Siscomex inválido: esperado objeto.');
  }
  const nomenclaturas = dados.Nomenclaturas;
  if (!Array.isArray(nomenclaturas) || nomenclaturas.length === 0) {
    throw new Error('JSON do Siscomex sem lista Nomenclaturas.');
  }
  const vigenciaTexto = typeof dados.Data_Ultima_Atualizacao_NCM === 'string' ? dados.Data_Ultima_Atualizacao_NCM.trim() : '';
  if (!vigenciaTexto) throw new Error('JSON do Siscomex sem Data_Ultima_Atualizacao_NCM.');
  const dataTexto = vigenciaTexto.replace(/^Vigente em\s+/i, '');
  const atualizadoEm = dataBrParaIso(dataTexto);
  if (!atualizadoEm) throw new Error('Data de vigência da NCM não reconhecida: ' + vigenciaTexto);
  const ato = typeof dados.Ato === 'string' ? dados.Ato.trim() : '';
  if (!ato) throw new Error('JSON do Siscomex sem campo Ato.');

  const codigos = [];
  for (const item of nomenclaturas) {
    const bruto = typeof item?.Codigo === 'string' ? item.Codigo : '';
    const digitos = bruto.replace(/\D+/g, '');
    if (digitos.length === 8) codigos.push(digitos);
  }
  return validarNcmExtraido({ atualizadoEm, vigenciaTexto, ato, codigos });
}

export function validarNcmExtraido(dados) {
  const { atualizadoEm, vigenciaTexto, ato } = dados;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(atualizadoEm ?? '')) throw new Error('Data de atualização da NCM inválida.');
  if (!vigenciaTexto || !ato) throw new Error('Metadados de vigência ou ato ausentes.');
  const codigos = [...(dados.codigos ?? [])];
  if (codigos.length === 0) throw new Error('Nenhum código NCM de 8 dígitos encontrado.');
  const invalido = codigos.find((codigo) => !/^\d{8}$/.test(codigo));
  if (invalido) throw new Error('Código NCM fora do formato de 8 dígitos: ' + invalido);
  const unicos = new Set(codigos);
  if (unicos.size !== codigos.length) {
    throw new Error('Há códigos NCM duplicados na fonte (' + (codigos.length - unicos.size) + ').');
  }
  codigos.sort();
  const conteudo = codigos.join('\n');
  return {
    atualizadoEm,
    vigenciaTexto,
    ato,
    codigos,
    totalCodigos: codigos.length,
    hashConteudo: hashIntegridade(conteudo),
  };
}

export function gerarArquivoNcm(dados, { consultadoEm = hojeIso(), fonteNome = NCM_FONTE_NOME, fonteUrl = NCM_FONTE_URL } = {}) {
  const validado = validarNcmExtraido(dados);
  const linhas = [
    '/**',
    ' * Tabela oficial de códigos NCM (8 dígitos) vigente no Portal Único Siscomex.',
    ' * Gerada a partir do download oficial JSON em ' + isoParaDataBr(validado.atualizadoEm) + '.',
    ' * Fonte: ' + fonteNome + '.',
    ' * Página oficial: ' + fonteUrl,
    ' * A classificação fiscal correta do produto continua dependendo de análise humana.',
    ' */',
    '',
    'export const NCM_OFICIAL = {',
    '  atualizadoEm: ' + JSON.stringify(validado.atualizadoEm) + ',',
    '  vigenciaTexto: ' + JSON.stringify(validado.vigenciaTexto) + ',',
    '  ato: ' + JSON.stringify(validado.ato) + ',',
    '  fonteNome: ' + JSON.stringify(fonteNome) + ',',
    '  fonteUrl: ' + JSON.stringify(fonteUrl) + ',',
    '  totalCodigos: ' + validado.totalCodigos + ',',
    '  hashConteudo: ' + JSON.stringify(validado.hashConteudo) + ',',
    '  consultadoEm: ' + JSON.stringify(consultadoEm) + ',',
    '} as const;',
    '',
    '/** Códigos NCM de 8 dígitos separados por quebra de linha. */',
    'export const NCM_CODIGOS_BRUTO = ' + JSON.stringify(validado.codigos.join('\n')) + ';',
    '',
  ];
  return linhas.join('\n');
}

export function lerArquivoNcm(texto) {
  const lerCampo = (nome) => {
    const match = texto.match(new RegExp(nome + ':\\s*"((?:[^"\\\\]|\\\\.)*)"'));
    return match ? JSON.parse('"' + match[1] + '"') : null;
  };
  const total = texto.match(/totalCodigos:\s*(\d+)/);
  const codigosMatch = texto.match(/NCM_CODIGOS_BRUTO\s*=\s*("(?:[^"\\]|\\.)*");/);
  if (!codigosMatch) throw new Error('Arquivo NCM atual sem NCM_CODIGOS_BRUTO reconhecível.');
  const bruto = JSON.parse(codigosMatch[1]);
  return {
    atualizadoEm: lerCampo('atualizadoEm'),
    vigenciaTexto: lerCampo('vigenciaTexto'),
    ato: lerCampo('ato'),
    fonteNome: lerCampo('fonteNome'),
    fonteUrl: lerCampo('fonteUrl'),
    totalCodigos: total ? Number(total[1]) : null,
    hashConteudo: lerCampo('hashConteudo'),
    consultadoEm: lerCampo('consultadoEm'),
    codigos: bruto.split('\n').map((linha) => linha.trim()).filter(Boolean),
  };
}

export function compararNcm(atual, novo) {
  const atuais = new Set(atual.codigos);
  const novos = new Set(novo.codigos);
  const adicionados = novo.codigos.filter((codigo) => !atuais.has(codigo));
  const removidos = atual.codigos.filter((codigo) => !novos.has(codigo));
  const metadadosAlterados = [];
  for (const campo of ['atualizadoEm', 'vigenciaTexto', 'ato', 'totalCodigos', 'hashConteudo']) {
    if (atual[campo] !== novo[campo]) metadadosAlterados.push(campo);
  }
  return {
    adicionados,
    removidos,
    metadadosAlterados,
    mudou: adicionados.length > 0 || removidos.length > 0 || metadadosAlterados.length > 0,
  };
}

export function prepararAtualizacaoNcm({ jsonTexto, arquivoAtualTexto, consultadoEm, fonteNome, fonteUrl }) {
  const atual = lerArquivoNcm(arquivoAtualTexto);
  let dados;
  try {
    dados = extrairNcmDoJsonSiscomex(JSON.parse(jsonTexto));
  } catch (erro) {
    throw new Error('Validação da fonte NCM falhou: ' + (erro instanceof Error ? erro.message : String(erro)));
  }
  const comparacao = compararNcm(atual, dados);
  if (!comparacao.mudou) {
    return { atual, novo: dados, comparacao, novoConteudo: arquivoAtualTexto, mudou: false };
  }
  const novoConteudo = gerarArquivoNcm(dados, {
    consultadoEm: consultadoEm || hojeIso(),
    fonteNome: fonteNome || atual.fonteNome || NCM_FONTE_NOME,
    fonteUrl: fonteUrl || atual.fonteUrl || NCM_FONTE_URL,
  });
  return { atual, novo: dados, comparacao, novoConteudo, mudou: true };
}

export { argumentos };
