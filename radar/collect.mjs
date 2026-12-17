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
import { classificarItem, itemForaDoRadar, pareceFiscal } from './lib/classify.mjs';
import { derivarStatusVerificacao } from './lib/status.mjs';
import { enriquecerItem } from './lib/enrich.mjs';
import {
  iaConfigurada,
  iaMaxItens,
  iaMaxVerificacoes,
  iaOrcamentoEsgotado,
  iaVerificacaoAtiva,
  melhorarComIA,
  verificarComIA,
  chaveFidelidade,
  consultarCache,
  registrarCache,
} from './lib/ai.mjs';
import {
  idNoticia,
  indexarEstado,
  lerCacheIA,
  lerEstado,
  lerStatus,
  salvarCacheIA,
  salvarEstado,
  salvarNoticia,
  salvarStatus,
} from './lib/store.mjs';
import {
  canonizarUrl,
  chaveTitulo,
  esperar,
  limparTexto,
  limparRodapeWordPress,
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
const indice = indexarEstado(estado);
const statusAnterior = await lerStatus();
let cacheIA = await lerCacheIA();

const fontesAtivas = fontes.filter((fonte) => fonte.ativo && (!filtroFonte || fonte.id === filtroFonte));
const resultados = [];
const novasNoticias = [];
let iaUsadas = 0;
let iaVerificadas = 0;
let iaCacheHits = 0;
let iaTentativasVerificacao = 0;
let latenciaIaTotal = 0;
let latenciaIaChamadas = 0;
let cacheAlterado = false;
let iaTentativas = 0;
let iaFallbacks = 0;
let iaTokensEntrada = 0;
let iaTokensSaida = 0;
let iaCustoUsd = 0;
let iaCustoDisponivel = false;
const modelosUsados = new Set();

function acumularMetricasIA(resultado) {
  if (!resultado) return;
  if (resultado.modelo) modelosUsados.add(resultado.modelo);
  if (Number.isFinite(resultado.latenciaMs)) {
    latenciaIaTotal += resultado.latenciaMs;
    latenciaIaChamadas += 1;
  }
  if (Number.isFinite(resultado.tentativas)) iaTentativas += resultado.tentativas;
  if (Number.isFinite(resultado.fallbacks)) iaFallbacks += resultado.fallbacks;
  if (Number.isFinite(resultado.tokensEntrada)) iaTokensEntrada += resultado.tokensEntrada;
  if (Number.isFinite(resultado.tokensSaida)) iaTokensSaida += resultado.tokensSaida;
  if (typeof resultado.custoUsd === 'number') {
    iaCustoUsd += resultado.custoUsd;
    iaCustoDisponivel = true;
  }
}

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
    const resposta = await baixar(fonte.url, {
      respeitarRobots:
        fonte.respeitarRobots ?? (fonte.tipo === 'html' || fonte.tipo === 'json'),
      accept:
        fonte.tipo === 'html'
          ? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
          : fonte.tipo === 'json'
            ? 'application/json,*/*;q=0.5'
            : 'application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.5',
    });

    let itens = parseFonte(resposta.texto, fonte);

    itens = itens.filter(
      (item) =>
        item.titulo &&
        item.titulo.length >= 12 &&
        urlSegura(item.url) &&
        !itemForaDoRadar(item) &&
        (!fonte.exigirTermoFiscal || pareceFiscal(item)) &&
        (!fonte.excluirConteudo ||
          !new RegExp(fonte.excluirConteudo, 'i').test(
            `${item.titulo} ${item.resumoOriginal ?? ''}`,
          )),
    );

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

      // A IA roda somente aqui, depois dos filtros de deduplicação e escopo:
      // itens já existentes no estado não são reprocessados nem gastam chamadas.
      if (iaConfigurada() && iaUsadas < iaMaxItens()) {
        const melhorado = await melhorarComIA(
          { ...base, fonteNome: fonte.nome, orgao: fonte.orgao },
          classificacao,
        );
        if (melhorado) {
          conteudo = {
            ...classificacao,
            ...melhorado,
            categoria: melhorado.categoria || classificacao.categoria,
            relevancia: melhorado.relevancia || classificacao.relevancia,
            motivoRelevancia:
              melhorado.motivoRelevancia || classificacao.motivoRelevancia,
            oQueInforma: melhorado.oQueInforma || classificacao.oQueInforma,
            interpretacaoAnalise:
              melhorado.interpretacaoAnalise || classificacao.interpretacaoAnalise,
            impactoEmpresarial:
              melhorado.impactoEmpresarial || classificacao.impactoEmpresarial,
            confirmacaoOficial:
              melhorado.confirmacaoOficial || classificacao.confirmacaoOficial,
            quemAfetado:
              melhorado.quemAfetado?.length > 0
                ? melhorado.quemAfetado
                : (classificacao.quemAfetado ?? []),
          };
          iaUsadas += 1;
          acumularMetricasIA(melhorado);
        }
      }

      // Segundo passe: só confere resumo gerado por IA, respeitando o limite
      // de conferências e o cache por conteúdo (evita reprocessar o mesmo item).
      let verificacao = null;
      if (
        conteudo.origemResumo === 'ia' &&
        iaConfigurada() &&
        iaVerificacaoAtiva() &&
        iaTentativasVerificacao < iaMaxVerificacoes()
      ) {
        const chave = chaveFidelidade(base, conteudo);
        const emCache = consultarCache(cacheIA, chave);
        if (emCache) {
          verificacao = emCache;
          iaCacheHits += 1;
        } else {
          iaTentativasVerificacao += 1;
          verificacao = await verificarComIA(
            { ...base, fonteNome: fonte.nome, orgao: fonte.orgao },
            conteudo,
          );
          if (verificacao) {
            acumularMetricasIA(verificacao);
            cacheIA = registrarCache(cacheIA, chave, {
              iaVerificacao: verificacao.iaVerificacao,
              verificado: verificacao.verificado,
              confianca: verificacao.confianca,
              problemas: verificacao.problemas,
              trechoApoio: verificacao.trechoApoio,
              modelo: verificacao.modelo,
            });
            cacheAlterado = true;
            iaVerificadas += 1;
          }
        }
      }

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
        resumoOficial: truncar(
          fonte.id === 'conjur-tributario'
            ? limparRodapeWordPress(base.resumoOriginal)
            : base.resumoOriginal,
          1500,
        ),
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
        iaModelo: conteudo.origemResumo === 'ia' ? (conteudo.modelo ?? null) : undefined,
        iaVerificacao:
          conteudo.origemResumo === 'ia'
            ? (verificacao?.iaVerificacao ?? 'nao_verificada')
            : undefined,
        verificado: Boolean(verificacao?.verificado),
        statusVerificacao: null,
        revisado: false,
      };
      // Status aditivo: preserva iaVerificacao/verificado e nunca promove
      // análise complementar (ConJur) a confirmação em fonte oficial.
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

