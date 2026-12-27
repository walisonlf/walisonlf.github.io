/**
 * WLF — índice de conhecimento em grafo, construído somente a partir da base pública
 * versionada entregue ao Assistente Fiscal.
 *
 * As arestas representam metadados explícitos (termos cadastrados e URLs citadas).
 * Não inferem causalidade, vigência, incidência ou vínculo jurídico.
 */

export type EntradaGrafo = {
  id: string;
  titulo: string;
  data?: string;
  termos?: readonly string[];
  fonteNome?: string;
  fonteUrl?: string;
  fonteOficial?: { nome: string; url: string };
};

export type NoGrafo = {
  id: string;
  tipo: 'documento' | 'termo' | 'fonte';
  rotulo: string;
  documentoId?: string;
  url?: string;
  oficial?: boolean;
  data?: string;
};

export type ArestaGrafo = {
  de: string;
  para: string;
  tipo: 'INDEXED_BY_TERM' | 'CITES_SOURCE';
  evidencia: 'termos_cadastrados' | 'fonte_oficial' | 'referencia_publica';
};

export type GrafoConhecimento = {
  versao: 'WLF-GRAPH/1';
  nos: readonly NoGrafo[];
  arestas: readonly ArestaGrafo[];
  resumo: {
    documentos: number;
    termos: number;
    fontes: number;
    arestas: number;
  };
};

export type ResultadoRelacionadoGrafo = {
  documentoId: string;
  pontuacao: number;
  relacoes: readonly string[];
};

const TERMOS_GENERICOS = new Set([
  'radar',
  'reforma tributaria',
  'legislacao federal',
  'legislacao estadual',
  'legislacao municipal',
  'publicacao oficial monitorada',
  'noticias',
  'noticia',
  'tributario',
  'direito tributario',
  '2026',
  '2027',
]);

const TERMOS_FISCAIS_ESPECIFICOS = new Set([
  'ibs', 'cbs', 'icms', 'iss', 'issqn', 'difal', 'ncm', 'cclasstrib',
  'icms st', 'icmsst', 'pis', 'cofins', 'ipi', 'sped', 'efd', 'nfe',
  'nfce', 'nfse', 'cte', 'mdfe', 'cest', 'cfop', 'csosn',
  'split payment', 'simples nacional', 'lucro presumido', 'lucro real',
  'imposto seletivo', 'ccredpres',
]);

