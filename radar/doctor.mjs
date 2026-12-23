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

const modoEstrito = process.argv.includes('--strict');
console.log(`WLF Radar Tributário — diagnóstico de fontes${modoEstrito ? ' (modo estrito)' : ''}\n`);

let avisos = 0;
let fontesOficiaisDisponiveis = 0;
let falhasFontesOficiais = 0;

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
        avisos += 1;
        if ((fonte.naturezaFonte ?? 'oficial') === 'oficial') falhasFontesOficiais += 1;
        console.log(`⚠ ${fonte.id}: fonte bloqueada por política de acesso; nenhuma coleta será feita.`);
        console.log('');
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
    if (!fonte.naturezaFonte || fonte.naturezaFonte === 'oficial') {
      fontesOficiaisDisponiveis += 1;
    }
    if (exemplo) {
      console.log(`   exemplo: ${exemplo.titulo.slice(0, 90)} | ${exemplo.publicadoEm ?? 'sem data'} | ${exemplo.url}`);
    }
  } catch (erro) {
    avisos += 1;
    if ((fonte.naturezaFonte ?? 'oficial') === 'oficial') falhasFontesOficiais += 1;
    console.warn(`⚠ ${fonte.id}: indisponível nesta verificação: ${erro.message}`);
  }
  console.log('');
}

console.log(`Timeout: ${radar.timeoutMs}ms · tentativas: ${radar.tentativas} · intervalo: ${radar.intervaloEntreRequisicoesMs}ms`);
console.log('Motor de classificação: regras determinísticas (sem inferência generativa).');
console.log(`Fontes monitoradas editorialmente (sem coleta automática): ${fontesMonitoradas.filter((f) => !f.coletaAutomatica).length}`);

if (fontesOficiaisDisponiveis === 0) {
  console.error('\nNenhuma fonte oficial automática respondeu. O diagnóstico falhou.');
  process.exitCode = 1;
} else if (falhasFontesOficiais > 0) {
  const mensagem = `Diagnóstico parcial: ${falhasFontesOficiais} fonte(s) oficial(is) falharam. robots.txt continua sendo respeitado.`;
  if (modoEstrito) {
    console.error(`\n${mensagem} O monitoramento será marcado como falha.`);
    process.exitCode = 1;
  } else {
    console.warn(`\n${mensagem} Use --strict no monitoramento agendado para transformar esse aviso em falha de saúde.`);
  }
} else if (avisos > 0) {
  console.log(`\nFontes oficiais disponíveis; ${avisos} fonte(s) complementar(es) com aviso. O Radar respeita robots.txt e não interrompe a coleta oficial.`);
} else {
  console.log(`\nTodas as fontes ativas responderam; ${fontesOficiaisDisponiveis} fonte(s) oficial(is) disponíveis.`);
}
