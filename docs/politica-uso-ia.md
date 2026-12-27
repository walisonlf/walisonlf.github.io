# Política de uso de IA na WLF

- **Revisão:** 25/12/2026
- **Responsável:** Walison Leopoldino Ferreira

## Decisão de produto

A IA é um recurso auxiliar, delimitado por tarefa, com fontes rastreáveis, indicação de incerteza e revisão humana. Não é autoridade fiscal, não aprova ações, não executa tarefas críticas e não substitui regras determinísticas ou a fonte oficial.

A política de custo da WLF é usar somente recursos gratuitos e previamente verificados. Uma configuração no repositório, por si só, não comprova que a conta do provedor esteja no plano Free, que exista franquia disponível ou que não haja uma chave de fallback que gere cobrança.

## Onde a IA pode atuar

### 1. Busca e pesquisa tributária

- A busca na base WLF é determinística e roda no navegador.
- A pesquisa pública externa é separada da IA generativa, depende de consentimento específico por consulta e envia somente o texto da pergunta.
- A pesquisa externa não chama modelo generativo.

### 2. Assistente Fiscal público — estado técnico que precisa ser respeitado

A documentação anterior dizia que a rota generativa pública estava bloqueada por `AI_PUBLIC_ENABLED=false`. Essa afirmação estava incorreta: **o Worker não consulta essa variável**.

Na configuração versionada desta entrega:

- wrangler.toml define AI_ENABLED="false", GROQ_ENABLED="false" e MODEL_ROUTER_ENABLED="false".
- O binding Cloudflare Workers AI continua declarado por compatibilidade, mas o handler não o chama.
- O Worker expõe GET /model-router/status, read-only, com flags efetivas, contagem de provedores e métricas agregadas; não expõe segredos nem identificadores de clientes.
- POST /responder-ia está desativado. Mesmo que apenas AI_ENABLED seja alterado no painel, o roteador tem catálogo e allowlist vazios e não executa inferência.
- A interface pública não oferece botão de geração enquanto nenhum provedor estiver autorizado. O painel consulta o estado real do Worker e informa quando não consegue verificá-lo.
- A busca local e a pesquisa pública consentida permanecem independentes da inferência.

O Model Router só seleciona adaptadores explicitamente autorizados, habilitados, listados e verificados como gratuitos, com custo unitário conhecido igual a zero, capacidade compatível, qualidade/confiabilidade mínimas e quotas suficientes. A política de custo máximo é fixada em zero. O fallback é a consulta local às fontes públicas selecionadas; ele não finge que uma resposta de IA foi gerada.

**Limite da evidência:** o repositório versionado não comprova por si só o estado do Worker publicado. O endpoint de status precisa ser consultado após a publicação para confirmar flags efetivas. Logs e métricas são contadores voláteis em memória, sem prompt, resposta, PII, segredo ou request ID.
### 3. Radar Tributário — apoio editorial interno

A IA pode preparar rascunhos de resumo, classificação contextual e possíveis impactos a partir de publicações públicas coletadas. Ela não cria norma, não confirma vigência, não determina obrigação e não substitui a fonte oficial.

- Coletas agendadas: regras determinísticas, sem receber a chave de IA.
- Execução manual: geração por IA somente quando o operador marcar explicitamente `usar_ia`.
- Verificação por segundo modelo: desligada por padrão e exige marcação separada em `verificar_ia`.
- Saídas de IA permanecem rascunhos; itens não verificados são identificados como tal.
- O Radar propõe mudanças por Pull Request e aplica sua trava de qualidade; a revisão humana continua necessária quando a trava não libera a publicação automática.
- Se a IA falhar, exceder o tempo ou retornar conteúdo inválido, o sistema usa o classificador determinístico e registra a limitação; não transforma fallback em confirmação legal.

### 4. Ferramentas fiscais e cálculos

Cálculos, validações de XML/CSV/SPED, conferência de NCM/cClassTrib, regras de consistência e memória de cálculo permanecem determinísticos. Uma futura IA poderá explicar resultados já calculados, mas não poderá substituir fórmulas, alterar premissas ou inventar alíquotas.

### 5. Futuro ambiente privado e WLF AI OS

Uma eventual IA privada para clientes só será considerada depois de existir autenticação, isolamento de dados por empresa, controle de acesso, política de retenção, orçamento de uso, proteção contra prompt injection, trilha de auditoria e testes de segurança.

Os agentes lógicos da WLF AI OS ainda não estão em execução e não chamam o Worker público de IA. O WLF-NX, a política determinística e a aprovação humana precedem qualquer integração de modelo. Nenhum modelo pode alterar risco, permissão, aprovação ou decisão fiscal.

## Dados e limites

- Arquivos XML, CSV e SPED continuam sendo processados localmente no navegador; não são enviados à IA pelo fluxo local.
- Segredos de provedores ficam somente no ambiente de execução do GitHub Actions ou no backend, nunca no navegador ou repositório.
- Não se promete uso ilimitado, gratuito ou sem retenção por parte dos provedores.
- Não utilizar fallback de inferência paga nem contratar créditos/planos sem autorização explícita.
- Nenhum resumo ou interpretação de IA deve ser apresentado como texto oficial.
- A ausência de resultado não prova ausência de obrigação.
- Toda conclusão tributária aplicável a um caso concreto exige conferência da norma completa e validação do responsável fiscal.
- Consentimento de uso não substitui autenticação, autorização, avaliação de custo ou análise de privacidade.

## Estado de liberação

| Recurso | Estado |
|---|---|
| Busca determinística local | Ativo |
| Pesquisa pública consentida | Habilitada na configuração versionada; estado do Worker publicado não verificado nesta revisão |
| IA generativa no Assistente Fiscal público | Bloqueada (`AI_ENABLED=false`, `MODEL_ROUTER_ENABLED=false`, catálogo/allowlist vazios). O status efetivo é consultável em `GET /model-router/status`. |
| IA editorial no Radar agendado | Regras determinísticas por padrão |
| IA editorial no Radar manual | Opt-in por execução |
| Verificação por segundo modelo | Opt-in separado |
| IA generativa para clientes | Não liberada; exige projeto privado, validação de custo e nova aprovação |
| IA nos agentes WLF AI OS | Não conectada; nenhum agente está executando tarefas |

Esta política não equivale a uma certificação jurídica, de segurança, de custo ou de disponibilidade. Ela descreve o código versionado e as condições ainda necessárias para verificar o ambiente real.
