# WLF AI OS — baseline operacional e gates de continuidade

**Data de referência:** 27/12/2026 · auditoria após PR #431 e Workers Build de Preview concluído  
**Escopo:** Central de Operações / Worker administrativo e sua separação do site público.

Este documento registra o estado operacional confirmado pelo proprietário e define o que pode avançar sem ampliar privilégios, custos ou superfície pública. Em caso de divergência, este baseline prevalece sobre instruções históricas de primeiro deploy nos runbooks anteriores. Ele não substitui evidências técnicas do GitHub nem afirma acesso independente ao painel da Cloudflare.

## Atualização operacional — D1 de preview conectado (27/12/2026)

O binding D1 de Preview permanece configurado e o proprietário confirmou smoke remoto autenticado histórico com 21/21 migrations e respostas OK em health, operations e painel. A integridade pós-migration 0022 ainda exige probe autenticado de 22/22. Após a migration 0022, o probe versionado exige 22 migrations; somente novo GET autenticado que retorne `runtime.database.state=connected_audited`, schema obrigatório e auditoria íntegra comprova o estado remoto pós-0022. Falha de probe, binding ausente, migration pendente ou auditoria inválida continua sendo exibida como indisponível/incompleta.

A fila Cloudflare Queue física/consumer continua desconectada; isso não significa que o D1 esteja desconectado. Ciclos internos determinísticos R0/R1 estão autorizados em escopo restrito; o executor de tarefas de negócio, handlers sensíveis e efeitos externos permanecem desativados. Referências abaixo a estados anteriores de D1 são registros históricos e estão superadas por esta atualização.

## 1. Estado atual

### Confirmação do proprietário

O proprietário informou, estando autenticado na Central de Operações, que:

- o painel publicado é a **Central de Operações**;
- a sessão é de proprietário;
- existem nove agentes registrados;
- fila/Cloudflare Queue física/consumer não está conectada; o D1 `wlf-ai-os-preview` está configurado no Worker administrativo de Preview. O proprietário confirmou smoke autenticado 21/21 antes da migration 0022; o estado atual exige probe autenticado 22/22, schema e auditoria íntegra. Os ciclos internos determinísticos têm dispatch e ledger separados; sua execução remota só é afirmada quando registros válidos aparecem no D1;
- ações externas estão desativadas;
- a política Cloudflare Access permite somente o proprietário e não contém bypass;
- acesso anônimo e tentativa de forjar identidade por header foram bloqueados.

Esses itens são uma confirmação operacional fornecida pelo proprietário. Não publicar e-mails, URLs administrativas, identificadores de conta, tokens, headers de identidade ou capturas que revelem dados sensíveis.

### Evidência do repositório

