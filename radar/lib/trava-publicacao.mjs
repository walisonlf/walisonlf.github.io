import { CATEGORIAS, RELEVANCIAS } from '../sources.config.mjs';
import { itemForaDoRadar, pareceFiscal, ehNoticiaFiscalTributaria } from './classify.mjs';
import { canonizarUrl, chaveTitulo, mesmoItem } from './util.mjs';

/**
 * Trava de qualidade para publicação automática do Radar.
 *
 * O PR automático só pode ser mesclado sem revisão humana quando TODAS as
 * travas passam para TODOS os itens alterados:
 * 1. fonte conhecida e ativa (oficial ou externa rotulada permitida);
 * 2. filtro fiscal (termo fiscal presente e nada fora do escopo);
 * 3. análise externa somente com revisão editorial registrada e rótulo;
 * 4. sem duplicado e sem item superado apresentado como atual;
 * 5. datas e URL da fonte válidas e coerentes.
 *
 * Qualquer falha mantém o PR aberto para revisão humana. Esta função é pura:
 * quem chama decide o que fazer com o resultado (o workflow só mescla se
 * `aprovado` for true, depois de `npm run verify` verde).
 */

const STATUS_OFICIAL_OK = new Set(['confirmada_fonte_oficial', 'fonte_original_localizada']);
const STATUS_BLOQUEADOS = new Set([
  'aguardando_confirmacao',
  'interpretacao_preliminar',
  'superada',
  'revogada',
]);
/**
 * Resumos-placeholder não são conteúdo editorial. A origem oficial localizada
 * permanece registrada, mas o item precisa aguardar enriquecimento ou revisão
 * humana antes de entrar no Radar público.
 */
function resumoSemConteudoInformativo(valor) {
  const resumo = String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return (
    /^publicacao oficial\b.*\bintitulad[ao]\b/i.test(resumo) ||
    /^a fonte nao forneceu resumo textual\b/i.test(resumo)
  );
}

/** Extrai os campos brutos do frontmatter (valores JSON em uma linha). */
export function parseCamposNoticia(texto) {
  const bruto = String(texto ?? '');
  const match = bruto.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n([\s\S]*))?$/);
  const campos = {};
  for (const linha of (match ? match[1] : '').split(/\r?\n/)) {
    const campo = linha.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!campo) continue;
    let valor = campo[2].trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith('[') && valor.endsWith(']'))
    ) {
      try {
        valor = JSON.parse(valor);
      } catch {
        valor = valor.slice(1, -1);
      }
    } else if (valor === 'true') valor = true;
    else if (valor === 'false') valor = false;
    else if (valor === 'null') valor = null;
    campos[campo[1]] = valor;
  }
  return { campos, corpo: (match?.[2] ?? '').trim() };
}

function dominioRegistravel(host) {
  const partes = String(host ?? '').toLowerCase().replace(/^www\d*\./, '').split('.');
  // gov.br / leg.br / com.br: o domínio registrável tem três rótulos.
  return partes.length >= 3 && ['gov', 'leg', 'com'].includes(partes.at(-2))
    ? partes.slice(-3).join('.')
    : partes.slice(-2).join('.');
}

/** Identidade de ato normativo no título: tipo + número (sem ano/mês). */
export function chaveAto(titulo) {
  const texto = chaveTitulo(titulo);
  const achado = texto.match(
    /\b(ato conjunto|ato declaratorio|instrucao normativa|portaria conjunta|portaria|resolucao|decreto|lei complementar|nota tecnica)\b[^0-9]{0,40}?\bn?\s*(\d{1,4})\b/,
  );
  return achado ? `${achado[1]} ${achado[2]}` : null;
}

/**
 * Localiza publicação posterior do mesmo ato no acervo.
 * Usado tanto pela trava quanto pelo coletor para não propor ato já superado.
 */
