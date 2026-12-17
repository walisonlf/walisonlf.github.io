# Assistente de Inteligência Fiscal WLF — Worker Cloudflare

> O Assistente combina continuidade de conversa na sessão do navegador, referências versionadas da WLF e pesquisa externa em fontes oficiais e técnicas permitidas. A resposta é apresentada como análise estruturada, com conclusão, fundamentação, aplicação prática, riscos, dados pendentes e fontes.

## Arquitetura

O site é estático (GitHub Pages). O endpoint de IA roda no Cloudflare Workers e mantém a chave do provedor exclusivamente no ambiente do Worker.

O fluxo de uma consulta:

1. O navegador recupera até 6 referências públicas da base WLF, sem gravar a pergunta.
2. Ao enviar a pergunta, o cliente encaminha apenas a pergunta atual, até 8 mensagens anteriores da conversa mantida na memória da página e as referências públicas selecionadas. Não envia arquivos, XML, SPED, cadastro de cliente ou conteúdo privado.
3. O Worker valida origem, formato, tamanho, histórico e referências recebidas.
4. A pesquisa externa consulta um índice público e aceita somente domínios HTTPS listados em `search.mjs`. Para os primeiros resultados, tenta recuperar texto de páginas HTML públicas. Quando a página bloqueia o acesso, o sistema mantém apenas título e resumo do índice e identifica essa limitação.
5. O modelo recebe contexto delimitado e instruções para separar texto normativo, orientação administrativa, interpretação, hipótese e recomendação.
6. A saída precisa respeitar o contrato estruturado e citar IDs efetivamente recebidos em cada item de fundamentação, aplicação e risco. A resposta que não passar pela validação não é exibida como análise da IA.
7. Em caso de falha, o visitante ainda pode consultar os trechos locais WLF disponíveis.

## Contrato do pedido

O corpo aceita:

- `pergunta`: até 1.200 caracteres;
- `trechos`: até 8 referências, cada texto limitado a 1.600 caracteres e URL HTTPS;
- `historico`: até 8 mensagens anteriores, apenas com os papéis `user` ou `assistant`, limitadas a 1.600 caracteres cada;
- `locale: "pt-BR"` e `schemaVersao: 1`.

O histórico é mantido somente na memória da página durante a sessão atual. Não há persistência de conversas, armazenamento local ou sincronização entre dispositivos.

## Contrato da resposta

O Worker valida os seguintes campos:

- `resposta`: conclusão executiva;
- `fundamentacao[]`: título, explicação e IDs das fontes;
- `aplicacaoPratica[]`: ação, detalhe e IDs das fontes;
- `pontosAtencao[]`: nível, descrição e IDs das fontes;
- `informacoesPendentes[]`: dados que faltam para concluir;
- `fontes[]`: lista raiz de IDs citados;
- `tipo`, `certeza`, `limitacoes` e `validacaoHumana: true`.

A classificação de certeza representa suficiência documental declarada pelo modelo, não uma probabilidade estatística nem uma garantia de acerto. A validação do schema garante formato e correspondência dos IDs, não certifica a interpretação jurídica.

## Modelo NVIDIA

O modelo configurado é `nvidia/nemotron-3.5-super-vl-120b-a12b`, via `https://integrate.api.nvidia.com/v1`. O request ativa o modo de raciocínio documentado pelo provedor e usa geração estruturada em JSON. O catálogo NVIDIA lista o endpoint como gratuito no momento desta revisão; disponibilidade, limites e termos de uso podem mudar.

O Worker usa `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `ALLOWED_ORIGIN`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS` e `WEB_SEARCH_ENABLED`. A resposta NVIDIA é consumida por SSE (`stream: true`) e só é devolvida após acumular e validar o JSON final. O pedido ativa `reasoning_effort: none` e `stream_options.include_usage` para manter a conexão ativa durante o raciocínio e receber métricas de tokens. O modelo e os limites ficam em `wrangler.toml`; a chave continua sendo Secret no Cloudflare.

## Configuração e publicação

O workflow `.github/workflows/deploy-worker.yml` publica `ia-proxy/cloudflare-worker.mjs` com Wrangler. O site precisa manter `PUBLIC_IA_ENDPOINT` apontando para o Worker.

Nunca adicione a chave ao repositório, ao HTML ou ao frontend. Não envie dados pessoais, arquivos de cliente, XML, SPED ou informações confidenciais pelo formulário.

## Limites e cautelas

- A recuperação externa é best-effort. Algumas páginas bloqueiam acesso, e PDFs não são convertidos em texto nesta etapa. Nesses casos, a resposta recebe apenas a referência que foi recuperada (por exemplo, título e resumo do índice).
- O Assistente não realiza apuração tributária, não emite parecer, não confirma NCM/CEST/cClassTrib nem calcula imposto devido sem dados e validação específicos.
- O modelo não substitui a leitura da norma vigente. Fontes secundárias nunca prevalecem sobre o texto oficial.
- A resposta estruturada e a validação das citações reduzem referências inventadas, mas não garantem ausência de erro material.
- O limitador atual é em memória por instância; não é proteção suficiente contra abuso distribuído.

## Testes

Os testes usam `fetch` simulado. Exercitam validação do pedido e da saída, continuidade de conversa, extração de conteúdo público HTML, seleção de fontes, CORS, timeout, falhas do provedor e proteção da chave. Os testes automatizados não executam uma inferência real no endpoint NVIDIA.

Após cada publicação do Worker, o workflow executa `tests/live-assistant-smoke.mjs` em ambiente externo: GET da página pública, preflight CORS, rejeição de método e origem, payload inválido e duas chamadas HTTP reais ao endpoint (uma pergunta nova e uma continuação com histórico). As consultas verificam modelo, tokens retornados pela NVIDIA, pesquisa externa, fontes e conteúdo em português, consumindo inferências reais. A suíte Node ainda usa mocks em testes unitários isolados; ela não é usada como prova de disponibilidade do provedor.

## Arquivos

- `lib.mjs`: validação do pedido e saída, prompt e limitador;
- `search.mjs`: busca externa e tentativa de recuperar texto de páginas permitidas;
- `handler.mjs`: fluxo HTTP e chamada NVIDIA;
- `cloudflare-worker.mjs`: adaptador Cloudflare Worker;
- `.env.example`: nomes de variáveis sem valores secretos.
