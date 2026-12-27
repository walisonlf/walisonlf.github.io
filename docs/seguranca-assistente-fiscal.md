# Segurança e privacidade da Pesquisa Tributária WLF

**Revisão:** 27/12/2026  
**Estado do código:** busca local, pesquisa pública consentida e Model Router fail-closed; nenhum provedor generativo está registrado no código desta entrega.

**Estado de produção:** requer executar o workflow manual deploy-worker.yml e confirmar GET /model-router/status. Até essa confirmação, não presumir que o Worker publicado já recebeu estas flags.

## Dados processados

| Recurso | Onde ocorre | Dados enviados |
|---|---|---|
| Busca na base WLF | Navegador | Nenhum |
| XML de NF-e, CSV e SPED | Navegador | Nenhum |
| Cálculos e diagnósticos | Navegador | Nenhum |
| Pesquisa pública opcional | Worker WLF e fontes permitidas | Somente a pergunta atual, até 400 caracteres, após consentimento |
| Inferência generativa | Desativada | Nenhuma pergunta ou trecho é enviado a modelo |

A página pública não exibe ação de geração. O painel do Model Router consulta GET /model-router/status e só declara o estado seguro quando recebe as flags efetivas e a contagem de provedores do Worker. Se a consulta falhar ou os dados divergirem da política, a interface informa que o estado não foi verificado.

## Model Router

O contrato universal WLF-MODEL/1.0 é a fronteira dos adaptadores. O roteador WLF-ROUTER/1.0 seleciona somente adaptadores que atendam simultaneamente a:

- allowlist de IDs e autorização explícita;
- habilitação explícita e adaptador válido;
- capacidade exigida pela tarefa;
- pontuação mínima de qualidade e confiabilidade;
- custo unitário conhecido igual a zero e franquia gratuita verificada;
- limites de entrada/saída e quota diária suficientes.

O teto de custo do roteador é fixado em zero. O fallback é honesto: fontes públicas locais e indicação de que nenhuma inferência foi executada. O roteador nunca inventa uma resposta nem trata uma fixture de teste como provedor real.

O teto diário em memória é apenas defesa adicional; antes de ativar provedor, o host deverá fornecer budgetStore durável e atômico para coordenar quotas entre isolates. Nesta implantação, o Worker instancia o roteador com catálogo e allowlist vazios e sem budgetStore. AI_ENABLED=false, GROQ_ENABLED=false e MODEL_ROUTER_ENABLED=false. O binding legado Workers AI permanece declarado por compatibilidade, mas não é chamado. A rota POST /responder-ia está bloqueada; mesmo alterar somente AI_ENABLED não cria adaptador nem autoriza provedor.

## Métricas e privacidade

O endpoint read-only /model-router/status retorna protocolo, data/hora, flags efetivas, teto de custo, contagem de provedores e contadores agregados. As métricas em memória não guardam prompts, respostas, request IDs, nomes de provedores, tokens por usuário, PII, IPs ou segredos. Contadores voláteis podem reiniciar com o isolate do Worker; não são auditoria durável nem medição de faturamento.

A pesquisa pública permanece independente, exige consentimento específico, limita a pergunta a 400 caracteres, rejeita identificadores pessoais reconhecíveis e só retorna fontes HTTPS permitidas. CORS não é autenticação. O IP usado no rate limit é transformado em hash; o endereço em claro não é persistido pelo código do Worker.

## Controles operacionais

- wrangler.toml: AI_ENABLED=false, GROQ_ENABLED=false, MODEL_ROUTER_ENABLED=false e MODEL_ROUTER_MAX_COST_MICROS=0.
- Catálogo/allowlist de produção: vazios.
- Nenhuma chave nova, segredo, SDK, cliente HTTP ou chamada de inferência foi adicionada.
- Nenhum provedor externo é tentado como fallback.
- A pesquisa pública usa o rate limiter existente; status é GET read-only.
- O smoke público verifica o endpoint de status e não chama a rota de inferência.

## Reativação futura

A ativação de qualquer provedor exige uma mudança separada: conferir preço e franquia atuais, comprovar custo unitário zero, definir quotas, registrar adaptador revisado, autorizar explicitamente seu ID, atualizar os testes e o painel e obter nova autorização do responsável. Não presumir que um plano ou uma franquia permaneça gratuito.

## Validação

Executar npm run check, npm run test, npm run tabelas:verificar, npm run build e node tests/worker-privacy-smoke.mjs. O deploy do site e o deploy manual do Worker são independentes; ambos devem ser acompanhados e o estado final confirmado pelo endpoint de produção.
