/*
 * Service worker conservador da WLF Soluções Fiscais.
 *
 * Estratégia pensada para nunca servir conteúdo fiscal desatualizado:
 * - Páginas (navegação): sempre rede primeiro; sem rede, mostra /offline.html.
 *   HTML de conteúdo NÃO é guardado em cache.
 * - Assets com hash no nome (/_astro/*): cache primeiro — o nome muda a cada
 *   build, então não há risco de versão velha.
 * - Ícones, marca e manifest: cache com revalidação em segundo plano.
 * - /dados/ncm-codigos.json: rede primeiro, cache só como reserva offline
 *   (a vigência da tabela vai dentro do próprio arquivo).
 * - Todo o resto (inclusive outros domínios e métodos != GET): rede, sem cache.
 *
 * Atualização: uma versão nova deste arquivo NÃO assume o controle na hora
 * (sem skipWaiting); ela entra quando as abas forem fechadas. Como as páginas
 * são sempre buscadas na rede, isso não atrasa conteúdo novo.
 */
const VERSAO = 'wlf-v1';
const CACHE_ASSETS = `${VERSAO}-assets`;
const CACHE_RESERVA = `${VERSAO}-reserva`;
const PAGINA_OFFLINE = '/offline.html';

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_RESERVA).then((cache) => cache.add(PAGINA_OFFLINE)),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((nome) => nome !== CACHE_ASSETS && nome !== CACHE_RESERVA)
            .map((nome) => caches.delete(nome)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function ehAssetComHash(url) {
  return url.pathname.startsWith('/_astro/');
}

function ehArquivoDeMarca(url) {
  return (
    url.pathname.startsWith('/marca/') ||
    url.pathname === '/site.webmanifest' ||
    /^\/(favicon|icon|apple-touch-icon|og-wlf)/.test(url.pathname)
  );
}

self.addEventListener('fetch', (evento) => {
  const requisicao = evento.request;
  if (requisicao.method !== 'GET') return;

  const url = new URL(requisicao.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, página offline como único reserva.
  if (requisicao.mode === 'navigate') {
    evento.respondWith(
      fetch(requisicao).catch(async () => {
        const cache = await caches.open(CACHE_RESERVA);
        const offline = await cache.match(PAGINA_OFFLINE);
        return (
          offline ||
          new Response('Sem conexão no momento. Tente novamente.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }),
    );
    return;
  }

  // Assets com hash: cache primeiro (nome imutável por build).
  if (ehAssetComHash(url)) {
    evento.respondWith(
      caches.open(CACHE_ASSETS).then(async (cache) => {
        const emCache = await cache.match(requisicao);
        if (emCache) return emCache;
        const resposta = await fetch(requisicao);
        if (resposta.ok) cache.put(requisicao, resposta.clone());
        return resposta;
      }),
    );
    return;
  }

  // Tabela de códigos NCM: rede primeiro, cache só offline.
  if (url.pathname === '/dados/ncm-codigos.json') {
    evento.respondWith(
      caches.open(CACHE_RESERVA).then(async (cache) => {
        try {
          const resposta = await fetch(requisicao);
          if (resposta.ok) cache.put(requisicao, resposta.clone());
          return resposta;
        } catch (erro) {
          const emCache = await cache.match(requisicao);
          if (emCache) return emCache;
          throw erro;
        }
      }),
    );
    return;
  }

  // Marca e ícones: responde do cache e revalida em segundo plano.
  if (ehArquivoDeMarca(url)) {
    evento.respondWith(
      caches.open(CACHE_ASSETS).then(async (cache) => {
        const emCache = await cache.match(requisicao);
        const rede = fetch(requisicao)
          .then((resposta) => {
            if (resposta.ok) cache.put(requisicao, resposta.clone());
            return resposta;
          })
          .catch(() => emCache);
        return emCache || rede;
      }),
    );
  }
  // Demais requisições: comportamento padrão do navegador, sem cache.
});
