# Pesquisa Tributária WLF e módulos de análise

**Rota pública:** `/ferramentas/assistente-fiscal`

## Produto

A Pesquisa Tributária WLF é um assistente próprio de inteligência fiscal, baseado em conteúdo versionado, regras determinísticas, fontes rastreáveis e ferramentas de análise local. Não utiliza modelo generativo, API de IA ou serviço de geração de pareceres.

A consulta rápida pesquisa a base WLF no navegador. Quando o usuário autoriza expressamente, uma ação separada pode enviar somente a pergunta atual (até 400 caracteres) ao Worker para localizar fontes públicas. A pesquisa externa retorna links e excertos; não redige conclusão fiscal.

## Recursos disponíveis

- Busca local na base WLF com pontuação, correspondência de termos, trechos e referências.
- Recusa explícita quando a base não apresenta evidência suficiente.
- Conteúdo de Reforma Tributária, legislação, guias, glossário, Central Fiscal e Radar.
- Leitura estrutural local de XML de NF-e modelo 55, com rejeição de DTD/ENTITY e minimização dos dados exibidos.
- Leitura e conferência local de CSV e arquivos SPED, sem envio de arquivos.
- Conferências de cadastro e códigos fiscais, cálculos, margem e split payment.
- Diagnóstico guiado, calendário, obrigações, riscos, relatório executivo e workspace por etapas.
- Pesquisa pública opcional, consentida por consulta e limitada a fontes permitidas.

## Privacidade

| Operação | Processamento |
|---|---|
| Busca na base WLF | Local, no navegador |
| XML de NF-e | Local, no navegador |
| CSV e SPED | Local, no navegador |
| Cálculos e diagnósticos | Local, no navegador |
| Pesquisa pública | Envia somente a pergunta atual, após autorização explícita |

A pesquisa pública não aceita histórico, documentos, XML, CSV, SPED ou campos extras. O Worker recusa consultas com dados pessoais reconhecíveis. A disponibilidade e a política de retenção do índice de busca e dos sites de destino não são controladas pela WLF.

## Arquitetura

- `src/lib/assistente-fiscal.ts`: normalização, busca local, pontuação, recusa e sanitização.
- `src/lib/assistente-base.ts`: montagem da base WLF com conteúdo próprio e publicações do Radar.
- `src/lib/assistente/*.ts`: módulos puros para intenção, atividades, coleta, fontes, riscos, XML, cadastro, cálculos, diagnóstico, calendário, obrigações, Reforma, relatórios, workspace e governança de fontes.
- `src/lib/nfe-xml.ts`: leitura estrutural local de NF-e modelo 55.
- `src/scripts/assistente-fiscal.ts`: controlador da interface, pesquisa externa consentida, renderização e ferramentas locais.
- `src/pages/ferramentas/assistente-fiscal.astro`: página e componentes do Assistente.
- `ia-proxy/handler.mjs`: Worker exclusivo de pesquisa pública.
- `ia-proxy/search.mjs`: planejamento da pesquisa, allowlist e recuperação de fontes.
- `ia-proxy/rate-limiter.mjs`: limitador persistente para pesquisa.
- `wrangler.toml`: configuração sem binding de modelo ou credenciais de inferência.

## Fontes e tabelas

As tabelas de NCM e classificação tributária são versionadas no repositório com origem, versão, data, hash e limitações descritas na página Fontes e Tabelas. A verificação de integridade é executada pelo comando `npm run tabelas:verificar`.

A presença de um código em uma tabela não determina, isoladamente, o tratamento fiscal de uma operação. É necessário validar contexto, vigência, UF, regime e legislação aplicável.

## Validação

Os testes automatizados cobrem busca local, recusa, módulos, XML, CSV, SPED, cálculos, fontes, governança e privacidade. O workflow do Worker também executa smoke de produção para conferir páginas públicas, pesquisa autorizada, CORS, rate limit e ausência das rotas generativas antigas.

Comandos úteis:

```bash
npm run check
npm run test
npm run tabelas:verificar
npm run build
node tests/worker-privacy-smoke.mjs
```

A aprovação do build não substitui validação humana de legislação, vigência e aplicação ao caso concreto.
