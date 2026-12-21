import assert from 'node:assert/strict';

const origin = 'https://wlfsolucoesfiscais.online';
const apiUrl = 'https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/6201501';
const pageUrl = new URL('/ferramentas/consulta-cnae-ibge', origin);

const headers = {
  accept: 'application/json',
  'cache-control': 'no-cache',
  'user-agent': 'WLF-IBGE-CNAE-Smoke/1.0',
  origin,
};

const response = await fetch(apiUrl, {
  headers,
  signal: AbortSignal.timeout(20000),
});
assert.equal(response.status, 200, 'API CNAE do IBGE deve responder HTTP 200.');

const cors = response.headers.get('access-control-allow-origin');
assert.ok(
  cors === '*' || cors === origin,
  'A API CNAE do IBGE precisa autorizar leitura CORS pelo site WLF; recebido: ' + String(cors),
);

const payload = await response.json();
const candidatos = Array.isArray(payload) ? payload : [payload];
const registro = candidatos.find((item) => item && String(item.id) === '6201501');
assert.ok(
  registro,
  'O IBGE deve retornar a subclasse CNAE 6201501. Formato recebido: '
    + (Array.isArray(payload) ? 'lista' : typeof payload)
    + '; chaves: '
    + (payload && typeof payload === 'object' ? Object.keys(payload).join(', ') : 'nenhuma')
    + '; trecho: '
    + JSON.stringify(payload).slice(0, 600),
);
assert.equal(
  String(registro.descricao ?? '').toLocaleUpperCase('pt-BR'),
  'DESENVOLVIMENTO DE PROGRAMAS DE COMPUTADOR SOB ENCOMENDA',
  'A descrição oficial do CNAE 6201501 mudou ou veio incompleta.',
);
assert.ok(registro.classe?.id, 'Classe não veio na resposta da API.');
assert.ok(registro.classe?.grupo?.id, 'Grupo não veio aninhado em classe.');
assert.ok(registro.classe?.grupo?.divisao?.id, 'Divisão não veio na resposta da API.');
assert.ok(registro.classe?.grupo?.divisao?.secao?.id, 'Seção não veio na resposta da API.');
assert.ok(Array.isArray(registro.observacoes), 'Notas explicativas devem ser uma lista.');
assert.ok(Array.isArray(registro.atividades), 'Atividades relacionadas devem ser uma lista.');

const inexistenteResponse = await fetch(
  'https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/9999999',
  { headers, signal: AbortSignal.timeout(20000) },
);
assert.ok([200, 404].includes(inexistenteResponse.status), 'Retorno inesperado para código inexistente.');
if (inexistenteResponse.status === 200) {
  const inexistente = await inexistenteResponse.json();
  const inexistentes = Array.isArray(inexistente) ? inexistente : [inexistente];
  assert.equal(
    inexistentes.some((item) => item && String(item.id) === '9999999'),
    false,
    'A API retornou um CNAE inexistente como se fosse válido.',
  );
}

const page = await fetch(pageUrl, {
  headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-IBGE-CNAE-Smoke/1.0' },
  signal: AbortSignal.timeout(20000),
});
assert.equal(page.status, 200, 'Ferramenta CNAE publicada deve responder HTTP 200.');
const html = await page.text();
for (const marker of [
  'Consultar código CNAE no IBGE',
  'Consultar no IBGE',
  'hierarquia',
  'fonte oficial',
]) {
  assert.ok(html.toLocaleLowerCase('pt-BR').includes(marker.toLocaleLowerCase('pt-BR')),
    'Marcador ausente na ferramenta CNAE publicada: ' + marker);
}

console.log('APROVADO: endpoint CNAE do IBGE, estrutura aninhada, CORS, código inexistente e página WLF publicados.');