const algumSucesso = resultados.some((resultado) => resultado.ok);
const todosFalharam = resultados.length > 0 && !algumSucesso;
const falhas = resultados.filter((resultado) => !resultado.ok);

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
  ultimaExecucaoOk: algumSucesso ? agora : statusAnterior.ultimaExecucaoOk ?? null,
  itensDeduplicados: Object.keys(estado.itens).length,
  totalNovos: novasNoticias.length,
  iaUtilizada: iaUsadas > 0,
  ia: {
    habilitada: iaConfigurada(),
    verificacaoAtiva: iaVerificacaoAtiva(),
    itensAnalisados: iaUsadas,
    itensVerificados: iaVerificadas,
    verificacoesEmCache: iaCacheHits,
    modelos: [...modelosUsados],
    tentativas: iaTentativas,
    fallbacks: iaFallbacks,
    latenciaMediaMs: latenciaIaChamadas > 0
      ? Math.round(latenciaIaTotal / latenciaIaChamadas)
      : null,
    tokensEntrada: iaTokensEntrada,
    tokensSaida: iaTokensSaida,
    custoEstimadoUsd: iaCustoDisponivel ? Number(iaCustoUsd.toFixed(6)) : null,
    orcamentoEsgotado: iaOrcamentoEsgotado(),
  },
  fontes: resultadosStatus,
  aviso,
};

if (!dryRun) {
  if (algumSucesso) estado.atualizadoEm = agora;
  await salvarEstado(estado);
  await salvarNoticiasStatus(status);
  if (cacheAlterado) await salvarCacheIA(cacheIA);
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
console.log(
  `IA: ${iaUsadas} resumo(s), ${iaVerificadas} verificação(ões), ${iaCacheHits} em cache` +
    `${iaOrcamentoEsgotado() ? ' — orçamento de tempo esgotado' : ''}.`,
);

if (todosFalharam) {
  process.exitCode = 1;
}
