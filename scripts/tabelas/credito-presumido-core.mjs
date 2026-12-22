/**
 * Leitura e comparação da tabela cCredPres publicada no Portal da Conformidade Fácil.
 * O parser é determinístico e falha fechado quando a página perde detalhes, indicadores ou vigências.
 */
import { load } from '../lib/dom.mjs';
import { hashIntegridade, hojeIso } from './comum.mjs';

export const CREDITO_PRESUMIDO_URL = 'https://dfe-portal.svrs.rs.gov.br/CFF/TabelaCreditoPresumido';

export function normalizarTextoCreditoPresumido(valor) {
  return String(valor ?? '')
    .normalize('NFC')
    .replace(/[\u00a0\u2007\u202f\u200b]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function textoVisivel(html) {
  if (typeof html !== 'string' || html.trim().length === 0) throw new Error('HTML da tabela cCredPres vazio.');
  const $ = load(html);
  $('script, style, noscript').remove();
  $('br').replaceWith(' ');
  $('p, div, li, tr, td, th, h1, h2, h3, h4, h5, h6, section').each((_, elemento) => {
    $(elemento).prepend(' ').append(' ');
  });
  return normalizarTextoCreditoPresumido($('body').text());
}

function simNao(texto, campo) {
  const valor = String(texto ?? '').trim().toLowerCase();
  if (valor === 'sim') return true;
  if (valor === 'não' || valor === 'nao') return false;
  throw new Error('Indicador ' + campo + ' ausente ou inválido: ' + (texto || 'vazio') + '.');
}

function dataBrIso(valor, campo) {
  const texto = String(valor ?? '').trim();
  if (texto === 'Não informado' || texto === 'Nao informado' || texto === '') return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!match) throw new Error('Data de vigência ' + campo + ' inválida: ' + texto + '.');
  const iso = match[3] + '-' + match[2] + '-' + match[1];
  const data = new Date(iso + 'T12:00:00Z');
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== iso) {
    throw new Error('Data de vigência ' + campo + ' inexistente: ' + texto + '.');
  }
  return iso;
}

function extrairVigencia(secao, nome, titulo) {
  const inicio = secao.indexOf(titulo);
  if (inicio < 0) throw new Error('Bloco de vigência ' + nome + ' ausente no cCredPres.');
  const resto = secao.slice(inicio + titulo.length);
  const proximoTributo = nome === 'IBS' ? resto.indexOf('CBS (Contribuição sobre Bens e Serviços)') : -1;
  const trecho = (proximoTributo >= 0 ? resto.slice(0, proximoTributo) : resto);
  const match = /Aplicável:\s*(Sim|Não)(?:\s+Início Vigência:\s*(\d{2}\/\d{2}\/\d{4}|Não informado))?(?:\s+Fim Vigência:\s*(\d{2}\/\d{2}\/\d{4}|Indeterminado))?/i.exec(trecho);
  if (!match) throw new Error('Aplicabilidade ou vigência de ' + nome + ' ausente para cCredPres.');
  const aplicavel = simNao(match[1], nome + '.Aplicável');
  const inicioVigencia = dataBrIso(match[2] ?? '', nome + '.Início');
  const fimTexto = String(match[3] ?? '').trim();
  const fimVigencia = fimTexto && fimTexto !== 'Indeterminado'
    ? dataBrIso(fimTexto, nome + '.Fim')
    : null;
  if (!aplicavel && (inicioVigencia || fimVigencia)) {
    throw new Error(nome + ' marcado como não aplicável, mas contém vigência.');
  }
  if (inicioVigencia && fimVigencia && fimVigencia < inicioVigencia) {
    throw new Error('Fim de vigência anterior ao início para ' + nome + '.');
  }
  return { aplicavel, inicioVigencia, fimVigencia };
}

