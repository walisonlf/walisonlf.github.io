# Integração do WLF AI OS ao site principal

## Estado verificado

- Domínio público: `https://wlfsolucoesfiscais.online`.
- O domínio está registrado/gerenciado na Hostinger (conforme informado pelo proprietário).
- Registrar e provedor DNS são funções diferentes; a autoridade DNS atual ainda precisa ser confirmada por uma consulta NS e pelo painel onde a zona é gerida.
- O site principal é Astro estático e publicado pelo GitHub Pages após integração na branch `main`.
- `/gestao-wlf/` é uma página informativa estática, sem autenticação; ela não é a Central de Operações privada.
- O Worker do Assistente Fiscal é independente do Worker administrativo.
- O WLF AI OS Admin Worker tem interface privada, identidade server-side por Cloudflare Access e allowlist `WLF_OWNER_EMAIL`. Mantém nove agentes lógicos e ciclos internos determinísticos read-only autorizados separadamente; tarefas de negócio, aprovação por agente e efeitos externos permanecem bloqueados.
- Estado atualizado em 27/12/2026 após PRs #435/#436 e auditoria de runtime: D1 `wlf-ai-os-preview` é exclusivo do Worker administrativo Preview; o smoke remoto autenticado 21/21 do proprietário é anterior à migration 0022, e o probe atual exige 22/22. A Cloudflare Queue física permanece desligada; a fila lógica/outbox e os ciclos usam D1. Nove ciclos internos determinísticos têm autorização explícita restrita, mas a execução remota só é confirmada por ledger D1 íntegro. O executor de tarefas de negócio, ações externas e permissões de aprovação permanecem bloqueados. CI/Workers Builds comprovam código/build, não substituem smoke autenticado Access.

## Arquitetura

O estado operacional atual e os critérios de continuidade estão registrados em [`wlf-ai-os-operational-baseline.md`](./wlf-ai-os-operational-baseline.md). Esse documento prevalece sobre instruções históricas de primeiro deploy quando houver divergência.

### Site público
O site principal continua estático e público. Pode exibir notícias aprovadas, ferramentas públicas, conteúdo institucional e métricas agregadas. Não deve conter tarefas administrativas, sessões, auditoria privada, referências internas, credenciais ou dados de clientes.

A rota `/gestao-wlf/` é apenas um painel informativo estático, sem autenticação e sem dados internos da Central de Operações. O teste `tests/wlf-site-boundary.test.ts` protege essa fronteira contra referências ao Worker administrativo e às rotas privadas de sessão, agentes, tarefas e MCP.

### Plano de controle privado
O plano de controle usa Worker próprio, separado do Assistente Fiscal. O hostname final proposto é `gestao.wlfsolucoesfiscais.online`, mas a criação desse hostname não faz parte da fase atual e não está autorizada por este documento.

O Worker valida `ctx.access.getIdentity()` e compara o e-mail autenticado com a allowlist server-side `WLF_OWNER_EMAIL` antes de devolver qualquer HTML, CSS, JavaScript ou JSON. Não confia em headers ou cookies apresentados diretamente pelo navegador.

Preferir **Worker-level Access** em vez de proteger somente um hostname: a política do Worker cobre `workers.dev`, Custom Domains e previews do mesmo Worker. Configurar apenas o Worker administrativo; não ativar Protect all Workers na conta.

**Não usar Workers Static Assets neste Worker.** O roteador interno não repassa `ctx.access` para o Worker do usuário. Os recursos de interface são entregues pelas respostas do próprio Worker depois da autenticação.

### Ambientes separados

**Local, com identidade simulada**
- Configuração: `wrangler.wlf-ai-os.local.example.toml`.
- Comando interativo: `npm run wlf-ai-os:dev`.
- Smoke automatizado: com o servidor aberto em um terminal, executar `npm run wlf-ai-os:local:smoke` em outro terminal; ele verifica sessão, dashboard, agentes, assets, métodos e rotas.
- Endereço local interativo: `http://127.0.0.1:8787`; o CI usa `127.0.0.1:18787` e encerra o grupo do Wrangler por trap/timeout.
- A identidade `owner@example.test` é fictícia e só existe para simular Access localmente.
- Não faz deploy, não cria hostname público e não usa D1.
- A identidade fictícia é usada somente em ambiente local; nunca copiar esse bloco para preview ou produção.

**Preview protegido em workers.dev**
- Configuração: `wrangler.wlf-ai-os.preview.toml`.
- Nome isolado: `wlf-ai-os-admin-preview`.
- Comando de validação: `npm run wlf-ai-os:preview:dry-run`.
- Usa apenas a rota `workers.dev`; não altera DNS, nameservers ou o site principal.
- O preview só será publicado após aprovação explícita do proprietário. O primeiro deploy, ainda sem secret, deixa o handler em 401; a rota `workers.dev` existe publicamente enquanto habilitada, portanto não compartilhar o endereço antes de aplicar Access.
- Ordem segura e escopo: consultar `docs/wlf-ai-os-preview-runbook.md`. No painel Cloudflare, selecione somente `wlf-ai-os-admin-preview` e use **Protect this Worker behind Access → All traffic** para cobrir a URL `workers.dev` do Worker e os previews. A opção **Previews only** não protege o hostname `workers.dev` de produção desse Worker. Configure uma política Allow que corresponda ao e-mail individual exato do proprietário, não ao domínio inteiro. Não usar **Protect all Workers** nem alterar regras de conta existentes; isso poderia afetar o Assistente Fiscal ou outros Workers. A Cloudflare confirma que o Access por Worker cobre rotas, Custom Domains, `workers.dev` e previews do Worker escolhido.
- Depois de confirmar a proteção, cadastrar o secret no Worker com `npx wrangler@4 secret put WLF_OWNER_EMAIL --config wrangler.wlf-ai-os.preview.toml`. O valor deve corresponder ao e-mail retornado pelo Access. Não colocar esse e-mail em código, workflow, variável pública ou log.
- A proteção Worker-level com `All traffic` cobre o hostname `workers.dev`, rotas, Custom Domains e previews desse Worker. A opção `Previews only` cobre somente previews. Não compartilhar o endereço antes de validar login do proprietário e bloqueio anônimo.
- O CI valida o bundle em dry-run, aplica migrações e constraints em D1/SQLite local temporário, executa os adaptadores JavaScript no runtime D1 local real (fila, idempotência concorrente, escritas paralelas, aprovação/rejeição e auditoria), roda smoke do Worker com Access simulado e valida o dry-run de preview. Não faz deploy, não conecta banco remoto e não modifica DNS.

