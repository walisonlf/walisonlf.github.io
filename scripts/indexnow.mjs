/**
 * IndexNow (Bing e parceiros): avisa os buscadores sobre URLs novas ou
 * atualizadas, sem conta e sem custo. A chave pública fica hospedada em
 * public/<chave>.txt e é a prova de posse do domínio que o protocolo pede.
 *
 * Uso (depois do deploy, com a chave já no ar):
 *   node scripts/indexnow.mjs                 # envia as URLs do sitemap publicado
 *   node scripts/indexnow.mjs <url> [<url>…]  # envia só as URLs informadas
 *
 * Só URLs públicas do próprio site são enviadas. Nada de dado pessoal.
 */
const HOST = 'wlfsolucoesfiscais.online';
const CHAVE = 'cb8dba0da1727d085d1b377699e4495f';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

async function urlsDoSitemap() {
  const resposta = await fetch(`https://${HOST}/sitemap-0.xml`);
  if (!resposta.ok) throw new Error(`sitemap respondeu ${resposta.status}`);
  const xml = await resposta.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

const informadas = process.argv.slice(2).filter((arg) => arg.startsWith('https://'));
const urlList = (informadas.length > 0 ? informadas : await urlsDoSitemap()).filter((url) =>
  url.startsWith(`https://${HOST}/`),
);

if (urlList.length === 0) {
  console.error('Nenhuma URL do site para enviar.');
  process.exit(1);
}

// O protocolo aceita até 10.000 URLs por requisição; o site é bem menor.
const resposta = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: HOST,
    key: CHAVE,
    keyLocation: `https://${HOST}/${CHAVE}.txt`,
    urlList,
  }),
});

console.log(`IndexNow: ${urlList.length} URLs enviadas, resposta ${resposta.status}.`);
if (resposta.status !== 200 && resposta.status !== 202) {
  console.error(await resposta.text());
  process.exit(1);
}
