# WLF AI OS — baseline operacional e gates de continuidade

**Data de referência:** 27/12/2026 · atualização após PR #430, D1 preview 21/21 e smoke remoto confirmado pelo proprietário  
**Escopo:** Central de Operações / Worker administrativo e sua separação do site público.

Este documento registra o estado operacional confirmado pelo proprietário e define o que pode avançar sem ampliar privilégios, custos ou superfície pública. Em caso de divergência, este baseline prevalece sobre instruções históricas de primeiro deploy nos runbooks anteriores. Ele não substitui evidências técnicas do GitHub nem afirma acesso independente ao painel da Cloudflare.

## Atualização operacional — D1 de preview conectado (27/12/2026)\n\nO D1 de preview está conectado e validado. A evidência operacional mais recente fornecida pelo proprietário é o smoke remoto autenticado com 21/21 migrations e respostas OK em health, operations e painel. A fonte técnica versionada para o estado corrente é `runtime.database` de `GET /api/health`, produzido por `inspectPreviewD1` contra o binding efetivo do Worker: somente `connected_audited`, com todas as migrations, schema obrigatório e auditoria íntegra, pode ser apresentado como conectado. Falha de probe, binding ausente, migration pendente ou auditoria inválida continua sendo exibida como indisponível/incompleta.\n\nA fila Cloudflare Queue continua desconectada; isso não significa que o D1 esteja desconectado. Agentes, executor sensível e efeitos externos permanecem desativados. Referências abaixo a estados anteriores de D1 são registros históricos e estão superadas por esta atualização.\n\n## 1. Estado atual

### Confirmação do proprietário

O proprietário informou, estando autenticado na Central de Operações, que:

- o painel publicado é a **Central de Operações**;
- a sessão é de proprietário;
- existem nove agentes registrados;
- fila/Cloudflare Queue não está conectada; o D1 `wlf-ai-os-preview` está conectado ao Worker administrativo de preview; o proprietário confirmou smoke remoto autenticado com migrations 21/21 e health/operations/painel OK; o código também mantém probe read-only que revalida migrations, tabelas obrigatórias e cadeia de auditoria em cada consulta a `/api/health`;
- ações externas estão desativadas;
- a política Cloudflare Access permite somente o proprietário e não contém bypass;
- acesso anônimo e tentativa de forjar identidade por header foram bloqueados.

Esses itens são uma confirmação operacional fornecida pelo proprietário. Não publicar e-mails, URLs administrativas, identificadores de conta, tokens, headers de identidade ou capturas que revelem dados sensíveis.

### Evidência do repositório

- Repositório: `walisonlf/walisonlf.github.io`.
- Branch principal: `main`.
- SHA de referência na abertura desta fase: `acffb58833c5a80c9a83f91c951e1ce468d9d930`.
- O Worker administrativo autentica via `ctx.access.getIdentity()` e valida o principal proprietário antes de rotear ou servir HTML, CSS, JavaScript ou JSON.
- O Worker administrativo não compartilha o entrypoint do Worker público do Assistente Fiscal.
- A configuração de preview versionada usa `workers.dev`, sem rota, domínio customizado, D1, binding de IA ou credenciais no TOML.
- O painel possui endpoints de saúde, sessão e registro de agentes. Sem D1, fila e aprovações persistidas falham fechadas.
- A resposta de saúde mantém `externalActionsEnabled: false`; agentes são apenas registrados, não executores ativos.

## 2. Invariantes obrigatórios

1. **Sem DNS novo:** não criar subdomínio, rota, Custom Domain, trocar nameservers ou alterar a zona DNS nesta fase.
2. **Sem painel público:** não inserir URL, iframe, bundle, link de navegação ou chamada de API administrativa no site Astro/GitHub Pages.
3. **Sem credenciais no cliente:** nenhum secret, e-mail de proprietário, token Access ou credencial pode entrar em `PUBLIC_*`, HTML, JavaScript, CSS, source map, artifact ou log.
4. **D1 isolado:** o único D1 permitido é `wlf-ai-os-preview`, vinculado somente ao Worker administrativo de preview; não adicionar binding a produção, não criar Queue e não versionar Database ID ou secrets.
5. **Execução limitada:** agentes e executor R2/R3 permanecem desativados; rotinas preview R0/R1 só podem executar se flags de capacidade e kill switch permitirem, após verificação do painel; nenhum efeito externo é permitido.
6. **Sem ações externas:** não habilitar publicação, envio de mensagens, pagamentos, emissão de documentos, operações fiscais, integrações de terceiros ou ferramentas de escrita.
7. **Custo zero:** usar somente ferramentas e limites gratuitos já disponíveis. Não habilitar planos, créditos, serviços pagos ou cobrança por uso.
8. **Falha fechada:** ausência de identidade, configuração ou dependência deve negar a operação, não criar um modo permissivo.
9. **Mudanças graduais:** alterações no repositório entram por branch e PR; merge somente com CI verde no SHA exato e revisão do diff. Deploy público somente quando arquivos públicos forem alterados e os testes/smokes correspondentes passarem.
10. **Sem alegações sem evidência:** separar sempre confirmação do proprietário, evidência versionada, teste automatizado e inspeção remota.

## 3. Fronteira entre site e Central de Operações

O site público permanece estático e independente. Pode consumir apenas conteúdo explicitamente público e sanitizado, publicado como conteúdo estático ou por endpoint público próprio já existente.

