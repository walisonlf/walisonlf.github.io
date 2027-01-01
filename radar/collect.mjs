#!/usr/bin/env node
/**
 * WLF Radar Tributário — coleta automática.
 *
 * Uso:
 *   node radar/collect.mjs            # coleta e grava notícias/estado/status
 *   node radar/collect.mjs --dry-run  # apenas simula, sem gravar arquivos
 *   node radar/collect.mjs --fonte=nfse-noticias
 *
 * O script nunca apaga notícias já publicadas. Falhas em uma fonte são
 * registradas no status e não interrompem as demais.
 */
import { fontes, radar } from './sources.config.mjs';
import { baixar } from './lib/fetch.mjs';
import { parseFonte } from './lib/parse.mjs';
import { urlsFonte } from './lib/fonte-urls.mjs';
import { classificarItem, itemForaDoRadar, ehNoticiaFiscalTributaria } from './lib/classify.mjs';
import { encontrarAtoPosterior } from './lib/trava-publicacao.mjs';
import { derivarNaturezaConteudo, derivarStatusVerificacao, resumirStatusExecucao } from './lib/status.mjs';
import { limparRodapeWordPress } from './lib/limpeza-fonte.mjs';
import { enriquecerItem } from './lib/enrich.mjs';
import { coletarProposicoesFiscaisCamara } from './lib/camara-proposicoes.mjs';
import {
  arquivoNoticiaExiste,
  idNoticia,
  indexarEstado,
  lerEstado,
  lerStatus,
  salvarEstado,
  salvarNoticia,
  salvarStatus,
} from './lib/store.mjs';
import {
  canonizarUrl,
  chaveTitulo,
  esperar,
  limparTexto,
  mesmoItem,
  truncar,
  urlSegura,
} from './lib/util.mjs';

const argumentos = process.argv.slice(2);
const dryRun = argumentos.includes('--dry-run');
const filtroFonte = argumentos.find((arg) => arg.startsWith('--fonte='))?.split('=')[1] ?? null;
const limiteGlobalArg = Number.parseInt(
  argumentos.find((arg) => arg.startsWith('--limite='))?.split('=')[1] ?? '',
  10,
);
const maxNovos = Number.isFinite(limiteGlobalArg) && limiteGlobalArg > 0
  ? limiteGlobalArg
  : radar.maxNovosPorExecucao;

const agora = new Date().toISOString();
const estado = await lerEstado();
const indice = indexarEstado(estado, arquivoNoticiaExiste);
const statusAnterior = await lerStatus();

const fontesAtivas = fontes.filter((fonte) => fonte.ativo && (!filtroFonte || fonte.id === filtroFonte));
const resultados = [];
const novasNoticias = [];

console.log(`WLF Radar Tributário — coleta em ${agora}${dryRun ? ' (simulação)' : ''}`);
console.log(`Fontes ativas selecionadas: ${fontesAtivas.length}`);