- Repositório: `walisonlf/walisonlf.github.io`.
- Branch principal: `main`.
- SHA de referência na abertura desta auditoria: `420f86239beff017e2a8ee15976f226d37f31af2` (PR #431).
- O Worker administrativo autentica via `ctx.access.getIdentity()` e valida o principal proprietário antes de rotear ou servir HTML, CSS, JavaScript ou JSON.
- O Worker administrativo não compartilha o entrypoint do Worker público do Assistente Fiscal.
- A configuração base de preview usa `workers.dev`, sem rota, domínio customizado, D1 estático, binding de IA ou credenciais no TOML; o binding `DB` é injetado temporariamente no build protegido via `WLF_PREVIEW_D1_DATABASE_ID`.
- O painel possui endpoints de saúde, sessão e registro de agentes. Sem D1, fila e aprovações persistidas falham fechadas.
- A resposta de saúde mantém `externalActionsEnabled: false`; ciclos internos determinísticos podem ser observados no ledger D1, mas o executor de tarefas de negócio permanece desativado.

## 2. Invariantes obrigatórios

1. **Sem DNS novo:** não criar subdomínio, rota, Custom Domain, trocar nameservers ou alterar a zona DNS nesta fase.
2. **Sem painel público:** não inserir URL, iframe, bundle, link de navegação ou chamada de API administrativa no site Astro/GitHub Pages.
3. **Sem credenciais no cliente:** nenhum secret, e-mail de proprietário, token Access ou credencial pode entrar em `PUBLIC_*`, HTML, JavaScript, CSS, source map, artifact ou log.
4. **D1 isolado:** o único D1 permitido é `wlf-ai-os-preview`, vinculado somente ao Worker administrativo de preview; não adicionar binding a produção, não criar Queue e não versionar Database ID ou secrets.
5. **Execução limitada:** execução de tarefas de negócio e executor R2/R3 permanecem desativados; ciclos internos determinísticos R0/R1 só podem executar se flags e kill switch permitirem; nenhum efeito externo é permitido.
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

### Fase C — observabilidade somente leitura (implementada no Preview)

O Worker de Preview executa probe read-only do D1 efetivamente vinculado em `/api/health`, validando ledger das 22 migrations, schema obrigatório e cadeia de auditoria. O Radar usa snapshot versionado; isso não equivale a uptime contínuo. Nenhum serviço pago ou dado fiscal/comercial identificável é necessário.

### Fase D — persistência e execução: escopos separados

O binding do D1 de Preview está configurado; a persistência de metadados operacionais (tarefas, medições, propostas e auditoria) só é considerada disponível sob identidade owner quando o probe atual retorna `connected_audited` com 22/22 migrations e auditoria íntegra. Cloudflare Queue física/consumer, executor de tarefas de negócio, MCP, nonce/handlers sensíveis e efeitos externos continuam desligados. Ciclos internos determinísticos dos nove agentes são permitidos separadamente pelo contrato de autorização. Aprovação de proposta não aplica mudanças; execução R2/R3 exige autorização e desenho separados.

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

**Estado corrente:** Central de Operações privada; D1 exclusivo do Preview com binding configurado e probe read-only que só declara conexão/auditoria após 22/22 migrations; medições e propostas podem ser persistidas como metadados agregados com auditoria e decisão humana quando o probe passa. Cloudflare Queue física, executores de tarefas de negócio, MCP, nonce/handlers sensíveis, execução externa e efeitos externos permanecem desativados; ciclos internos determinísticos têm autorização restrita e só contam como executados quando observados no ledger D1. O site público segue independente e não expõe o painel.


## 5. Atualização de evidências — 26/12/2026

Esta seção substitui qualquer afirmação histórica incompatível acima:

- Main auditada nesta fase: `cfb4ec1932b1d21a8d19eb7ce5cb77f49807a5d9`.
- Não havia PR aberta no momento da auditoria.
- A execução GitHub Actions `#52023611614` do workflow `WLF AI OS preview migration 0019` terminou com sucesso. O resultado prova que o workflow concluiu, mas não substitui leitura autenticada do Worker/D1.
- O workflow anterior continha Database ID literal; a correção remove esse identificador do código versionado e resolve o UUID em tempo de execução pela API D1, filtrando pelo nome exato e exigindo um único resultado.
- O painel pode registrar tarefas e decisões humanas no preview quando o D1 estiver íntegro. A decisão humana não executa tarefas. Nonce de executor R2/R3, handlers sensíveis, MCP e efeitos externos continuam OFF.
- Metas e aprendizado são expostos por endpoints privados; medições agregadas e propostas podem ser persistidas no D1 do Preview com auditoria. Propostas aguardam decisão humana e não treinam modelos nem alteram runtime. A última leitura autenticada relatada pelo proprietário foi 5/8 metas medidas e 5 propostas pendentes; esses números não foram reconsultados nesta auditoria.
- As rotinas R0/R1 e os ciclos internos dos nove agentes têm cron configurado no TOML de Preview e flags habilitadas; só executam com o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` exatamente `false`. Ausente ou `true` mantém a execução pausada. A integração desta sessão não permite ler esse Secret nem confirmar o primeiro ciclo remoto; o ledger D1 é a evidência exigida.
- GitHub Pages é publicado em workflow separado; não há rota, DNS ou navegação pública para a Central administrativa.