export function encontrarAtoPosterior(item, existentes = []) {
  const ato = chaveAto(item?.titulo ?? '');
  const publicado = Date.parse(item?.publicadoEm ?? '');
  if (!ato || !Number.isFinite(publicado)) return null;

  return existentes.find((outro) => {
    if (item?.arquivo && outro.arquivo === item.arquivo) return false;
    const outroPublicado = Date.parse(outro.publicadoEm ?? outro.campos?.publicadoEm ?? '');
    return (
      chaveAto(outro.titulo ?? outro.campos?.titulo ?? '') === ato &&
      Number.isFinite(outroPublicado) &&
      outroPublicado > publicado
    );
  }) ?? null;
}

function avaliarItem(item, { fontesPorId, existentes, agora }) {
  const motivos = [];
  const { arquivo, campos, corpo } = item;
  const rotulo = arquivo || campos.id || campos.titulo || '(sem arquivo)';
  const falhar = (motivo) => motivos.push(`${rotulo}: ${motivo}`);

  if (!/^src\/content\/news\/[^/]+\.md$/.test(arquivo ?? '')) {
    falhar('arquivo fora de src/content/news/');
  }

  const fonte = fontesPorId.get(campos.fonteId);
  if (!fonte) {
    falhar(`fonte desconhecida ou inativa (${campos.fonteId || 'sem fonteId'})`);
    return motivos;
  }
  const naturezaEsperada = fonte.naturezaFonte ?? 'oficial';
  const externa = naturezaEsperada !== 'oficial';
  if (campos.naturezaFonte && campos.naturezaFonte !== naturezaEsperada) {
    falhar(`naturezaFonte "${campos.naturezaFonte}" diverge da fonte (${naturezaEsperada})`);
  }
  if (campos.fonte && fonte.nome && campos.fonte !== fonte.nome) {
    falhar(`nome da fonte diverge do cadastro (${campos.fonte})`);
  }

  // Conteúdo mínimo e classificação válida.
  if (!String(campos.titulo ?? '').trim()) falhar('sem título');
  if (!String(campos.resumo ?? '').trim()) falhar('sem resumo');
  else if (resumoSemConteudoInformativo(campos.resumo)) {
    falhar('resumo genérico sem conteúdo informativo');
  }
  if (!CATEGORIAS.includes(campos.categoria)) falhar(`categoria inválida (${campos.categoria})`);
  if (!RELEVANCIAS.includes(campos.relevancia)) falhar(`relevância inválida (${campos.relevancia})`);

  // Filtro fiscal: termo fiscal e nada fora do escopo/janela.
  if (!pareceFiscal({ titulo: campos.titulo, categoriaOficial: campos.categoria })) {
    falhar('não passou no filtro fiscal (sem termo fiscal no título/categoria)');
  }
  if (!ehNoticiaFiscalTributaria({ titulo: campos.titulo, categoria: campos.categoria, resumo: campos.resumo, publicadoEm: campos.publicadoEm })) {
    falhar('fora do escopo estrito: a manchete não trata diretamente de assunto fiscal ou tributário');
  }
  const fora = itemForaDoRadar({ titulo: campos.titulo, publicadoEm: campos.publicadoEm }, agora);
  if (fora) falhar(`fora do escopo do Radar (${fora})`);

  // Datas válidas e coerentes.
  const publicado = Date.parse(campos.publicadoEm ?? '');
  const coletado = Date.parse(campos.coletadoEm ?? '');
  if (!Number.isFinite(publicado)) falhar('publicadoEm inválido ou ausente');
  if (!Number.isFinite(coletado)) falhar('coletadoEm inválido ou ausente');
  if (Number.isFinite(publicado) && publicado > agora + 24 * 60 * 60 * 1000) {
    falhar('publicadoEm no futuro');
  }
  if (Number.isFinite(publicado) && Number.isFinite(coletado) && coletado < publicado - 24 * 60 * 60 * 1000) {
    falhar('coletadoEm anterior à publicação');
  }

  // URL da fonte: https, mesmo domínio registrável da fonte cadastrada,
  // e link presente no corpo para o leitor conferir a origem.
  let url = null;
  try {
    url = new URL(campos.url);
  } catch {
    falhar('URL da fonte inválida');
  }
  if (url) {
    if (url.protocol !== 'https:') falhar('URL da fonte não é https');
    if (url.username || url.password) falhar('URL da fonte com credenciais embutidas');
    const dominiosFonte = [fonte.url, fonte.site]
      .filter(Boolean)
      .map((u) => {
        try {
          return dominioRegistravel(new URL(u).hostname);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    if (dominiosFonte.length && !dominiosFonte.includes(dominioRegistravel(url.hostname))) {
      falhar(`URL fora do domínio da fonte cadastrada (${url.hostname})`);
    }
    if (!corpo.includes(campos.url)) falhar('corpo sem link para a fonte original');
  }

  // Natureza e verificação.
  const status = campos.statusVerificacao ?? '';
  if (STATUS_BLOQUEADOS.has(status)) falhar(`status de verificação bloqueado (${status})`);
  if (externa) {
    if (campos.revisado !== true) falhar('análise externa sem revisão editorial registrada');
    if (!String(status).startsWith('analise_')) {
      falhar('análise externa sem status de análise rotulado');
    }
    if (!/an[aá]lise/i.test(corpo) || !/(n[aã]o confirma|n[aã]o substitui|n[aã]o [eé] ato oficial)/i.test(corpo)) {
      falhar('análise externa sem rótulo/aviso no corpo');
    }
  } else {
    if (status && !STATUS_OFICIAL_OK.has(status)) {
      falhar(`fonte oficial com status não confirmado (${status})`);
    }
    if (status === 'confirmada_fonte_oficial' && campos.verificado !== true) {
      falhar('status confirmado sem verificado=true');
    }
  }

  // Duplicado e superado em relação ao acervo (e aos demais alterados).
  const urlCanonica = campos.url ? canonizarUrl(campos.url) : '';
  const chave = chaveTitulo(campos.titulo ?? '');
  const ato = chaveAto(campos.titulo ?? '');
  const posterior = encontrarAtoPosterior(
    { titulo: campos.titulo, publicadoEm: campos.publicadoEm, arquivo },
    existentes.map((outro) => ({ arquivo: outro.arquivo, titulo: outro.campos?.titulo, publicadoEm: outro.campos?.publicadoEm })),
  );
  if (posterior) {
    falhar(`superado por publicação posterior do mesmo ato (${posterior.arquivo})`);
  }

  for (const outro of existentes) {
    if (outro.arquivo === arquivo) continue;
    const o = outro.campos;
    if (campos.id && o.id === campos.id) {
      falhar(`id duplicado com ${outro.arquivo}`);
      break;
    }
    if (
      mesmoItem(
        { titulo: campos.titulo, urlCanonica, chaveTitulo: chave },
        { titulo: o.titulo, urlCanonica: o.url ? canonizarUrl(o.url) : '', chaveTitulo: chaveTitulo(o.titulo ?? '') },
      )
    ) {
      falhar(`duplicado de ${outro.arquivo}`);
      break;
    }
  }

  return motivos;
}

/**
 * @param {{alterados: Array, acervo: Array, fontes: Array, agora?: number}} entrada
 * `alterados` e `acervo`: itens { arquivo, campos, corpo }.
 * @returns {{aprovado: boolean, motivos: string[], itens: number}}
 */
export function avaliarTravaPublicacao({ alterados, acervo, fontes, agora = Date.now() }) {
  const fontesPorId = new Map((fontes ?? []).map((f) => [f.id, f]));
  const motivos = [];
  if (!alterados?.length) motivos.push('nenhum item alterado para avaliar');
  for (const item of alterados ?? []) {
    motivos.push(...avaliarItem(item, { fontesPorId, existentes: acervo ?? [], agora }));
  }
  return { aprovado: motivos.length === 0, motivos, itens: alterados?.length ?? 0 };
}