function extrairDetalhe(secao, codigoCabecalho) {
  const descricao = /Código:\s*(\d+)\s+Descrição:\s*(.+?)\s+(?:Configurações:\s*)?Apropria DFE:/i.exec(secao);
  if (!descricao) throw new Error('Descrição ou código não encontrados no detalhe cCredPres ' + codigoCabecalho + '.');
  const codigo = String(descricao[1]).trim();
  if (codigo !== codigoCabecalho) throw new Error('Código divergente no detalhe: título ' + codigoCabecalho + ', conteúdo ' + codigo + '.');
  const configuracoes = /Apropria DFE:\s*(Sim|Não)\s+Apropria Evento:\s*(Sim|Não)\s+Deduz Crédito Presumido:\s*(Sim|Não)\s+Declaração de Pagamento:\s*(Sim|Não)\s+NFe:\s*(Sim|Não)\s+NFCe:\s*(Sim|Não)\s+CTe:\s*(Sim|Não)\s+NFSe:\s*(Sim|Não)/i.exec(secao);
  if (!configuracoes) throw new Error('Configurações ou indicadores incompletos no cCredPres ' + codigo + '.');
  const ibs = extrairVigencia(secao, 'IBS', 'IBS (Imposto sobre Bens e Serviços)');
  const cbs = extrairVigencia(secao, 'CBS', 'CBS (Contribuição sobre Bens e Serviços)');
  const registro = {
    codigo,
    descricao: normalizarTextoCreditoPresumido(descricao[2]),
    apropriaDfe: simNao(configuracoes[1], codigo + '.Apropria DFE'),
    apropriaEvento: simNao(configuracoes[2], codigo + '.Apropria Evento'),
    deduzCreditoPresumido: simNao(configuracoes[3], codigo + '.Deduz Crédito Presumido'),
    declaracaoPagamento: simNao(configuracoes[4], codigo + '.Declaração de Pagamento'),
    documentos: {
      nfe: simNao(configuracoes[5], codigo + '.NFe'),
      nfce: simNao(configuracoes[6], codigo + '.NFCe'),
      cte: simNao(configuracoes[7], codigo + '.CTe'),
      nfse: simNao(configuracoes[8], codigo + '.NFSe'),
    },
    ibs,
    cbs,
  };
  if (!registro.descricao) throw new Error('Descrição vazia no cCredPres ' + codigo + '.');
  if (!ibs.aplicavel && !cbs.aplicavel) throw new Error('cCredPres ' + codigo + ' não é aplicável nem a IBS nem a CBS.');
  return registro;
}

export function extrairCreditoPresumidoHtml(html) {
  const texto = textoVisivel(html);
  if (!/Tabela de Crédito Presumido/i.test(texto)) throw new Error('Página oficial sem o título Tabela de Crédito Presumido.');
  const marcador = /Detalhes do Crédito Presumido\s+(\d+)/gi;
  const encontrados = [...texto.matchAll(marcador)];
  if (encontrados.length === 0) throw new Error('Nenhum detalhe de código cCredPres encontrado.');
  const registros = encontrados.map((match, indice) => {
    const inicio = (match.index ?? 0) + match[0].length;
    const fim = indice + 1 < encontrados.length ? (encontrados[indice + 1]?.index ?? texto.length) : texto.length;
    return extrairDetalhe(texto.slice(inicio, fim), String(match[1]));
  });
  return validarCreditoPresumido(registros);
}

export function validarCreditoPresumido(registros) {
  if (!Array.isArray(registros) || registros.length === 0) throw new Error('Tabela cCredPres sem registros.');
  const vistos = new Set();
  const normalizados = registros.map((item) => {
    const codigo = String(item?.codigo ?? '').trim();
    if (!/^\d{1,3}$/.test(codigo)) throw new Error('Código cCredPres fora do formato: ' + codigo + '.');
    if (vistos.has(codigo)) throw new Error('Código cCredPres duplicado: ' + codigo + '.');
    vistos.add(codigo);
    if (!String(item?.descricao ?? '').trim()) throw new Error('cCredPres sem descrição: ' + codigo + '.');
    for (const campo of ['apropriaDfe', 'apropriaEvento', 'deduzCreditoPresumido', 'declaracaoPagamento']) {
      if (typeof item[campo] !== 'boolean') throw new Error('Indicador ' + campo + ' inválido no cCredPres ' + codigo + '.');
    }
    for (const documento of ['nfe', 'nfce', 'cte', 'nfse']) {
      if (typeof item?.documentos?.[documento] !== 'boolean') throw new Error('Indicador de documento ' + documento + ' inválido no cCredPres ' + codigo + '.');
    }
    for (const tributo of ['ibs', 'cbs']) {
      const vigencia = item?.[tributo];
      if (typeof vigencia?.aplicavel !== 'boolean') throw new Error('Aplicabilidade de ' + tributo + ' inválida no cCredPres ' + codigo + '.');
      for (const data of [vigencia.inicioVigencia, vigencia.fimVigencia]) {
        if (data !== null && (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data))) {
          throw new Error('Data de vigência inválida no cCredPres ' + codigo + '.');
        }
      }
      if (!vigencia.aplicavel && (vigencia.inicioVigencia || vigencia.fimVigencia)) {
        throw new Error('Vigência preenchida para tributo não aplicável no cCredPres ' + codigo + '.');
      }
      if (vigencia.inicioVigencia && vigencia.fimVigencia && vigencia.fimVigencia < vigencia.inicioVigencia) {
        throw new Error('Período de vigência invertido no cCredPres ' + codigo + '.');
      }
    }
    if (!item.ibs.aplicavel && !item.cbs.aplicavel) throw new Error('cCredPres sem tributo aplicável: ' + codigo + '.');
    return {
      codigo,
      descricao: normalizarTextoCreditoPresumido(item.descricao),
      apropriaDfe: item.apropriaDfe,
      apropriaEvento: item.apropriaEvento,
      deduzCreditoPresumido: item.deduzCreditoPresumido,
      declaracaoPagamento: item.declaracaoPagamento,
      documentos: { nfe: item.documentos.nfe, nfce: item.documentos.nfce, cte: item.documentos.cte, nfse: item.documentos.nfse },
      ibs: { aplicavel: item.ibs.aplicavel, inicioVigencia: item.ibs.inicioVigencia, fimVigencia: item.ibs.fimVigencia },
      cbs: { aplicavel: item.cbs.aplicavel, inicioVigencia: item.cbs.inicioVigencia, fimVigencia: item.cbs.fimVigencia },
    };
  });
  normalizados.sort((a, b) => Number(a.codigo) - Number(b.codigo));
  return normalizados;
}

