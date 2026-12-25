# Integração do WLF AI OS ao site principal

## Estado verificado

- Domínio público: `https://wlfsolucoesfiscais.online`.
- O site é Astro com `output: 'static'` e publicação pelo GitHub Pages.
- O fluxo de publicação constrói e publica após integração na branch `main`.
- `/gestao-wlf/` é uma página informativa estática, `noindex`, sem autenticação. O próprio conteúdo avisa que GitHub Pages não protege uma área administrativa.
- O painel atual não é uma sessão administrativa e não deve receber comandos, aprovações, dados privados ou dados de clientes.
- O Assistente Fiscal existente é outro Worker; não confundir suas rotas públicas consentidas com o plano administrativo do WLF AI OS.

## Decisão arquitetural

A integração deve ter duas superfícies, com contratos e permissões diferentes.

### 1. Site público

O domínio principal continua servindo páginas estáticas, ferramentas locais, conteúdo público e Radar Tributário.

Pode exibir apenas:
- notícias e materiais aprovados para publicação;
- métricas agregadas e não confidenciais;
- status operacional público, com data e fonte;
- recursos do Assistente Fiscal que já passem pelo fluxo de consentimento e política vigente.

Nunca deve incluir:
- fila de tarefas privadas;
- decisão ou identidade de aprovador;
- referências internas de payload;
- eventos de auditoria privados;
- chaves, tokens, sessões ou configuração interna;
- dados de clientes, documentos fiscais ou rascunhos não aprovados.

### 2. Plano de controle privado

O WLF AI OS, a fila de aprovação e o WLF-Learn devem ficar atrás de um backend autenticado, separado do build estático. O destino proposto é um Worker próprio, com host privado dedicado (por exemplo, `gestao.wlfsolucoesfiscais.online`), somente depois de confirmar DNS, zona Cloudflare e aplicação Access. O hostname ainda não foi configurado.

Fluxo:

```text
Navegador do proprietário
  -> Cloudflare Access protegendo o Worker inteiro
  -> WLF AI OS Admin Worker (wrangler.wlf-ai-os.toml)
  -> verificação server-side ctx.access.getIdentity()
  -> allowlist WLF_OWNER_EMAIL
  -> WLF-NX / políticas determinísticas
  -> fila + auditoria
  -> D1 somente com metadados operacionais permitidos
```

O Worker administrativo tem configuração separada do Worker do Assistente Fiscal. Seu arquivo `wrangler.wlf-ai-os.toml` mantém `workers_dev = false`, não define rota/hostname e não provisiona D1. Antes de qualquer publicação, Cloudflare Access precisa proteger o Worker e o domínio privado deve ser configurado.

A interface usa Workers Static Assets e `run_worker_first = true`; dessa forma o código do Worker verifica a identidade antes de devolver HTML, CSS ou JavaScript. O próprio código volta a verificar identidade e allowlist em toda requisição. A interface não é autoridade de segurança.

A primeira casca administrativa expõe apenas `GET /api/session` e `GET /api/health`; não oferece mutações, aprovação, publicação nem ações externas. A sessão retorna o papel mínimo `owner`, sem propagar e-mail.

## Integração do Radar e do WLF-Learn

1. O Radar envia ao plano privado apenas referências e metadados públicos mínimos, em modo somente leitura.
2. A revisão humana registra rótulo, revisor, data e evidência oficial.
3. WLF-Learn prepara dataset e benchmark offline, com divisão temporal e métricas por classe.
4. Predições futuras ficam em modo sombra e são comparadas ao classificador determinístico.
5. O Radar público não muda categoria, relevância ou publicação por causa de predição de ML sem validação específica e aprovação humana.

A primeira etapa WLF-Learn é uma ferramenta de prontidão. Ela ainda não treina modelos e não está conectada ao frontend público.

## Privacidade, residência e custo

- Não enviar CPF/CNPJ, XML, SPED, documentos, segredos ou conteúdo de clientes para GitHub, Workers AI, Hugging Face Spaces ou serviços de terceiros.
- D1, se usado, começa apenas com metadados operacionais não sensíveis. Não declarar residência de dados no Brasil sem comprovação da oferta/região e avaliação jurídica.
- Priorizar ferramentas gratuitas já disponíveis. Não ativar plano pago, provedor de inferência hospedada ou créditos pagos sem autorização explícita.
- Não gravar conteúdo sensível em logs, artifacts, issues ou commits.
- A camada pública só recebe saídas sanitizadas e aprovadas.

## Portões obrigatórios antes de produção

1. Confirmar DNS, zona Cloudflare e hostname administrativo.
2. Criar aplicação Cloudflare Access para o Worker inteiro, com política Allow restrita à identidade do proprietário.
3. Configurar `WLF_OWNER_EMAIL` como valor server-side não versionado e validar identidade e allowlist; testar ausência, expiração, identidade errada e Access indisponível em fail-closed.
4. Validar migrações e adaptadores D1 com Wrangler/D1 local, incluindo concorrência, idempotência e rollback.
5. Fazer testes de segurança, privacidade, acessibilidade e recuperação.
6. Executar CI completo e revisar o diff.
7. Obter aprovação explícita antes de merge, deploy, DNS, provisionamento ou mudança no Worker existente.

## Critério de sucesso

O sistema estará pronto quando tarefas, revisões e aprovações funcionarem em painel privado autenticado; o site principal continuar público e estático; o Radar receber apenas resultados autorizados; e os testes demonstrarem que nenhum agente pode elevar risco, aprovar tarefa ou publicar por conta própria.

"Perfeito" aqui significa comportamento previsível, segurança testada, evidência rastreável e recuperação clara — não ausência absoluta de falhas.
