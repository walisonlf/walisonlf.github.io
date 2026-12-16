# Etapa 5 — Conversão, SEO e UX

**Data de referência:** 16/12/2026  
**Escopo:** fechamento da jornada conteúdo → ferramenta → diagnóstico → WhatsApp → plano, com ajustes de SEO/UX, QA desktop/mobile e preservação de preços, escopos, privacidade e conteúdo.

## Entregas

### 1. WhatsApp contextual por origem
- `src/config/whatsapp.ts` ganhou `mensagensPorFerramenta` com **14 mensagens próprias** (uma por ferramenta), além de `mensagemCentral`, `mensagemCasoPratico` e `mensagemGuia`.
- `mensagemFerramenta(nome, slug)` mantém compatibilidade com o texto anterior quando não há slug.
- `src/lib/whatsapp.ts`: `urlWhatsAppFerramenta` repassa o slug para escolher a mensagem específica.
- `CTAWhatsApp.astro` e `CTABand.astro` aceitam a prop opcional `mensagem`; quando ausente, continuam usando o contexto existente.
- Todos os textos seguem o tom prudente, sem promessa de economia ou resultado, e preservam o número e os contextos comerciais já configurados.

### 2. Continuidade entre ferramentas e conteúdo
- Novo `src/config/relacionados-ferramenta.ts` com **3 links internos revisados para cada uma das 14 ferramentas** (Central, casos demonstrativos, guias, hubs, calendário, segmentos, planos e assistente).
- `FerramentaLayout.astro` renderiza o bloco "Continue a leitura" após o resultado, com cards `.ferramenta-relacionado-card` e marcação `no-print`.
- `gerador-relatorio.astro`, que usa `BaseLayout`, recebeu o mesmo bloco de continuidade e passou a iniciar o link de WhatsApp com a mensagem contextual da ferramenta antes da geração do relatório.

### 3. Central, casos, guias e planos
- **Central (hub + 6 departamentos):** links no hero para o Assistente Fiscal e para o catálogo de ferramentas; cada departamento linka o Assistente com `?q=`, aponta para planos e usa CTA de WhatsApp com o nome do departamento e a ferramenta recomendada.
- **Casos demonstrativos (índice + 7 casos):** links no hero; cada caso exibe o departamento relacionado (quando existir), um card do Assistente Fiscal com `?q=` e CTA de WhatsApp citando o tema do caso fictício.
- **Guias (3):** card lateral "Dúvida sobre este guia?" abrindo o Assistente com `?q=`; CTA lateral e faixa final com mensagem contextual do guia.
- **Serviços e planos:** novos links no hero (checklist de prontidão e assistente) e seção "Antes de contratar" com três ferramentas gratuitas (diagnóstico guiado, organizador de documentos e assistente fiscal). Preços e escopos permanecem: **R$ 990**, **R$ 2.200** e **a partir de R$ 3.900**.

### 4. SEO técnico e correções de UX
- `tituloSeo` adicionado aos 7 casos demonstrativos (36–41 caracteres), usado no `<title>` das páginas de caso.
- Títulos da Central reduzidos para `Central Fiscal: {departamento}` (≤ 65 caracteres com o sufixo do site).
- Descrições das páginas índice da Central e de casos demonstrativos encurtadas para ≤ 165 caracteres.
- `src/config/ferramentas.ts` centraliza `iconeGlifo`, corrigindo os ícones das ferramentas na home, no catálogo e no layout (antes alguns nomes simbólicos não existiam em `Icon.astro`).
- `src/styles/paginas.css`: `.source-list` passou a usar `grid-template-columns: minmax(0, 1fr)`, `min-width: 0` e `overflow-wrap: anywhere`, corrigindo overflow horizontal em 390 px causado por URLs longas nas listas de fontes oficiais.

## Arquivos novos e alterados
- **Novos:** `src/config/relacionados-ferramentas.ts`, `tests/conversao-seo.test.ts`, este documento.
- **Alterados:** `src/config/whatsapp.ts`, `src/config/ferramentas.ts`, `src/lib/whatsapp.ts`, `src/components/CTAWhatsApp.astro`, `src/components/CTABand.astro`, `src/layouts/FerramentaLayout.astro`, `src/styles/paginas.css`, `src/data/casos-praticos.ts`, `src/pages/index.astro`, `src/pages/ferramentas/index.astro`, `src/pages/ferramentas/gerador-relatorio.astro`, `src/pages/central-inteligencia-fiscal/index.astro`, `src/pages/central-inteligencia-fiscal/[departamento].astro`, `src/pages/casos-praticos/index.astro`, `src/pages/casos-praticos/[slug].astro`, `src/pages/guias/[slug].astro`, `src/pages/servicos-e-planos.astro`.

## Validação

### Testes automatizados
- `tests/conversao-seo.test.ts` (6 testes): mensagem própria para cada uma das 14 ferramentas sem termos proibidos; mensagens de Central, caso e guia com contexto correto; preservação dos contextos comerciais e dos três preços; links internos relacionados (2–3 por ferramenta, sem duplicidade); títulos SEO dos casos únicos e dentro do limite.
- `npm run verify` verde:
  - `astro check`: **0 erros, 0 avisos, 0 dicas** (157 arquivos).
  - Testes: **165/165** aprovados (`node --test`).
  - Build: **130 páginas**.
  - `check:links`: **5.460 referências internas** verificadas.
  - `check:seo`: **0 avisos** em 130 páginas (127 indexáveis, 3 noindex).

### QA de navegador (Playwright/Edge)
- Servidor local do build em `http://127.0.0.1:4327`, executado em **desktop 1366 px** e **mobile 390 px**.
- Verificações aprovadas, com `falhas: []` e `erros: []` no console:
  - Home, catálogo (14 cards), todas as 14 ferramentas: `title` entre 20 e 65 caracteres, link `wa.me` com mensagem contextual específica, bloco de 2–3 links relacionados, controle de impressão presente e sem overflow.
  - 6 departamentos da Central: `title` e `description` dentro do limite, CTA de WhatsApp citando o departamento e a ferramenta, link para o Assistente com `?q=`, sem overflow.
  - 7 casos demonstrativos: título/descrição dentro dos limites, CTA citando caso fictício, link para o Assistente e para a Central, sem overflow.
  - 3 guias: link ao Assistente com `?q=` e CTA contextual.
  - Serviços e planos: preços R$ 990, R$ 2.200 e R$ 3.900 preservados; 3 cards em `#ferramentas-apoio`; link ao Assistente no hero.
  - Abertura real do Assistente a partir de um departamento (`TI e ERP`) e de um caso (`Revisão de ICMS-ST`): resultado local exibido com o trecho esperado.
  - Mobile 390 px sem overflow em home, catálogo, ferramenta, assistente, Central, departamento, casos, caso, guia e planos; um único `h1` por página.
  - Assistente permanece no modo local, sem painel de IA sem endpoint, com resposta fundamentada para "O que é o IBS?".

## Pendências e observações
- Validação em produção deve ser repetida após o deploy em `https://wlfsolucoesfiscais.online`.
- GSC/GA continuam pendentes de IDs reais; nenhum identificador foi inventado.
- O modo IA assistida do Assistente segue dependente de hospedagem serverless e segredo próprios aprovados; não foi ativado nesta etapa.
- A revisão técnica editorial dos materiais da Central, casos, guias e ferramentas por Walison Leopoldino Ferreira permanece recomendada antes de tratar o conteúdo como orientação definitiva.