**Produção no subdomínio próprio**
- Configuração reservada: `wrangler.wlf-ai-os.toml`, sem `workers.dev`, rota, custom domain ou D1.
- Um Custom Domain de Worker exige uma zona ativa na Cloudflare.
- Qualquer proposta de domínio próprio exige análise separada de custo, DNS, Access, rollback e autorização explícita. Não criar registros, trocar nameservers ou alterar a zona DNS nesta fase.
- O registro do domínio pode continuar na Hostinger; não é necessário transferir a titularidade ou o registro do domínio.

## DNS e Hostinger — procedimento seguro

**Não presumir que a Hostinger seja a autoridade DNS só porque o domínio está registrado lá.** Primeiro confirmar os nameservers públicos atuais e qual painel efetivamente gerencia a zona.

Antes de qualquer troca:
1. Exportar o arquivo BIND da zona DNS ativa.
2. Conferir A/AAAA/CNAME do site e de todos os subdomínios.
3. Copiar integralmente MX, TXT (SPF, DKIM, DMARC e verificações), CAA, SRV e quaisquer outros registros existentes.
4. Identificar o serviço de e-mail e outros serviços vinculados ao domínio.
5. Adicionar a zona à Cloudflare, importar os registros e comparar cada registro, nome, destino, prioridade e TTL.
6. Conferir DNSSEC/DS e certificados antes da alteração.
7. Só depois de uma comparação aprovada, alterar os nameservers na Hostinger.
8. Validar site principal, e-mail, HTTPS, DNSSEC e subdomínios antes de criar o Custom Domain do Worker.
9. Ativar Cloudflare Access no Worker e verificar por teste externo que anônimo é bloqueado e o proprietário autorizado consegue acessar.

Não apagar ou alterar MX/TXT/nameservers por tentativa. A troca dos nameservers afeta a resolução do domínio inteiro; o plano é preservar integralmente os registros e apenas mudar o provedor autoritativo. Esse procedimento é referência histórica para uma eventual migração futura, não uma autorização para executá-la.

## API e estado do painel

O painel privado expõe apenas leituras:
- `GET /api/session`: papel mínimo `owner`, sem propagar e-mail.
- `GET /api/operations` e `GET /api/health`: a cada requisição autenticada consultam o endpoint público `https://wlfsolucoesfiscais.online/radar-status.json` com cache desativado; o snapshot inclui hora de consulta e hora efetiva da última coleta.
- `/radar-status.json`: telemetria sanitizada gerada no build estático a partir de `src/data/radar-status.json`; não contém dados de clientes ou credenciais. O Worker não usa fallback estático antigo quando o endpoint falha.
- `GET /api/health`: integrações ainda desligadas, sem declarar operação ativa.
- `GET /api/agents`: nove registros com estado individual do último ciclo e ledger validado; sem ciclo persistido, estado `registered_not_observed`; nenhum agente tem poder de aprovação ou execução de tarefa de negócio.

Não há mutações de tarefas, aprovação, publicação, envio, pagamentos ou operações fiscais nessa casca inicial. O agente não aprova a própria tarefa.

## WLF-Learn e Radar

A etapa atual do WLF-Learn mede prontidão de rótulos humanos. Não treina modelo nem interfere no classificador do Radar. A revisão humana futura deve guardar rótulo, revisor, data e URL de evidência oficial. Benchmark posterior deve ser offline, temporal, comparado ao baseline determinístico e permanecer em modo sombra.

A integração do Radar começa somente como leitura de metadados públicos mínimos. Não deve carregar corpos completos de notícias, documentos fiscais, CPF/CNPJ, XML, SPED ou dados de clientes.

## Dados, custo e ações

- Não inserir documentos, credenciais ou dados de clientes no repositório, logs, artifacts ou datasets públicos.
- O D1 remoto existente é exclusivo do Worker administrativo de Preview e guarda metadados operacionais não sensíveis; o probe exige 22 migrations e auditoria íntegra. Não adicionar binding em produção nem dados fiscais/pessoais.
- Priorizar ferramentas gratuitas; não ativar créditos, serviços ou planos pagos sem autorização.
- Agentes podem preparar e sugerir. Decisões de risco, aprovação, envio, publicação, DNS, provisionamento e deploy exigem aprovação explícita.

## Critério de sucesso

A Central de Operações privada deve continuar protegida por Access e validar o proprietário em cada requisição, enquanto o site principal permanece público sem expor conteúdo privado. A rota pública `/gestao-wlf/` é apenas informativa; não é nem deve se tornar uma porta de entrada para a Central privada. "Perfeito" significa segurança verificável, rastreabilidade, testes e recuperação — não promessa de ausência absoluta de falhas.
