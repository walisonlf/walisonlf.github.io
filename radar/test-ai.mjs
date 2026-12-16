#!/usr/bin/env node
/**
 * WLF Radar Tributário — diagnóstico seguro da integração de IA.
 *
 * Uso:
 *   npm run radar:test-ai
 *   npm run radar:test-ai -- --fluxo
 *   npm run radar:test-ai -- --modelo=provedor/modelo --max-tokens=1024
 *
 * Lê AI_API_KEY do ambiente (GitHub Actions: secret) e nunca a imprime.
 * Com --fluxo, exercita também melhorarComIA e verificarComIA com uma
 * amostra sintética claramente identificada — nada é gravado no acervo.
 */
import {
  chaveApiValida,
  urlBaseIA,
  modelosIA,
  iaTimeoutMs,
  iaConfigurada,
  iaVerificacaoAtiva,
  melhorarComIA,
  verificarComIA,
  redefinirEstadoIA,
} from './lib/ai.mjs';
import {
  consultarCatalogo,
  probarModelo,
  truncarSeguro,
} from './lib/ai-diagnostico.mjs';

const argumentos = process.argv.slice(2);
const opcoes = {
  fluxo: argumentos.includes('--fluxo'),
  detalhado: argumentos.includes('--detalhado'),
  listarModelos: argumentos.includes('--listar-modelos'),
  semCatalogo: argumentos.includes('--sem-catalogo'),
  modelo: argumentos.find((arg) => arg.startsWith('--modelo='))?.split('=')[1] ?? null,
  maxTokens: Number.parseInt(
    argumentos.find((arg) => arg.startsWith('--max-tokens='))?.split('=')[1] ?? '',
    10,
  ),
  timeoutMs: Number.parseInt(
    argumentos.find((arg) => arg.startsWith('--timeout-ms='))?.split('=')[1] ?? '',
    10,
  ),
};

const modeloUnico = String(opcoes.modelo ?? '').trim();
const modelos = modeloUnico ? [modeloUnico] : modelosIA();
const timeoutProbe =
  Number.isFinite(opcoes.timeoutMs) && opcoes.timeoutMs > 1000
    ? Math.min(opcoes.timeoutMs, 120000)
    : Math.min(iaTimeoutMs(), 45000);
const maxTokens =
  Number.isFinite(opcoes.maxTokens) && opcoes.maxTokens > 0
    ? Math.min(opcoes.maxTokens, 4096)
    : 512;
const esforcoBruto = String(process.env.AI_REASONING_EFFORT ?? '').trim().toLowerCase();
const esforcoRaciocinio = ['none', 'low', 'medium', 'high', 'max'].includes(esforcoBruto)
  ? esforcoBruto
  : null;

console.log('WLF Radar Tributário — diagnóstico seguro de IA\n');

const chave = String(process.env.AI_API_KEY ?? '').trim();
if (!iaConfigurada() || !chaveApiValida(chave)) {
  console.log('AI_API_KEY ausente ou inválida — IA opcional desligada; uso apenas das regras locais.');
  process.exit(0);
}

const baseUrl = urlBaseIA();
if (!baseUrl) {
  console.error('AI_BASE_URL inválida: use https, sem credenciais, query ou fragmento.');
  process.exit(1);
}

console.log(`Base URL: ${baseUrl}`);
console.log(`Modelos configurados: ${modelos.length}`);
console.log(`Sequência: ${modelos.join(' → ')}`);
console.log(
  `Timeout por sondagem: ${timeoutProbe}ms · max_tokens: ${maxTokens} · reasoning_effort: ${esforcoRaciocinio ?? '(não enviado)'}\n`,
);

let catalogo = null;
if (!opcoes.semCatalogo) {
  catalogo = await consultarCatalogo({ baseUrl, chave, timeoutMs: Math.min(timeoutProbe, 30000) });
  if (catalogo.ok) {
    const presentes = modelos.filter((modelo) => catalogo.modelos.includes(modelo));
    const ausentes = modelos.filter((modelo) => !catalogo.modelos.includes(modelo));
    console.log(
      `Catálogo /models: HTTP ${catalogo.httpStatus} · ${catalogo.latenciaMs}ms · ${catalogo.modelos.length} modelos disponíveis`,
    );
    console.log(`  presentes no catálogo: ${presentes.length}/${modelos.length}`);
    if (ausentes.length > 0) {
      console.log(`  ausentes no catálogo: ${ausentes.join(', ')}`);
    }
  } else {
    console.log(
      `Catálogo /models indisponível (${catalogo.erro} · ${catalogo.latenciaMs}ms); seguindo com as sondagens.`,
    );
  }
  console.log('');
}

