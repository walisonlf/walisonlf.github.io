import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

/**
 * Leitura simples dos arquivos Markdown de notícias do Radar.
 * O frontmatter gerado por radar/lib/store.mjs usa valores JSON em uma linha.
 */
export function parseNoticiaMarkdown(texto, arquivo = '') {
  const bruto = String(texto ?? '');
  const match = bruto.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n([\s\S]*))?$/);
  const bloco = match ? match[1] : '';
  const corpo = match ? (match[2] ?? '') : bruto;
  const campos = {};

  for (const linha of bloco.split(/\r?\n/)) {
    const linhaCampo = linha.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!linhaCampo) continue;
    const chave = linhaCampo[1];
    let valor = linhaCampo[2].trim();
    if (valor.startsWith('"') && valor.endsWith('"')) {
      try {
        valor = JSON.parse(valor);
      } catch {
        valor = valor.slice(1, -1);
      }
    } else if (valor.startsWith('[') && valor.endsWith(']')) {
      try {
        valor = JSON.parse(valor);
      } catch {
        // mantém o texto original se não for JSON válido
      }
    } else if (valor === 'true') {
      valor = true;
    } else if (valor === 'false') {
      valor = false;
    } else if (valor === 'null') {
      valor = null;
    }
    campos[chave] = valor;
  }

  const id = typeof campos.id === 'string' && campos.id.trim()
    ? campos.id.trim()
    : basename(arquivo || '', '.md');

  return {
    id,
    arquivo: arquivo || '',
    titulo: String(campos.titulo ?? ''),
    fonte: String(campos.fonte ?? ''),
    fonteId: String(campos.fonteId ?? ''),
    orgao: String(campos.orgao ?? ''),
    url: String(campos.url ?? ''),
    publicadoEm: campos.publicadoEm ? String(campos.publicadoEm) : null,
    coletadoEm: campos.coletadoEm ? String(campos.coletadoEm) : '',
    categoria: String(campos.categoria ?? ''),
    relevancia: String(campos.relevancia ?? 'Informativo'),
    resumoOficial: String(campos.resumoOficial ?? ''),
    resumo: String(campos.resumo ?? ''),
    analiseWlf: String(campos.analiseWlf ?? ''),
    origemResumo: String(campos.origemResumo ?? 'automatico'),
    oQueMudou: String(campos.oQueMudou ?? ''),
    quemAfetado: Array.isArray(campos.quemAfetado) ? campos.quemAfetado.map(String) : [],
    prazo: campos.prazo ? String(campos.prazo) : null,
    acaoSugerida: String(campos.acaoSugerida ?? ''),
    trechoApoio: campos.trechoApoio ? String(campos.trechoApoio) : null,
    confianca: campos.confianca ? String(campos.confianca) : null,
    iaModelo: campos.iaModelo ? String(campos.iaModelo) : null,
    iaVerificacao: campos.iaVerificacao ? String(campos.iaVerificacao) : null,
    verificado: campos.verificado === true,
    revisado: campos.revisado === true,
    corpo: corpo.trim(),
  };
}

export async function carregarNoticias(dirNoticias) {
  const arquivos = (await readdir(dirNoticias))
    .filter((nome) => nome.endsWith('.md'))
    .sort();
  const noticias = [];
  for (const nome of arquivos) {
    const texto = await readFile(join(dirNoticias, nome), 'utf8');
    noticias.push(parseNoticiaMarkdown(texto, nome));
  }
  return noticias;
}
