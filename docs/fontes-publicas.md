# Fontes públicas consultadas — status de verificação

Verificação e ampliação de canais em 24/12/2026, custo zero, sem API paga e sem
dado pessoal. Escopo estrito: só fontes que servem diretamente à
inteligência fiscal, à Reforma Tributária, às obrigações, ao ERP fiscal ou
à consultoria fiscal; coleta automática sempre filtrada por termo fiscal. A lista pública fica em `/fontes-consultadas/`; a configuração
do coletor fica em `radar/sources.config.mjs` e o espelho de exibição em
`src/data/radar.ts` (ids idênticos, travados por teste).

## Coleta automática (Radar)

| Fonte | Canal | Natureza | Status em 22/12/2026 |
|---|---|---|---|
| Receita Federal | RSS oficial de notícias | Notícia oficial | Já existia; ativo |
| CGIBS | RSS + atos conjuntos/técnicos, resoluções, regulamentos | Norma e notícia oficial | Já existia; ativo |
| Portal Nacional da NFS-e | API oficial do portal (Plone) | Notícia oficial | Já existia; ativo |
| Agência Senado | `https://www12.senado.leg.br/noticias/rss.xml` | Notícia oficial; tramitação = proposta | **Novo**; feed ativo confirmado por índice público de feeds, filtro por termo fiscal, robots respeitado |
| SEFAZ-MG | `https://www.fazenda.mg.gov.br/noticias/` (HTML) | Notícia oficial estadual | **Novo**; página 200 e seletores conferidos, robots.txt 404 (sem restrição publicada), filtro por termo fiscal |
| SEFAZ-ES | `https://sefaz.es.gov.br/Noticias` (HTML) | Notícia oficial estadual | **Novo**; listagem oficial localizada; seletores e robots em validação automática |
| SEFAZ-AM | `https://www.sefaz.am.gov.br/rss` (RSS) | Notícia oficial estadual | **Novo candidato**; URL RSS mencionada em publicação oficial; endereço atual em validação automática |
| Prefeitura de Contagem — Fazenda | `https://portal.contagem.mg.gov.br/portal/rss/22` (RSS) | Notícia oficial municipal | **Novo**; link RSS da categoria Fazenda identificado no portal; acesso/formato em validação automática |
| Prefeitura de Belo Horizonte — Fazenda | página de notícias (HTML) | Notícia oficial municipal | **Novo**; listagem oficial identificada; seletores e robots em validação automática |
| Agência Brasil — Economia | RSS | Jornalismo complementar | Já existia; sinal de pauta, nunca fato sem conferência oficial |
| ConJur — Tributário | RSS da seção | Análise jurídica complementar | Já existia; idem |

## Conferência editorial (sem coleta automática)

| Fonte | Uso | Motivo de não coletar (verificado em 22/12/2026) |
|---|---|---|
| Planalto — Legislação | Texto legal consolidado | Sem feed; conexão instável na verificação. Citação por link oficial |
| Diário Oficial da União | Norma publicada | Redireciona para a Imprensa Nacional, sem feed estável; conferência manual |
| Ministério da Fazenda | Notícia oficial | RSS redireciona para login e API do portal responde 404 |
| CONFAZ | Convênios ICMS | Sem feed estável; conexão instável na verificação |
| Câmara dos Deputados | Notícia e tramitação | Endereço de feed não confirmado na verificação |
| Câmara — Dados Abertos | Consulta de proposições | API pública oficial; consulta editorial de proposta/tramitação |
| Senado — Dados Abertos | Consulta de matérias | API pública oficial; consulta editorial de proposta/tramitação |
| STF — Notícias | Decisão | Feed oficial existe, mas o portal respondeu 403 à verificação; não forçar coleta |
| IBGE — CNAE | Consulta de atividade | API pública oficial já usada na ferramenta Consulta CNAE; sem CNPJ nem dado pessoal |
| NF-e / CT-e / Simples Nacional / demais SEFAZ (UFs) | Notas técnicas e atos | Conferência editorial até validação de cada feed ou página estadual |

## Natureza do conteúdo e verificação

Cada item novo do Radar grava `naturezaConteudo` (`norma`, `noticia`,
`proposta` ou `analise`, derivado em `radar/lib/status.mjs`) além de fonte,
data e `statusVerificacao`. Proposta em tramitação — mesmo aprovada numa
Casa — fica `aguardando_confirmacao` e é exibida como "Proposta em
tramitação (não é norma)". Jornalismo e análise jurídica continuam camada
complementar: nunca publicados como fato sem conferência oficial.
