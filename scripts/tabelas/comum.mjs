/**
 * Utilitários dos scripts de coleta e validação das tabelas oficiais.
 * Nenhum script desta pasta grava dados sem validação prévia e escrita atômica.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashIntegridade } from '../../src/lib/assistente/registro-tabelas.ts';

export { hashIntegridade };

export const RAIZ_PROJETO = fileURLToPath(new URL('../../', import.meta.url));
export const ARQUIVO_NCM = path.join(RAIZ_PROJETO, 'src/data/tabelas/ncm-oficial.ts');
export const ARQUIVO_CLASSIFICACAO = path.join(RAIZ_PROJETO, 'src/data/tabelas/classificacao-tributaria-oficial.ts');

export const USER_AGENT = 'WLF-Solucoes-Fiscais/1.0 (+https://wlfsolucoesfiscais.online; coleta oficial controlada)';

export function hojeIso(data = new Date()) {
  return data.toISOString().slice(0, 10);
}

export function dataBrParaIso(valor) {
  const texto = String(valor ?? '').trim();
  const match = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  return match[3] + '-' + match[2] + '-' + match[1];
}

export function isoParaDataBr(valor) {
  const match = String(valor ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(valor ?? '');
  return match[3] + '/' + match[2] + '/' + match[1];
}

export function argumentos(argv = process.argv.slice(2)) {
  const opcoes = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const igual = arg.indexOf('=');
    if (igual !== -1) {
      opcoes[arg.slice(2, igual)] = arg.slice(igual + 1);
      continue;
    }
    const chave = arg.slice(2);
    const proximo = argv[i + 1];
    if (proximo !== undefined && !proximo.startsWith('--')) {
      opcoes[chave] = proximo;
      i += 1;
    } else {
      opcoes[chave] = true;
    }
  }
  return opcoes;
}

export function textoOpcao(opcoes, nome) {
  const valor = opcoes[nome];
  return typeof valor === 'string' && valor.trim() ? valor.trim() : '';
}

export async function buscarTexto(url, { timeoutMs = 60000, tentativas = 2, accept = '*/*' } = {}) {
  let ultimoErro;
  for (let tentativa = 1; tentativa <= tentativas; tentativa += 1) {
    const controlador = new AbortController();
    const timer = setTimeout(() => controlador.abort(), timeoutMs);
    try {
      const resposta = await fetch(url, {
        signal: controlador.signal,
        redirect: 'follow',
        headers: {
          'user-agent': USER_AGENT,
          accept,
        },
      });
      const texto = await resposta.text();
      if (!resposta.ok) {
        throw new Error('HTTP ' + resposta.status + ' em ' + url);
      }
      return {
        urlFinal: resposta.url || url,
        status: resposta.status,
        contentType: resposta.headers.get('content-type') || '',
        texto,
      };
    } catch (erro) {
      ultimoErro = erro;
      if (tentativa < tentativas) await new Promise((resolve) => setTimeout(resolve, 1500 * tentativa));
    } finally {
      clearTimeout(timer);
    }
  }
  const causa = ultimoErro?.cause?.code || ultimoErro?.message || String(ultimoErro);
  throw new Error('Falha ao baixar ' + url + ': ' + causa);
}

export async function escreverAtomico(caminho, conteudo) {
  await fs.mkdir(path.dirname(caminho), { recursive: true });
  const temporario = caminho + '.tmp-' + process.pid + '-' + Date.now();
  try {
    await fs.writeFile(temporario, conteudo, 'utf8');
    await fs.rename(temporario, caminho);
  } catch (erro) {
    await fs.rm(temporario, { force: true }).catch(() => {});
    throw erro;
  }
}

export async function restaurarArquivo(caminho, conteudoAnterior) {
  await escreverAtomico(caminho, conteudoAnterior);
}

export function registrarSaidaGithub(pares) {
  const arquivo = process.env.GITHUB_OUTPUT;
  if (!arquivo) return;
  const linhas = Object.entries(pares).map(([chave, valor]) => chave + '=' + String(valor));
  return fs.appendFile(arquivo, linhas.join('\n') + '\n', 'utf8');
}