export function hashCreditoPresumidoDados(registros) {
  return hashIntegridade(JSON.stringify(validarCreditoPresumido(registros)));
}

export function compararCreditoPresumido(atual, nova) {
  const atualPorCodigo = new Map(validarCreditoPresumido(atual).map((item) => [item.codigo, item]));
  const novaPorCodigo = new Map(validarCreditoPresumido(nova).map((item) => [item.codigo, item]));
  const adicionados = [...novaPorCodigo.keys()].filter((codigo) => !atualPorCodigo.has(codigo)).sort((a, b) => Number(a) - Number(b));
  const removidos = [...atualPorCodigo.keys()].filter((codigo) => !novaPorCodigo.has(codigo)).sort((a, b) => Number(a) - Number(b));
  const alterados = [];
  for (const [codigo, item] of novaPorCodigo) {
    const anterior = atualPorCodigo.get(codigo);
    if (anterior && JSON.stringify(anterior) !== JSON.stringify(item)) alterados.push(codigo);
  }
  return { adicionados, removidos, alterados, mudou: adicionados.length + removidos.length + alterados.length > 0 };
}

export function gerarArquivoCreditoPresumido(registros, meta) {
  const dados = validarCreditoPresumido(registros);
  const versao = String(meta?.versao ?? '').trim();
  const ato = String(meta?.ato ?? '').trim();
  const publicadoEm = String(meta?.publicadoEm ?? '').trim();
  const consultadoEm = String(meta?.consultadoEm ?? hojeIso()).trim();
  const fonteUrl = String(meta?.fonteUrl ?? CREDITO_PRESUMIDO_URL).trim();
  if (!versao || !ato) throw new Error('Versão e ato são obrigatórios para gerar cCredPres.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publicadoEm) || !/^\d{4}-\d{2}-\d{2}$/.test(consultadoEm)) {
    throw new Error('Datas de publicação/consulta inválidas para cCredPres.');
  }
  if (!/^https:\/\//.test(fonteUrl)) throw new Error('URL da fonte cCredPres deve usar HTTPS.');
  const hashConteudo = hashCreditoPresumidoDados(dados);
  const linhas = [
    '/**',
    ' * Snapshot da Tabela de Código de Crédito Presumido IBS/CBS (' + versao + ').',
    ' * Fonte oficial: ' + fonteUrl,
    ' * Uso: consulta de existência, indicadores e vigências publicados; não determina direito ao crédito.',
    ' * Gerado por scripts/tabelas/atualizar-credito-presumido.mjs após revisão.',
    ' */',
    '',
    'export type VigenciaCreditoPresumido = { aplicavel: boolean; inicioVigencia: string | null; fimVigencia: string | null };',
    'export type CreditoPresumidoOficial = {',
    '  codigo: string; descricao: string; apropriaDfe: boolean; apropriaEvento: boolean;',
    '  deduzCreditoPresumido: boolean; declaracaoPagamento: boolean;',
    '  documentos: { nfe: boolean; nfce: boolean; cte: boolean; nfse: boolean };',
    '  ibs: VigenciaCreditoPresumido; cbs: VigenciaCreditoPresumido;',
    '};',
    '',
    'export const CREDITO_PRESUMIDO_OFICIAL = {',
    '  versao: ' + JSON.stringify(versao) + ',',
    '  ato: ' + JSON.stringify(ato) + ',',
    '  publicadoEm: ' + JSON.stringify(publicadoEm) + ',',
    '  fonteNome: "Portal da Conformidade Fácil — SEFAZ Virtual do Rio Grande do Sul (SVRS)",',
    '  fonteUrl: ' + JSON.stringify(fonteUrl) + ',',
    '  totalCodigos: ' + dados.length + ',',
    '  hashConteudo: ' + JSON.stringify(hashConteudo) + ',',
    '  consultadoEm: ' + JSON.stringify(consultadoEm) + ',',
    '} as const;',
    '',
    'export const CREDITO_PRESUMIDO_IBSCBS: ReadonlyArray<CreditoPresumidoOficial> = ' + JSON.stringify(dados, null, 2) + ' as const;',
    '',
  ];
  return { conteudo: linhas.join('\n'), hashConteudo, registros: dados };
}
