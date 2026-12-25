# WLF AI OS — protocolo WLF-NX inspirado em Neuralese

**Estado:** fase 1 — contrato de mensagens e política de autonomia. Ainda não é um serviço de produção, painel administrativo, banco de dados ou conjunto de agentes em execução.

## 1. O que significa “inspirado em Neuralese” aqui

A WLF usará um protocolo simbólico compacto, tipado e orientado a eventos para a comunicação entre módulos. O nome interno é **WLF-NX (WLF Neural Exchange)**.

Na pesquisa “Translating Neuralese” (ACL 2017), Neuralese descreve mensagens internas aprendidas por agentes de políticas profundas descentralizadas, incluindo vetores recorrentes reais e um canal de comunicação diferenciável. O WLF-NX não reproduz esse mecanismo: é um contrato simbólico e determinístico, legível por pessoas. A inspiração prática é reduzir conversas longas e ambíguas a sinais curtos, campos padronizados, referências e estados verificáveis. Referência: https://aclanthology.org/P17-1022/.

## 2. Unidade de comunicação

Cada mensagem tem:

- protocol, messageId e correlationId: versão, identidade e encadeamento;
- idempotencyKey: evita executar a mesma tarefa duas vezes;
- source e destination: emissor e destinatário autorizados;
- kind e code: tipo e evento/ação padronizados;
- priority e risk: urgência e risco;
- approvalRequired e approvalStatus: trava de aprovação;
- payloadRef: referência a conteúdo controlado, nunca o conteúdo sensível dentro da mensagem;
- evidence: fontes, artefatos e horários de verificação.

O envelope não aceita campos adicionais. Dados de clientes, CPF/CNPJ, XML, SPED, senhas, tokens, prompts completos e documentos não podem ser colocados na mensagem nem no GitHub. Futuro payload privado só poderá ser lido por uma referência autenticada e autorizada.

## 3. Agentes previstos

1. Central — recebe e distribui tarefas; não aprova a própria execução.
2. Fiscal — pesquisa fontes e prepara análises documentadas.
3. Radar — coleta, deduplica e prepara rascunhos a partir de fontes públicas.
4. Comercial — qualifica oportunidades e prepara propostas.
5. Atendimento — prepara checklists e organiza etapas de onboarding.
6. Marketing — prepara conteúdo, calendário e sugestões de SEO.
7. Produto — propõe melhorias e executa testes em ambientes isolados.
8. Financeiro — consolida indicadores; não movimenta dinheiro.
9. Auditoria — verifica evidências, políticas e riscos; pode bloquear, mas não aprovar.

Os oito agentes especializados são módulos, não oito contas ou assinaturas de IA.

## 4. Política de autonomia

| Risco | Exemplos | Comportamento |
|---|---|---|
| R0 — baixo | Monitorar fonte pública, coletar, deduplicar, testar | Automático, com log e idempotência |
| R1 — interno | Preparar rascunho, relatório ou proposta não enviada | Automático dentro do ambiente interno; nunca publicar/enviar |
| R2 — externo | Publicar, enviar proposta ou mensagem a cliente | Fila central e aprovação humana individual |
| R3 — crítico | Acessar documentos de clientes, emitir documento fiscal, alterar dado tributário, pagar, mexer em credencial ou produção | Bloqueado até aprovação humana explícita; evidência obrigatória |

A política está em wlf-ai-os/policy.mjs. Ações desconhecidas, risco rebaixado, evidência insuficiente e aprovações dadas por agentes são bloqueados. A auditoria pode vetar, mas não liberar. A função de política não autentica ninguém: na implantação, a identidade do aprovador deverá ser obtida da sessão autenticada no servidor, nunca de um campo informado pelo navegador.

## 5. Arquitetura-alvo

Fontes públicas, site, Radar e oportunidades
→ WLF-NX Event Envelope
→ Central de Orquestração
→ agentes especializados + política + auditoria
→ fila de aprovação
→ aprovação do responsável
→ executor com idempotência
→ registro de auditoria

O site atual continua público e estático. O painel administrativo deve ser separado e protegido por autenticação. O Worker fiscal atual não será transformado em orquestrador sem revisão de segurança e custo.

## 6. Estratégia de custo

- Fase 1 não chama provedores de IA e não adiciona dependências.
- Fluxos recorrentes começam por regras, scripts e fontes oficiais.
- IA generativa será opcional, limitada por orçamento e ativada por tarefa somente depois de reconciliar a política atual e a configuração real do Worker.
- Não serão introduzidos planos pagos, APIs pagas ou créditos sem autorização explícita.
- O uso de D1/Workers para fila persistente será decidido após validar a conta, quotas Free, retenção, autenticação, backups e localização de dados.

## 7. Pendência de governança encontrada

Há uma divergência concreta entre a política escrita e o código versionado:

- wrangler.toml define AI_ENABLED = "true" e declara o binding AI;
- ia-proxy/handler.mjs usa AI_ENABLED como chave da rota /responder-ia. A rota exige consentimento explícito por consulta, bloqueio de dados pessoais, trechos públicos validados e limitador durável; também exige um binding AI funcional ou a chave opcional GROQ_API_KEY;
- os workflows de verificação e implantação do site injetam PUBLIC_IA_ENDPOINT, e a página do Assistente Fiscal mostra a seção opcional quando esse endpoint está presente;
- docs/politica-uso-ia.md afirma que a rota pública está bloqueada por AI_PUBLIC_ENABLED=false, mas wrangler.toml documenta que AI_PUBLIC_ENABLED é um nome antigo e não controla este Worker.

Portanto, a política escrita está desatualizada: o código/configuração versionados permitem a rota generativa pública sob consentimento e controles. Isso não comprova que a rota esteja operacional no ambiente publicado, nem revela o plano, os segredos ou os limites efetivos da conta Cloudflare. Como a regra do projeto é usar somente recursos gratuitos, nenhum agente WLF-NX será conectado a essa rota até conferir o plano e uso real da conta, remover qualquer possibilidade de fallback pago e alinhar a política com a configuração. Não alterar a configuração de produção como parte desta fase.

## 8. Próximas etapas — ainda não executadas

1. Conferir plano, limites e segredos do Worker; manter qualquer fallback pago desativado.
2. Alinhar política, código, interface e configuração do Assistente Fiscal, com aprovação antes de qualquer deploy.
3. Criar o serviço privado da Central e o armazenamento mínimo de eventos/aprovações.
4. Criar autenticação, papéis e trilha de auditoria antes de armazenar qualquer dado pessoal.
5. Integrar primeiro o Radar, reaproveitando coleta e travas existentes.
6. Integrar comercial com dados mínimos e propostas que nunca saem sem aprovação.
7. Construir o painel separado de aprovações e rodar testes de abuso, duplicidade, expiração, falha de provedor e recuperação.

**Critério de conclusão da fase 1:** contrato versionado, política fail-closed e testes automatizados. Nenhuma publicação, mensagem a cliente, operação fiscal, pagamento, deploy de produção ou ativação de IA generativa ocorre nesta fase.