O site não pode:
- chamar `wlf-ai-os-admin` ou `wlf-ai-os-admin-preview`;
- ler `/api/session`, `/api/health`, `/api/agents`, `/api/tasks` ou `/mcp` do Worker administrativo;
- receber identidade Access, dados de sessão, trilhas de auditoria, tarefas, aprovações, receipts, payloads ou referências internas;
- usar CORS como substituto de autenticação.

Não existe requisito confirmado que justifique uma projeção pública dinâmica do estado do AI OS. Portanto, **não criar endpoint, binding ou fachada pública nesta etapa**. Se futuramente houver necessidade de publicar status, definir primeiro um contrato de dados allowlist, sem identificadores internos, e validar a projeção como artefato independente e somente leitura.

## 4. Sequência segura de evolução

### Fase A — baseline e documentação (permitida agora)

- Reconciliar documentação histórica com o estado confirmado pelo proprietário.
- Registrar as fronteiras público/privado e os gates de ativação.
- Manter configurações e integrações atuais inalteradas.
- Validar por CI os documentos e os testes existentes do Worker.

### Fase B — validação local e regressão (permitida sem acesso à conta)

- Executar a suíte de testes do Worker administrativo.
- Executar smoke local com identidade Access simulada.
- Executar preflight de preview e dry-run de Wrangler.
- Confirmar que os testes continuam exigindo autenticação antes de qualquer asset/API.
- Confirmar que sem D1 as rotas de fila/aprovação continuam indisponíveis.
- Confirmar que a UI e o site público não incorporam credenciais ou endpoint administrativo.

Esses testes demonstram comportamento do código/configuração local; não comprovam a política remota do Access nem o estado da conta Cloudflare.

### Fase C — observabilidade somente leitura (futura, sem ativação automática)

Só avançar se houver necessidade operacional definida. Primeiro especificar dados, retenção, privacidade e custo. Preferir métricas agregadas locais e sem dados de clientes. Não conectar D1 ou serviços pagos como atalho para observabilidade.

### Fase D — persistência, fila e ações (bloqueada)

D1, fila, aprovação persistida, execução de agentes e ações externas permanecem desligados. Qualquer proposta futura exige desenho específico, threat model, testes de isolamento, orçamento gratuito comprovado, rollback e autorização explícita do proprietário para a mudança operacional. Uma aprovação de código não autoriza, por si só, ativação remota.

## 5. Critérios de conclusão desta etapa

A etapa de baseline pode ser encerrada quando:

- a documentação não afirma que o Worker ainda aguarda primeiro deploy se o proprietário já confirmou o painel publicado;
- a documentação distingue claramente confirmação do proprietário de verificação remota independente;
- não há mudança em DNS, domínio, Cloudflare Access, secrets, Worker remoto, D1 ou site público;
- testes e CI passam no commit exato da PR;
- o diff contém apenas documentação e não altera o runtime.

## 6. Intervenção manual

Nenhuma intervenção manual é necessária para a fase documental e de validação local.

A intervenção do proprietário/Muse será necessária somente se uma fase futura exigir operação no painel Cloudflare, por exemplo alterar política Access, provisionar D1, cadastrar secrets ou ativar uma integração. Nesse caso, a tarefa deve ser descrita com o nome exato do recurso, a alteração mínima, o teste de aceite e o procedimento de reversão. Não compartilhar valores de secrets ou dados sensíveis no chat.

## 7. Referências versionadas

- `wlf-ai-os/worker.mjs`: autenticação, rotas e comportamento fail-closed.
- `wlf-ai-os/auth.mjs`: resolução do principal pelo contexto Access.
- `wrangler.wlf-ai-os.preview.toml`: configuração isolada de preview.
- `scripts/wlf-ai-os/preview-preflight.mjs`: verificações estáticas de prontidão.
- `tests/wlf-ai-os-worker.test.ts`: contratos de autenticação, UI, APIs e ausência de D1.
- `docs/wlf-site-integration-architecture.md`: arquitetura de separação entre site público e plano de controle privado.

**Resultado pretendido:** Central de Operações privada e utilizável pelo proprietário, com os agentes registrados, mas sem persistência operacional, execução ou efeitos externos; site público independente e sem exposição do painel administrativo.


## 5. Atualização de evidências — 26/12/2026

Esta seção substitui qualquer afirmação histórica incompatível acima:

- Main auditada nesta fase: `cfb4ec1932b1d21a8d19eb7ce5cb77f49807a5d9`.
- Não havia PR aberta no momento da auditoria.
- A execução GitHub Actions `#52023611614` do workflow `WLF AI OS preview migration 0019` terminou com sucesso. O resultado prova que o workflow concluiu, mas não substitui leitura autenticada do Worker/D1.
- O workflow anterior continha Database ID literal; a correção remove esse identificador do código versionado e resolve o UUID em tempo de execução pela API D1, filtrando pelo nome exato e exigindo um único resultado.
- O painel pode registrar tarefas e decisões humanas no preview quando o D1 estiver íntegro. A decisão humana não executa tarefas. Nonce de executor R2/R3, handlers sensíveis, MCP e efeitos externos continuam OFF.
- O catálogo de metas e o fluxo de aprendizado são expostos por endpoints privados somente leitura. A fila persistente de propostas ainda não está conectada.
- As rotinas R0/R1 têm cron configurado no TOML de preview, mas só executam com kill switch configurado para OFF; ausência do secret mantém a execução pausada. A sessão atual não verificou esse secret nem observou execução cron real.
- GitHub Pages é publicado em workflow separado; não há rota, DNS ou navegação pública para a Central administrativa.
