#!/usr/bin/env node
/**
 * CLI da trava de publicação automática do Radar.
 *
 * Uso:
 *   node radar/trava-publicacao.mjs              # itens alterados no git
 *   node radar/trava-publicacao.mjs --simular <arquivo.md> [...]
 *   node radar/trava-publicacao.mjs --strict     # sai 1 se a trava barrar
 *
 * Sem --strict, sempre sai 0 e grava `aprovado`/`motivos` em $GITHUB_OUTPUT
 * quando disponível: quem decide mesclar é o workflow, e só com aprovado.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { fontes } from './sources.config.mjs';
import { avaliarTravaPublicacao, parseCamposNoticia } from './lib/trava-publicacao.mjs';

const DIR_NOTICIAS = 'src/content/news';

function lerItem(arquivo) {
  const { campos, corpo } = parseCamposNoticia(readFileSync(arquivo, 'utf8'));
  return { arquivo, campos, corpo };
}

function acervoCompleto() {
  return readdirSync(DIR_NOTICIAS)
    .filter((nome) => nome.endsWith('.md'))
    .map((nome) => lerItem(join(DIR_NOTICIAS, nome)));
}

function alteradosNoGit() {
  const saida = execFileSync('git', ['status', '--porcelain', '--', DIR_NOTICIAS], {
    encoding: 'utf8',
  });
  return saida
    .split('\n')
    .filter(Boolean)
    // Renomeações vêm como "R  antigo -> novo"; vale o caminho novo.
    .map((linha) => linha.slice(3).split(' -> ').at(-1).trim())
    .filter((arquivo) => arquivo.endsWith('.md'));
}

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const simular = args.includes('--simular');
const arquivos = simular
  ? args.filter((a) => !a.startsWith('--'))
  : alteradosNoGit();

const acervo = acervoCompleto();
const alterados = arquivos.map((arquivo) => {
  const existente = acervo.find((item) => item.arquivo === arquivo);
  return existente ?? lerItem(arquivo);
});

const resultado = avaliarTravaPublicacao({
  alterados,
  acervo,
  fontes: fontes.filter((fonte) => fonte.ativo !== false),
});

console.log(
  resultado.aprovado
    ? `Trava de publicação: APROVADO (${resultado.itens} item(ns) alterado(s)).`
    : `Trava de publicação: BARRADO (${resultado.itens} item(ns) alterado(s)) — PR fica para revisão humana.`,
);
for (const motivo of resultado.motivos) console.log(`- ${motivo}`);

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `aprovado=${resultado.aprovado}\nmotivos=${resultado.motivos.join(' | ').replace(/\n/g, ' ')}\n`,
  );
}
if (strict && !resultado.aprovado) process.exit(1);
