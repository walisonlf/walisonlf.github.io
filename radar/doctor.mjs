#!/usr/bin/env node
/**
 * WLF Radar Tributário — diagnóstico de fontes.
 * Verifica acesso, robots.txt (para HTML), formato e quantidade de itens
 * sem gravar notícias ou estado editorial.
 *
 * Uso: node radar/doctor.mjs [--strict] [--json=src/data/radar-health.json]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fontes, radar, fontesMonitoradas } from './sources.config.mjs';
import { baixar, permitidoPorRobots } from './lib/fetch.mjs';
import { parseFonte } from './lib/parse.mjs';
import { urlsFonte } from './lib/fonte-urls.mjs';

const modoEstrito = process.argv.includes('--strict');
const argumentoJson = process.argv.find((arg) => arg.startsWith('--json='));
const caminhoJson = argumentoJson ? argumentoJson.slice('--json='.length) : null;
console.log(`WLF Radar Tributário — diagnóstico de fontes${modoEstrito ? ' (modo estrito)' : ''}\n`);

let avisos = 0;
let fontesOficiaisDisponiveis = 0;
let falhasFontesOficiais = 0;
const resultados = [];

for (const fonte of fontes) {
  if (!fonte.ativo) {
    console.log(`○ ${fonte.id}: inativa — ${fonte.observacao ?? 'sem coleta automática'}`);
    continue;
  }

  const inicio = Date.now();
  const naturezaFonte = fonte.naturezaFonte ?? 'oficial';
  try {
    const respeitarRobots =
      fonte.respeitarRobots ?? (fonte.tipo === 'html' || fonte.tipo === 'json');
    if (respeitarRobots) {
      const robots = await permitidoPorRobots(fonte.url);
      console.log(`${robots.permitido ? '✔' : '✖'} ${fonte.id}: robots.txt — ${robots.motivo || 'sem restrição'}`);
      if (!robots.permitido) {
        avisos += 1;
        if (naturezaFonte === 'oficial') falhasFontesOficiais += 1;
        resultados.push({ id: fonte.id, naturezaFonte, ok: false, motivo: 'robots_bloqueado' });
        console.log(`⚠ ${fonte.id}: fonte bloqueada por política de acesso; nenhuma coleta será feita.`);
        console.log('');
        continue;
      }
    }
    let itens = null;
    let resposta = null;
    let ultimoErroColeta = null;
    for (const urlColeta of urlsFonte(fonte)) {
      try {
        resposta = await baixar(urlColeta, {
          respeitarRobots,
          accept:
            fonte.tipo === 'html'
              ? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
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
    const comData = itens.filter((item) => item.publicadoEm).length;
    console.log(
      `✔ ${fonte.id}: ${itens.length} itens (${comData} com data)${naturezaFonte !== 'oficial' ? ` [${naturezaFonte}]` : ''}, ${resposta.texto.length} bytes, ${Date.now() - inicio}ms`,
    );
    if (naturezaFonte === 'oficial') fontesOficiaisDisponiveis += 1;
    resultados.push({ id: fonte.id, naturezaFonte, ok: true, itens: itens.length, itensComData: comData });
  } catch (erro) {
    avisos += 1;
    if (naturezaFonte === 'oficial') falhasFontesOficiais += 1;
    resultados.push({ id: fonte.id, naturezaFonte, ok: false, motivo: 'indisponivel' });
    console.warn(`⚠ ${fonte.id}: indisponível nesta verificação; detalhes técnicos omitidos dos logs.`);
  }
  console.log('');
}

console.log(`Timeout: ${radar.timeoutMs}ms · tentativas: ${radar.tentativas} · intervalo: ${radar.intervaloEntreRequisicoesMs}ms`);
console.log('Motor de classificação: regras determinísticas (sem inferência generativa).');
console.log(`Fontes monitoradas editorialmente (sem coleta automática): ${fontesMonitoradas.filter((f) => !f.coletaAutomatica).length}`);

const status = fontesOficiaisDisponiveis === 0
  ? 'falha'
  : falhasFontesOficiais > 0
    ? 'parcial'
    : 'saudavel';
if (caminhoJson) {
  const relatorio = {
    checkedAt: new Date().toISOString(),
    status,
    fontesAtivas: resultados.length,
    fontesOficiaisDisponiveis,
    falhasFontesOficiais,
    avisos,
    fontes: resultados,
  };
  mkdirSync(dirname(caminhoJson), { recursive: true });
  writeFileSync(caminhoJson, `${JSON.stringify(relatorio, null, 2)}\n`, 'utf8');
  console.log(`Relatório técnico salvo em ${caminhoJson}.`);
}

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