for (const fonte of fontesAtivas) {
  const inicio = Date.now();
  const resultado = {
    id: fonte.id,
    nome: fonte.nome,
    tipo: fonte.tipo,
    ok: false,
    itensLidos: 0,
    itensNovos: 0,
    duracaoMs: 0,
    erro: null,
    observacao: null,
  };

  try {
    let itens = null;
    let ultimoErroColeta = null;
    for (const urlColeta of urlsFonte(fonte)) {
      try {
        const resposta = await baixar(urlColeta, {
          respeitarRobots:
            fonte.respeitarRobots ?? (fonte.tipo === 'html' || fonte.tipo === 'json'),
          accept:
            fonte.tipo === 'html'
              ? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
              : fonte.tipo === 'json'
                ? 'application/json,*/*;q=0.5'
                : 'application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.5',
        });
        itens = parseFonte(resposta.texto, fonte);
        break;
      } catch (erro) {
        ultimoErroColeta = erro;
        // Fallback de ano só para listagem vazia; falha real não é mascarada.
        if (!String(erro?.message ?? '').startsWith('Nenhum item encontrado')) break;
      }
    }
    if (!itens) throw ultimoErroColeta;

    itens = itens.filter((item) => {
      // A classificação específica considera título e resumo; categorias territoriais
      // genéricas não bastam para liberar notícias administrativas no Radar.
      const categoria = classificarItem(item, fonte).categoria;
      return (
        item.titulo &&
        item.titulo.length >= 12 &&
        urlSegura(item.url) &&
        !itemForaDoRadar(item, Date.now(), fonte.maxIdadeDias) &&
        !encontrarAtoPosterior(item, indice.registros) &&
        ehNoticiaFiscalTributaria({
          ...item,
          categoria,
          categoriaPadrao: fonte.categoriaPadrao,
          resumo: item.resumoOriginal,
        }) &&
        (!fonte.excluirConteudo ||
          !new RegExp(fonte.excluirConteudo, 'i').test(
            `${item.titulo} ${item.resumoOriginal ?? ''}`,
          ))
      );
    });

    for (const item of itens) {
      item.urlCanonica = item.urlCanonica || canonizarUrl(item.url);
      item.chaveTitulo = item.chaveTitulo || chaveTitulo(item.titulo);
    }

    itens.sort((a, b) => {
      const dataA = a.publicadoEm ? Date.parse(a.publicadoEm) : 0;
      const dataB = b.publicadoEm ? Date.parse(b.publicadoEm) : 0;
      return dataB - dataA;
    });

    const limiteFonte = Math.min(fonte.maxItens ?? 20, 50);
    const selecionados = itens.slice(0, limiteFonte);
    resultado.itensLidos = selecionados.length;

    for (const item of selecionados) {
      if (novasNoticias.length >= maxNovos) break;

      if (indice.urls.has(item.urlCanonica) || indice.titulos.has(item.chaveTitulo)) continue;
      const duplicado = indice.registros.some((registro) => mesmoItem(registro, item));
      if (duplicado) continue;

      const enriquecido = await enriquecerItem(item, fonte);
      if ((enriquecido.resumoOriginal ?? '').length > (item.resumoOriginal ?? '').length) {
        await esperar(radar.intervaloEntreRequisicoesMs);
      }

      const naturezaFonte = fonte.naturezaFonte ?? 'oficial';
      const base = {
        titulo: item.titulo,
        url: item.url,
        publicadoEm:
          item.publicadoEm && Date.parse(item.publicadoEm) <= Date.now()
            ? item.publicadoEm
            : null,
        resumoOriginal: truncar(
          limparTexto(enriquecido.resumoOriginal ?? ''),
          fonte.limiteResumoOriginal ?? 1200,
        ),
        categoriaOficial: item.categoriaOficial ?? '',
        naturezaFonte,
      };

      const classificacao = classificarItem(base, fonte);
      let conteudo = { ...classificacao };

      const verificacao = null;

      const noticia = {
        id: null,
        titulo: truncar(base.titulo, 220),
        fonte: fonte.nome,
        fonteId: fonte.id,
        orgao: fonte.orgao,
        url: base.url,
        publicadoEm: base.publicadoEm,
        coletadoEm: agora,
        categoria: conteudo.categoria,
        relevancia: conteudo.relevancia,
        motivoRelevancia: conteudo.motivoRelevancia,
        resumoOficial: truncar(limparRodapeWordPress(base.resumoOriginal), 1500),
        resumo: conteudo.resumo,
        analiseWlf: conteudo.analiseWlf,
        origemResumo: conteudo.origemResumo,
        naturezaFonte,
        oQueInforma: conteudo.oQueInforma || undefined,
        interpretacaoAnalise: conteudo.interpretacaoAnalise || undefined,
        impactoEmpresarial: conteudo.impactoEmpresarial || undefined,
        confirmacaoOficial: conteudo.confirmacaoOficial || undefined,
        oQueMudou: conteudo.oQueMudou || undefined,
        quemAfetado: Array.isArray(conteudo.quemAfetado) ? conteudo.quemAfetado : [],
        prazo: conteudo.prazo ?? null,
        acaoSugerida: conteudo.acaoSugerida || undefined,
        trechoApoio: verificacao?.trechoApoio ?? conteudo.trechoApoio ?? undefined,
        confianca: verificacao?.confianca ?? undefined,
        verificado: Boolean(verificacao?.verificado),
        naturezaConteudo: null,
        statusVerificacao: null,
        revisado: false,
      };
      // Status aditivo: preserva iaVerificacao/verificado e nunca promove
      // análise complementar (ConJur) a confirmação em fonte oficial.
      noticia.naturezaConteudo = derivarNaturezaConteudo(noticia);
      noticia.statusVerificacao = derivarStatusVerificacao(noticia);
      noticia.id = idNoticia(noticia);

      if (!dryRun) {
        const gravado = await salvarNoticia(noticia);
        if (!gravado.criado) continue;
        estado.itens[noticia.id] = {
          url: noticia.url,
          urlCanonica: item.urlCanonica,
          chaveTitulo: item.chaveTitulo,
          titulo: noticia.titulo,
          fonteId: fonte.id,
          publicadoEm: noticia.publicadoEm,
          primeiraColeta: agora,
          arquivo: gravado.arquivo,
        };
      }

      indice.urls.add(item.urlCanonica);
      indice.titulos.add(item.chaveTitulo);
      indice.registros.push({
        id: noticia.id,
        url: noticia.url,
        urlCanonica: item.urlCanonica,
        chaveTitulo: item.chaveTitulo,
        titulo: noticia.titulo,
      });

      novasNoticias.push(noticia);
      resultado.itensNovos += 1;

      if (dryRun) {
        console.log(
          `  [simulação] ${fonte.id}: ${noticia.titulo} (${noticia.categoria} / ${noticia.relevancia} / ${noticia.statusVerificacao})`,
        );
      }
    }

    resultado.ok = true;
    resultado.observacao = fonte.observacao ?? null;
    console.log(`✔ ${fonte.id}: ${resultado.itensLidos} lidos, ${resultado.itensNovos} novos`);
  } catch (erro) {
    resultado.erro = limparTexto(erro?.message ?? 'Erro desconhecido');
    console.error(`✖ ${fonte.id}: ${resultado.erro}`);
  } finally {
    resultado.duracaoMs = Date.now() - inicio;
    resultados.push(resultado);
  }

  if (fonte !== fontesAtivas[fontesAtivas.length - 1]) {
    await esperar(radar.intervaloEntreRequisicoesMs);
  }
}