function normalizarTermo(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function termoIndexavel(valor: string): string | null {
  const normalizado = normalizarTermo(valor);
  if (!normalizado || /^\d+$/.test(normalizado) || TERMOS_GENERICOS.has(normalizado)) return null;
  if (normalizado.length < 3 && !TERMOS_FISCAIS_ESPECIFICOS.has(normalizado)) return null;
  return normalizado;
}

function urlHttps(valor: string | undefined): string | null {
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

/**
 * Constrói uma projeção imutável do conteúdo já publicado e versionado.
 * A função não faz consultas de rede, não grava dados e não chama modelos.
 */
export function construirGrafoConhecimento(entradas: readonly EntradaGrafo[]): GrafoConhecimento {
  const nos = new Map<string, NoGrafo>();
  const arestas = new Map<string, ArestaGrafo>();
  const idsDocumento = new Set<string>();

  for (const entrada of entradas) {
    if (!entrada || typeof entrada.id !== 'string' || !entrada.id.trim()
      || typeof entrada.titulo !== 'string' || !entrada.titulo.trim()
      || idsDocumento.has(entrada.id)) continue;

    idsDocumento.add(entrada.id);
    const documentoId = 'doc:' + entrada.id;
    nos.set(documentoId, Object.freeze({
      id: documentoId,
      tipo: 'documento',
      rotulo: entrada.titulo,
      documentoId: entrada.id,
      data: entrada.data,
    }));

    const termosUnicos = new Map<string, string>();
    for (const termo of entrada.termos ?? []) {
      if (typeof termo !== 'string') continue;
      const normalizado = termoIndexavel(termo);
      if (normalizado && !termosUnicos.has(normalizado)) termosUnicos.set(normalizado, termo.trim());
    }

    for (const [normalizado, rotulo] of termosUnicos) {
      const termoId = 'term:' + encodeURIComponent(normalizado);
      if (!nos.has(termoId)) {
        nos.set(termoId, Object.freeze({ id: termoId, tipo: 'termo', rotulo }));
      }
      const edgeId = documentoId + '|' + termoId + '|INDEXED_BY_TERM';
      arestas.set(edgeId, Object.freeze({
        de: documentoId,
        para: termoId,
        tipo: 'INDEXED_BY_TERM',
        evidencia: 'termos_cadastrados',
      }));
    }

    const urlOficial = urlHttps(entrada.fonteOficial?.url);
    const urlReferencia = urlOficial ?? urlHttps(entrada.fonteUrl);
    if (urlReferencia) {
      const fonteId = 'source:' + encodeURIComponent(urlReferencia);
      const nomeFonte = entrada.fonteOficial?.nome || entrada.fonteNome || new URL(urlReferencia).hostname;
      const fonteExistente = nos.get(fonteId);
      const fonteOficial = Boolean(urlOficial) || Boolean(fonteExistente?.oficial);
      const rotuloFonte = fonteExistente?.oficial && !urlOficial
        ? fonteExistente.rotulo
        : nomeFonte;
      nos.set(fonteId, Object.freeze({
        id: fonteId,
        tipo: 'fonte',
        rotulo: rotuloFonte,
        url: urlReferencia,
        oficial: fonteOficial,
      }));
      const edgeId = documentoId + '|' + fonteId + '|CITES_SOURCE';
      arestas.set(edgeId, Object.freeze({
        de: documentoId,
        para: fonteId,
        tipo: 'CITES_SOURCE',
        evidencia: urlOficial ? 'fonte_oficial' : 'referencia_publica',
      }));
    }
  }

  const nosFinais = Object.freeze([...nos.values()]);
  const arestasFinais = Object.freeze([...arestas.values()]);
  return Object.freeze({
    versao: 'WLF-GRAPH/1',
    nos: nosFinais,
    arestas: arestasFinais,
    resumo: Object.freeze({
      documentos: nosFinais.filter((no) => no.tipo === 'documento').length,
      termos: nosFinais.filter((no) => no.tipo === 'termo').length,
      fontes: nosFinais.filter((no) => no.tipo === 'fonte').length,
      arestas: arestasFinais.length,
    }),
  });
}

/**
 * Percorre um salto documental: documento-semente -> termo/fonte -> documento.
 * Só devolve candidatos com um termo fiscal específico, dois metadados
 * compartilhados ou uma URL de fonte exatamente igual.
 */
export function buscarRelacionadosNoGrafo(
  grafo: GrafoConhecimento,
  sementes: readonly string[],
  opcoes: { limite?: number; excluirIds?: readonly string[] } = {},
): ResultadoRelacionadoGrafo[] {
  if (!grafo || !Array.isArray(grafo.nos) || !Array.isArray(grafo.arestas)) return [];

  const limite = Math.max(0, Math.min(5, Number.isSafeInteger(opcoes.limite) ? Number(opcoes.limite) : 2));
  if (limite === 0) return [];

  const nosPorId = new Map(grafo.nos.map((no) => [no.id, no]));
  const documentosPorTermo = new Map<string, Set<string>>();
  const documentosPorFonte = new Map<string, Set<string>>();
  const termosPorDocumento = new Map<string, Set<string>>();
  const fontesPorDocumento = new Map<string, Set<string>>();

  for (const aresta of grafo.arestas) {
    if (aresta.tipo === 'INDEXED_BY_TERM') {
      if (!documentosPorTermo.has(aresta.para)) documentosPorTermo.set(aresta.para, new Set());
      documentosPorTermo.get(aresta.para)?.add(aresta.de);
      if (!termosPorDocumento.has(aresta.de)) termosPorDocumento.set(aresta.de, new Set());
      termosPorDocumento.get(aresta.de)?.add(aresta.para);
    } else if (aresta.tipo === 'CITES_SOURCE') {
      if (!documentosPorFonte.has(aresta.para)) documentosPorFonte.set(aresta.para, new Set());
      documentosPorFonte.get(aresta.para)?.add(aresta.de);
      if (!fontesPorDocumento.has(aresta.de)) fontesPorDocumento.set(aresta.de, new Set());
      fontesPorDocumento.get(aresta.de)?.add(aresta.para);
    }
  }

  const idsSemente = [...new Set(sementes.filter((id) => typeof id === 'string' && id.trim()))];
  const excluidos = new Set([...idsSemente, ...(opcoes.excluirIds ?? [])]);
  const candidatos = new Map<string, { termos: Set<string>; fontes: Set<string>; sementes: Set<string> }>();

  const acumular = (documentoId: string, sementeId: string, chave: 'termos' | 'fontes', valor: string) => {
    const noDocumento = 'doc:' + documentoId;
    if (excluidos.has(documentoId) || !nosPorId.has(noDocumento)) return;
    if (!candidatos.has(documentoId)) {
      candidatos.set(documentoId, { termos: new Set(), fontes: new Set(), sementes: new Set() });
    }
    const candidato = candidatos.get(documentoId)!;
    candidato[chave].add(valor);
    candidato.sementes.add(sementeId);
  };

  for (const sementeId of idsSemente) {
    const docNodeId = 'doc:' + sementeId;
    for (const termoId of termosPorDocumento.get(docNodeId) ?? []) {
      for (const documentoNoId of documentosPorTermo.get(termoId) ?? []) {
        const documentoId = nosPorId.get(documentoNoId)?.documentoId;
        if (documentoId) acumular(documentoId, sementeId, 'termos', termoId);
      }
    }
    for (const fonteId of fontesPorDocumento.get(docNodeId) ?? []) {
      for (const documentoNoId of documentosPorFonte.get(fonteId) ?? []) {
        const documentoId = nosPorId.get(documentoNoId)?.documentoId;
        if (documentoId) acumular(documentoId, sementeId, 'fontes', fonteId);
      }
    }
  }

  const resultados: ResultadoRelacionadoGrafo[] = [];
  for (const [documentoId, relacao] of candidatos) {
    const termos = [...relacao.termos]
      .map((id) => nosPorId.get(id))
      .filter((no): no is NoGrafo => Boolean(no && no.tipo === 'termo'));
    const termosEspecificos = termos.filter((no) => TERMOS_FISCAIS_ESPECIFICOS.has(normalizarTermo(no.rotulo)));
    if (termosEspecificos.length === 0 && termos.length < 2 && relacao.fontes.size === 0) continue;

    const fontes = [...relacao.fontes]
      .map((id) => nosPorId.get(id))
      .filter((no): no is NoGrafo => Boolean(no && no.tipo === 'fonte'));
    const relacoes = [
      ...termosEspecificos.map((no) => 'Termo fiscal indexado em comum: ' + no.rotulo),
      ...termos.filter((no) => !termosEspecificos.includes(no)).map((no) => 'Metadado indexado em comum: ' + no.rotulo),
      ...fontes.map((no) => (no.oficial ? 'Fonte oficial citada em comum: ' : 'Referência pública citada em comum: ') + no.rotulo),
    ].slice(0, 4);

    resultados.push({
      documentoId,
      pontuacao: (termosEspecificos.length * 10) + (termos.length * 2) + (fontes.length * 8) + relacao.sementes.size,
      relacoes: Object.freeze(relacoes),
    });
  }

  resultados.sort((a, b) => {
    if (b.pontuacao !== a.pontuacao) return b.pontuacao - a.pontuacao;
    const dataA = nosPorId.get('doc:' + a.documentoId)?.data ?? '';
    const dataB = nosPorId.get('doc:' + b.documentoId)?.data ?? '';
    if (dataB !== dataA) return dataB.localeCompare(dataA);
    return a.documentoId.localeCompare(b.documentoId);
  });

  return resultados.slice(0, limite);
}
