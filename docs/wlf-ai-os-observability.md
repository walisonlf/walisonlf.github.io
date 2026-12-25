# WLF AI OS — observabilidade inicial

**Estado:** proposta implementada nesta branch, sujeita à revisão e CI do PR. A camada é somente leitura; não representa monitoramento contínuo nem saúde certificada da infraestrutura.

## Fontes consultadas

A interface usa exclusivamente endpoints same-origin do Worker administrativo:

| Endpoint | Informação |
|---|---|
| `GET /api/health` | estado declarado da casca do Worker, fila, D1, Radar, modelo, ações externas e capacidades agregadas dos agentes |
| `GET /api/agents` | catálogo determinístico, finalidade, permissão declarada e estado dos agentes |

O Worker continua exigindo identidade do Cloudflare Access e correspondência com o secret server-side do proprietário antes de responder ao painel ou às APIs.

## Semântica dos estados

- **Pronto/estrutura:** significa apenas que o Worker respondeu com o estado `shell_ready`.
- **Não conectado/não provisionado/desativado:** reflete os valores declarados pela configuração atual. Não garante que uma dependência externa esteja saudável.
- **Registrado, não executando:** o agente existe no catálogo; não é processo ativo, serviço em execução ou executor.
- **Permissão de aprovação:** é uma capacidade declarada pelo registro. Nenhum agente pode aprovar uma decisão no desenho atual.
- **Desconhecido/não verificado:** usado quando a consulta falha, o schema é inválido ou aparece um valor que a interface não reconhece.

Falha de consulta nunca é apresentada como sucesso. O painel evita transformar ausência de resposta em estado saudável.

## Segurança de renderização

A interface consulta com `GET`, `credentials: same-origin` e `cache: no-store`. Valores recebidos são validados quanto ao tipo e renderizados por `textContent` e elementos DOM criados explicitamente. Não há `innerHTML`, gravação em `localStorage`/`sessionStorage`, cookies manipulados pelo JavaScript ou chamada a serviços externos.

Os dados continuam limitados a metadados operacionais. Não inclua CPF/CNPJ, XML, SPED, documentos fiscais, dados pessoais de clientes, segredos ou credenciais.

## O que não existe nesta etapa

- Histórico de saúde ou séries temporais.
- Uptime monitorado externamente, alertas proativos ou telemetria persistente.
- D1 remoto, serviço de logs, painel de métricas externo ou API adicional.
- Execução de agentes, mutações, tarefas, mensagens, publicações ou operações fiscais.
- Qualquer mudança no Worker do Assistente Fiscal, DNS, Cloudflare Access ou produção.

## Validação

- `npm run wlf-ai-os:check-ui`: confirma que o bundle servido pelo Worker é exatamente o resultado dos arquivos em `wlf-ai-os/admin/`.
- `npm run test`: verifica APIs protegidas e regressões da interface de diagnóstico.
- `npm run verify`: verificação canônica do site.
- A CI de PR executa também smokes D1/Worker/Access e dry-runs aplicáveis; nenhum deles publica ou provisiona recursos remotos.

## Limitações

O endpoint `/api/health` é declarativo e não mede disponibilidade do D1 remoto, Radar ou provedor de IA, que permanecem não conectados/desativados. O endpoint `/api/agents` reflete o catálogo compilado, não um runtime de agentes. O painel é uma visualização de estado no instante da leitura, não uma auditoria externa nem garantia de segurança operacional.
