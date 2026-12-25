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

Na configuração versionada em 25/12/2026:

- `wrangler.toml` define `AI_ENABLED="true"` e o binding `AI` para Cloudflare Workers AI. Define também `GROQ_ENABLED="false"`, mantendo o fallback externo desativado por padrão.
- `ia-proxy/handler.mjs` habilita ou bloqueia `POST /responder-ia` consultando somente `AI_ENABLED`.
- `AI_PUBLIC_ENABLED` é um nome legado e não desliga essa rota.
- O workflow do site injeta `PUBLIC_IA_ENDPOINT` no build, portanto a interface pública pode apresentar o recurso quando essa configuração é usada.
- A requisição exige `consentimento: true`, pergunta dentro do limite e seleção de trechos públicos permitidos. O Worker limita e valida os campos recebidos.
- CORS restringe a origem do navegador, mas **não é autenticação** e não impede chamadas diretas por outros clientes.

O provedor principal definido em `ia-proxy/generation.mjs` é Cloudflare Workers AI. O fallback externo via Groq exige simultaneamente `GROQ_ENABLED="true"` e o secret `GROQ_API_KEY`. A flag versionada em `wrangler.toml` é `false` por padrão; a existência da chave sozinha não habilita o provedor. Quando habilitado, o fallback envia a pergunta e os trechos públicos selecionados ao provedor externo e pode gerar cobrança conforme o plano/uso. Não presumir gratuidade.

**Limite da evidência:** a leitura do repositório não confirma o estado do Worker já publicado, as variáveis efetivas da conta, a presença de `GROQ_API_KEY`, o plano Cloudflare, a franquia disponível ou a existência de cobrança. Portanto, não afirmar que a IA pública está bloqueada, operacional ou com custo zero sem conferir a configuração real.

Até que o proprietário confirme o plano/uso da conta e a ausência de fallback pago:
- não conectar essa rota à WLF AI OS nem a agentes autônomos;
- não enviar dados de clientes, XML, CSV, SPED, credenciais ou documentos;
- manter qualquer uso como ação pontual consentida e revisada;
- se a exigência for bloqueio total, a flag efetiva a revisar é `AI_ENABLED`, em uma alteração separada, testada e aprovada. Não alterar o Worker fiscal como parte da implantação do WLF AI OS.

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
| IA generativa no Assistente Fiscal público | `AI_ENABLED=true` na configuração versionada; plano e estado publicado não verificados. Fallback Groq desativado por padrão (`GROQ_ENABLED=false`); qualquer ativação exige validação de custo e nova autorização. Não aprovada para integração com WLF AI OS |
| IA editorial no Radar agendado | Regras determinísticas por padrão |
| IA editorial no Radar manual | Opt-in por execução |
| Verificação por segundo modelo | Opt-in separado |
| IA generativa para clientes | Não liberada; exige projeto privado, validação de custo e nova aprovação |
| IA nos agentes WLF AI OS | Não conectada; nenhum agente está executando tarefas |

Esta política não equivale a uma certificação jurídica, de segurança, de custo ou de disponibilidade. Ela descreve o código versionado e as condições ainda necessárias para verificar o ambiente real.
