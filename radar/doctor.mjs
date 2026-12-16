#!/usr/bin/env node
/**
 * WLF Radar Tributário — diagnóstico de fontes.
 * Verifica acesso, robots.txt (para HTML), formato e quantidade de itens
 * sem gravar notícias, estado ou status.
 *
 * Uso: node radar/doctor.mjs
 */
import { fontes, radar, fontesMonitoradas } from './sources.config.mjs';
import { baixar, permitidoPorRobots } from './lib/fetch.mjs';
import { parseFonte } from './lib/parse.mjs';
import { iaConfigurada, modelosIA } from './lib/ai.mjs';

console.log('WLF Radar Tributário — diagnóstico de fontes\n');

let falhas = 0;

for (const fonte of fontes) {
  if (!fonte.ativo) {
    console.log(`○ ${fonte.id}: inativa — ${fonte.observacao ?? 'sem coleta automática'}`);
    continue;
  }

  const inicio = Date.now();
  try {
    const respeitarRobots =
      fonte.respeitarRobots ?? (fonte.tipo === 'html' || fonte.tipo === 'json');
    if (respeitarRobots) {
      const robots = await permitidoPorRobots(fonte.url);
      console.log(`${robots.permitido ? '✔' : '✖'} ${fonte.id}: robots.txt — ${robots.motivo || 'sem restrição'}`);
      if (!robots.permitido) {
        falhas += 1;
        continue;
      }
    }
    const resposta = await baixar(fonte.url, {
      respeitarRobots,
      accept:
        fonte.tipo === 'html'
          ? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
          : 'application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.5',
    });
    const itens = parseFonte(resposta.texto, fonte);
    const comData = itens.filter((item) => item.publicadoEm).length;
    const exemplo = itens[0];
    console.log(
      `✔ ${fonte.id}: ${itens.length} itens (${comData} com data)${fonte.naturezaFonte && fonte.naturezaFonte !== 'oficial' ? ` [${fonte.naturezaFonte}]` : ''}, ${resposta.texto.length} bytes, ${Date.now() - inicio}ms`,
    );
    if (exemplo) {
      console.log(`   exemplo: ${exemplo.titulo.slice(0, 90)} | ${exemplo.publicadoEm ?? 'sem data'} | ${exemplo.url}`);
    }
  } catch (erro) {
    falhas += 1;
    console.error(`✖ ${fonte.id}: ${erro.message}`);
  }
  console.log('');
}

console.log(`Timeout: ${radar.timeoutMs}ms · tentativas: ${radar.tentativas} · intervalo: ${radar.intervaloEntreRequisicoesMs}ms`);
console.log(
  'IA opcional:',
  iaConfigurada()
    ? `configurada — sequência de modelos: ${modelosIA().join(' → ')}`
    : 'não configurada (classificador por regras)',
);
console.log(`Fontes monitoradas editorialmente (sem coleta automática): ${fontesMonitoradas.filter((f) => !f.coletaAutomatica).length}`);

if (falhas > 0) {
  console.log(`\n${falhas} fonte(s) ativa(s) com falha.`);
  process.exitCode = 1;
}