const resultados = [];
for (const modelo of modelos) {
  const resultado = await probarModelo({
    modelo,
    baseUrl,
    chave,
    timeoutMs: timeoutProbe,
    maxTokens,
    reasoningEffort: esforcoRaciocinio,
  });
  resultados.push(resultado);

  const partes = [];
  if (resultado.httpStatus !== null) partes.push(`HTTP ${resultado.httpStatus}`);
  partes.push(`${resultado.latenciaMs}ms`);
  if (resultado.ok) {
    partes.push(`JSON válido em ${resultado.jsonOrigem}`);
    if (resultado.finishReason) partes.push(`finish=${resultado.finishReason}`);
    partes.push(`tokens ${resultado.tokensEntrada}→${resultado.tokensSaida}`);
    if (resultado.raciocinioChars > 0) {
      partes.push(`raciocínio ${resultado.raciocinioChars} chars`);
    }
  } else {
    partes.push(resultado.erro ?? 'falha');
    if (resultado.finishReason) partes.push(`finish=${resultado.finishReason}`);
    if (resultado.tokensEntrada || resultado.tokensSaida) {
      partes.push(`tokens ${resultado.tokensEntrada}→${resultado.tokensSaida}`);
    }
  }
  console.log(`${resultado.ok ? '✔' : '✖'} ${modelo} — ${partes.join(' · ')}`);
  if (resultado.detalheErro) {
    console.log(`   erro do provedor: ${resultado.detalheErro}`);
  }
  if (opcoes.detalhado || !resultado.ok) {
    if (resultado.previaConteudo) {
      console.log(`   prévia content: ${resultado.previaConteudo}`);
    }
    if (resultado.previaRaciocinio) {
      console.log(`   prévia reasoning_content: ${resultado.previaRaciocinio}`);
    }
  }
}

const aprovadosProbe = resultados.filter((resultado) => resultado.ok).length;
console.log(`\nSondagens aprovadas: ${aprovadosProbe}/${resultados.length}`);

let fluxoOk = null;
if (opcoes.fluxo) {
  console.log('\n--- Fluxo real: melhorarComIA + verificarComIA (amostra sintética, não é notícia) ---');
  redefinirEstadoIA();
  const itemTeste = {
    titulo: 'Amostra sintética de teste — não é publicação oficial',
    url: 'https://exemplo.invalid/teste-integracao-ia',
    fonteNome: 'Teste interno WLF',
    orgao: 'Teste interno WLF',
    publicadoEm: '2026-12-16',
    resumoOriginal:
      'Amostra sintética criada apenas para testar a integração de IA do Radar. O texto fictício informa que a empresa deve revisar o cadastro de produtos com NCM, CEST e cClassTrib até 31 de dezembro de 2026 e guardar registro das alterações para conferência posterior. O documento esclarece que não altera alíquotas nem cria obrigação acessória nova; apenas recomenda conferência cadastral e registro das evidências.',
  };
  const base = { categoria: 'Orientação', relevancia: 'Informativo' };

  const gerado = await melhorarComIA(itemTeste, base);
  if (gerado) {
    console.log(
      `✔ melhorarComIA — modelo ${gerado.modelo} · ${gerado.latenciaMs}ms · tentativas ${gerado.tentativas} · fallbacks ${gerado.fallbacks} · tokens ${gerado.tokensEntrada}→${gerado.tokensSaida}`,
    );
    console.log(`   resumo (prévia): ${truncarSeguro(gerado.resumo, 200)}`);
    console.log(`   categoria/relevância: ${gerado.categoria ?? 'não reconhecida'} / ${gerado.relevancia ?? 'não reconhecida'}`);
    console.log(`   campos ficha: oQueMudou=${Boolean(gerado.oQueMudou)} · afetados=${gerado.quemAfetado.length} · prazo=${Boolean(gerado.prazo)} · trechoApoio=${Boolean(gerado.trechoApoio)}`);

    const verificacao = await verificarComIA(itemTeste, gerado);
    if (verificacao) {
      console.log(
        `✔ verificarComIA — modelo ${verificacao.modelo ?? 'n/a'} · ${verificacao.latenciaMs}ms · ${verificacao.iaVerificacao} · verificado=${verificacao.verificado} · confiança=${verificacao.confianca ?? 'n/a'} · tokens ${verificacao.tokensEntrada}→${verificacao.tokensSaida}`,
      );
      if (verificacao.problemas?.length) {
        console.log(`   problemas: ${verificacao.problemas.map((p) => truncarSeguro(p, 120)).join(' | ')}`);
      }
      console.log(`   trechoApoio localizado: ${Boolean(verificacao.trechoApoio)}`);
      fluxoOk = true;
    } else {
      console.log('✖ verificarComIA não retornou resultado (falha dos modelos, orçamento ou verificação desligada).');
      console.log(`   AI_VERIFICAR ativo: ${iaVerificacaoAtiva()}`);
      fluxoOk = false;
    }
  } else {
    console.log('✖ melhorarComIA não retornou resultado — modelos falharam ou orçamento esgotado.');
    fluxoOk = false;
  }
}

const houveFalhaProbe = aprovadosProbe < resultados.length;
const mostrarCatalogo =
  opcoes.listarModelos ||
  (catalogo?.ok && (houveFalhaProbe || catalogo.modelos.length > 0 && modelos.some((m) => !catalogo.modelos.includes(m))));
if (mostrarCatalogo) {
  console.log(`\n--- Catálogo /models (${catalogo.modelos.length}) ---`);
  console.log(catalogo.modelos.join('\n'));
}

const chaveExit = aprovadosProbe === 0 || fluxoOk === false;
console.log(
  `\nResumo: sondagens ${aprovadosProbe}/${resultados.length}` +
    (fluxoOk !== null ? ` · fluxo real ${fluxoOk ? 'ok' : 'falhou'}` : '') +
    ' · chave protegida e não exibida.',
);
process.exitCode = chaveExit ? 1 : 0;
