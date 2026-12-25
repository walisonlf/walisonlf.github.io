# ADR 0004 — Observabilidade somente leitura do WLF AI OS

- **Status:** Aceito (efetivo a partir do merge do PR #318). A aceitação não produz efeito antes de a decisão e seu conteúdo serem incorporados à `main`.
- **Data:** 2026-12-25
- **Decisores:** responsável pela WLF, com condução técnica delegada.
- **Escopo:** painel administrativo privado, diagnóstico operacional e catálogo de agentes.

## Contexto

O WLF AI OS já expõe endpoints autenticados de leitura para saúde declarada do Worker e registro determinístico de agentes. Sem uma apresentação no painel, o operador precisa interpretar respostas técnicas separadas e pode confundir um módulo registrado com um módulo ativo. A camada de observabilidade deve tornar explícitos os estados conhecidos, desconhecidos e não provisionados sem ampliar permissões ou ativar execução.

## Alternativas consideradas

### A. Não apresentar diagnóstico no painel

- **Vantagens:** nenhuma superfície adicional na interface.
- **Desvantagens:** estado interno permanece pouco visível; indicadores existentes podem não ser consultados pelo operador.

### B. Integrar telemetria persistente e serviços externos

- **Vantagens:** histórico, alertas e métricas de longo prazo.
- **Desvantagens:** adiciona armazenamento, dados operacionais, dependências, possíveis custos e novas questões de privacidade e retenção. É desproporcional para a etapa atual.

### C. Painel read-only usando endpoints autenticados existentes — escolhida

- **Vantagens:** melhora a compreensão do estado declarado sem novos serviços, banco remoto, credenciais ou permissões de escrita.
- **Desvantagens:** não fornece histórico, uptime contínuo, métricas de desempenho ou prova independente de disponibilidade.

## Decisão

1. Consumir apenas `GET /api/health` e `GET /api/agents`, no mesmo origin do Worker administrativo protegido pelo Cloudflare Access.
2. Exibir a saúde declarada do Worker, fila, D1, Radar, modelo, ações externas, contagem/estado de agentes e capacidade declarada de aprovação.
3. Renderizar os campos textuais com APIs DOM seguras (`textContent`); não usar `innerHTML`, persistência local ou endpoints externos.
4. Tratar falha de rede, schema desconhecido ou campo não reconhecido como **não verificado**, nunca como saudável.
5. Preservar os agentes como `registered_not_running`; a visualização não inicia tarefas, aprova decisões nem altera políticas.
6. Verificar na CI que `wlf-ai-os/ui.mjs` foi gerado dos arquivos-fonte em `wlf-ai-os/admin/` por `npm run wlf-ai-os:build-ui`, usando `npm run wlf-ai-os:check-ui` como gate.

## Consequências

### Positivas

- O operador passa a ver estados declarados no mesmo painel privado.
- Estados desconhecidos são visíveis e não são apresentados como sucesso.
- Não há novos pacotes, APIs, serviços hospedados, custos recorrentes, D1 remoto ou coleta externa.
- O catálogo de agentes fica coerente com a distinção entre registro e execução.

### Negativas e limitações aceitas

- Os indicadores são uma fotografia da resposta do Worker no momento da consulta.
- Não existe histórico, série temporal, alerta proativo, monitoramento externo ou teste contínuo de disponibilidade.
- Os estados vêm do próprio Worker e não constituem atestação independente.
- Falha de conectividade torna o diagnóstico indisponível, sem inferir se a infraestrutura está saudável ou comprometida.

## Segurança e privacidade

- O Worker continua autenticando o proprietário antes de responder a qualquer rota.
- As chamadas são same-origin, GET, com credenciais da sessão e `cache: no-store`.
- A interface não envia payloads, dados de clientes, documentos fiscais, CPF/CNPJ, XML, SPED, tokens ou segredos.
- Valores da resposta são tratados como texto; não são interpretados como HTML.
- Não são criadas rotas de mutação, executores, permissões de aprovação ou integrações externas.

## Fora do escopo

Telemetria persistente, D1 remoto, logs externos, métricas de infraestrutura, notificações, execução automática, filas ativas, aprovação, automações comerciais/fiscais, deploy, DNS e alterações em Access.

## Revisão e reversão

Reavaliar quando houver necessidade comprovada de histórico, alertas ou medição externa de disponibilidade. Qualquer ampliação deve ter avaliação própria de custo, retenção, dados, permissões e reversão.

Para reverter esta etapa, reverter o commit da interface e documentação; regenerar `ui.mjs` com `npm run wlf-ai-os:build-ui` e validar `npm run wlf-ai-os:check-ui`, os testes e o CI. Nenhuma infraestrutura remota precisa ser removida.

## Referências

- [Arquitetura WLF-NX](../wlf-ai-os-neuralese.md)
- [Especificação de observabilidade](../wlf-ai-os-observability.md)
- [ADR 0003 — adoção seletiva de práticas ECC](0003-adocao-seletiva-ecc.md)
