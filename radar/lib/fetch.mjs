import { esperar, limparTexto } from './util.mjs';
import { radar } from '../sources.config.mjs';

const cacheRobots = new Map();

function compilarRobots(conteudo, userAgent) {
  const linhas = conteudo.split(/\r?\n/);
  const grupos = [];
  let atual = null;
  let ultimoFoiAgente = false;

  for (const linhaBruta of linhas) {
    const linha = linhaBruta.replace(/#.*$/, '').trim();
    if (!linha) continue;
    const [campoBruto, ...resto] = linha.split(':');
    const campo = String(campoBruto ?? '').trim().toLowerCase();
    const valor = resto.join(':').trim();
    if (campo === 'user-agent') {
      if (!atual || !ultimoFoiAgente) {
        atual = { agentes: [], regras: [] };
        grupos.push(atual);
      }
      atual.agentes.push(valor.toLowerCase());
      ultimoFoiAgente = true;
    } else if (campo === 'allow' || campo === 'disallow') {
      if (atual && valor) atual.regras.push({ permitido: campo === 'allow', caminho: valor });
      ultimoFoiAgente = false;
    } else {
      ultimoFoiAgente = false;
    }
  }

  const ua = userAgent.toLowerCase();
  const especifico = grupos.find((grupo) =>
    grupo.agentes.some((agente) => agente !== '*' && ua.includes(agente)),
  );
  const grupo = especifico ?? grupos.find((outro) => outro.agentes.includes('*'));
  return grupo?.regras ?? [];
}

function regraCorresponde(caminho, regra) {
  const ancorada = regra.endsWith('$');
  const base = ancorada ? regra.slice(0, -1) : regra;
  const padrao = base.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const sufixo = ancorada ? '$' : '(?:/|$|\\?)';
  return new RegExp(`^${padrao}${sufixo}`, 'i').test(caminho);
}

export async function permitidoPorRobots(url) {
  let alvo;
  try {
    alvo = new URL(url);
  } catch {
    return { permitido: false, motivo: 'URL inválida.' };
  }
  if (alvo.protocol !== 'https:' && alvo.protocol !== 'http:') {
    return { permitido: false, motivo: 'Protocolo não permitido.' };
  }

  const origem = alvo.origin;
  if (!cacheRobots.has(origem)) {
    const robotsUrl = `${origem}/robots.txt`;
    try {
      const resposta = await fetch(robotsUrl, {
        headers: { 'user-agent': radar.userAgent, accept: 'text/plain,*/*' },
        signal: AbortSignal.timeout(radar.timeoutMs),
        redirect: 'follow',
      });
      if (resposta.ok) {
        cacheRobots.set(origem, compilarRobots(await resposta.text(), radar.userAgent));
      } else if (resposta.status >= 400 && resposta.status < 500 && resposta.status !== 429) {
        // 4xx indica robots.txt indisponível; a convenção permite a coleta.
        cacheRobots.set(origem, []);
      } else {
        // 5xx e rate limit: não é possível confirmar a política de acesso.
        cacheRobots.set(origem, null);
      }
    } catch {
      // Falha de rede/timeout: tratar como indisponível e não coletar.
      cacheRobots.set(origem, null);
    }
  }

  const regras = cacheRobots.get(origem);
  if (regras === null) {
    return { permitido: false, motivo: 'robots.txt indisponível; coleta bloqueada por segurança.' };
  }
  const caminho = `${alvo.pathname}${alvo.search}`;
  let decisao = { permitido: true, motivo: '' };
  let tamanhoDecisao = -1;
  for (const regra of regras) {
    if (!regraCorresponde(caminho, regra.caminho)) continue;
    const tamanho = regra.caminho.length + (regra.permitido ? 0.5 : 0);
    if (tamanho >= tamanhoDecisao) {
      tamanhoDecisao = tamanho;
      decisao = {
        permitido: regra.permitido,
        motivo: regra.permitido
          ? `Permitido pelo robots.txt (${regra.caminho}).`
          : `Bloqueado pelo robots.txt (${regra.caminho}).`,
      };
    }
  }
  return decisao;
}

export async function baixar(url, { accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', respeitarRobots = false } = {}) {
  if (respeitarRobots) {
    const robots = await permitidoPorRobots(url);
    if (!robots.permitido) {
      throw new Error(`Acesso não permitido: ${robots.motivo}`);
    }
  }

  let ultimoErro = null;
  for (let tentativa = 1; tentativa <= radar.tentativas; tentativa += 1) {
    try {
      const resposta = await fetch(url, {
        headers: {
          'user-agent': radar.userAgent,
          accept,
          'accept-language': 'pt-BR,pt;q=0.9',
        },
        signal: AbortSignal.timeout(radar.timeoutMs),
        redirect: 'follow',
      });
      if (!resposta.ok) {
        const erro = new Error(`HTTP ${resposta.status} em ${url}`);
        erro.status = resposta.status;
        throw erro;
      }
      return {
        urlFinal: resposta.url,
        contentType: resposta.headers.get('content-type') ?? '',
        texto: await resposta.text(),
      };
    } catch (erro) {
      ultimoErro = erro;
      const status = Number(erro?.status ?? 0);
      const permanente = status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (permanente || tentativa === radar.tentativas) break;
      await esperar(700 * tentativa);
    }
  }

  const mensagem = limparTexto(ultimoErro?.message ?? 'Falha desconhecida');
  throw new Error(mensagem || `Falha ao acessar ${url}`);
}