// Proposições fiscais da Câmara (Dados Abertos): coleta server-side neste
// mesmo coletor/workflow, porque a API não envia CORS para o navegador.
// Falha ou resposta vazia preserva o bloco anterior do status (fallback);
// proposta em tramitação nunca vira norma nem notícia do Radar.
let proposicoesFiscaisCamara = statusAnterior.proposicoesFiscaisCamara ?? {
  atualizadoEm: null,
  fonte: 'Câmara dos Deputados — Dados Abertos',
  natureza: 'proposta-em-tramitacao',
  itens: [],
};
if (!filtroFonte || filtroFonte === 'camara-dados-abertos') {
  try {
    const coletadas = await coletarProposicoesFiscaisCamara({ baixarFn: baixar, agora });
    if (coletadas) {
      proposicoesFiscaisCamara = coletadas;
      console.log(`✔ camara-dados-abertos: ${coletadas.itens.length} proposição(ões) fiscal(is) em tramitação`);
    } else {
      console.log('⚠ camara-dados-abertos: sem resposta válida; bloco anterior preservado.');
    }
  } catch (erro) {
    console.log(`⚠ camara-dados-abertos: ${limparTexto(erro?.message ?? 'falha')} — bloco anterior preservado.`);
  }
}

const algumSucesso = resultados.some((resultado) => resultado.ok);
const todosFalharam = resultados.length > 0 && !algumSucesso;
const falhas = resultados.filter((resultado) => !resultado.ok);
const saudeExecucao = resumirStatusExecucao(fontesAtivas, resultados);

// Numa execução parcial (`--fonte=...`), mantém no status o último resultado
// conhecido das demais fontes para o site não exibir apenas uma fonte.
const ordemFontes = new Map(fontes.map((fonte, indice) => [fonte.id, indice]));
const resultadosStatus = filtroFonte
  ? [
      ...resultados,
      ...(statusAnterior.fontes ?? []).filter(
        (anterior) => !resultados.some((resultado) => resultado.id === anterior.id),
      ),
    ].sort((a, b) => (ordemFontes.get(a.id) ?? 99) - (ordemFontes.get(b.id) ?? 99))
  : resultados;

let aviso = null;
if (todosFalharam) {
  aviso = 'Nenhuma fonte pôde ser coletada nesta execução. O conteúdo anterior foi preservado.';
} else if (falhas.length > 0) {
  aviso = `${falhas.length} de ${resultados.length} fonte(s) falharam nesta execução: ${falhas
    .map((f) => f.id)
    .join(', ')}. O conteúdo anterior foi preservado.`;
}

const status = {
  versao: 1,
  ultimaTentativa: agora,
  // Só registra coleta integral quando todas as fontes ativas responderam.
  ultimaExecucaoOk: saudeExecucao.statusExecucao === 'completa'
    ? agora
    : statusAnterior.ultimaExecucaoOk ?? null,
  ultimaExecucaoParcial: saudeExecucao.statusExecucao === 'parcial'
    ? agora
    : statusAnterior.ultimaExecucaoParcial ?? null,
  statusExecucao: saudeExecucao.statusExecucao,
  fontesAtivas: saudeExecucao.fontesAtivas,
  fontesOk: saudeExecucao.fontesOk,
  fontesFalhas: saudeExecucao.fontesFalhas,
  itensDeduplicados: Object.keys(estado.itens).length,
  totalNovos: novasNoticias.length,
  motor: 'classificacao_deterministica',
  geracaoExterna: false,
  ia: {
    habilitada: false,
    verificacaoAtiva: false,
    motivo: 'Assistente e Radar operam sem inferencia generativa externa.',
  },
  fontes: resultadosStatus,
  proposicoesFiscaisCamara,
  aviso,
};

if (!dryRun) {
  if (saudeExecucao.statusExecucao === 'completa') estado.atualizadoEm = agora;
  await salvarEstado(estado);
  await salvarNoticiasStatus(status);
  console.log('Estado, status e notícias gravados.');
} else {
  console.log(`Simulação concluída: ${novasNoticias.length} notícia(s) seriam adicionadas.`);
}

async function salvarNoticiasStatus(valor) {
  await salvarStatus(valor);
}

// Resumo final para os logs do GitHub Actions.
console.log('--- Resumo ---');
for (const resultado of resultados) {
  console.log(
    `${resultado.ok ? 'OK  ' : 'ERRO'} ${resultado.id} — lidos: ${resultado.itensLidos}, novos: ${resultado.itensNovos}, ${resultado.duracaoMs}ms${resultado.erro ? ` — ${resultado.erro}` : ''}`,
  );
}
console.log(`Novos nesta execução: ${novasNoticias.length}. Itens únicos no estado de deduplicação: ${status.itensDeduplicados}.`);
console.log('Motor do Radar: classificação determinística; nenhuma inferência externa executada.');

if (todosFalharam) {
  process.exitCode = 1;
}
