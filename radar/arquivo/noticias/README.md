# Arquivo de notícias fora do escopo do Radar

Estes arquivos foram retirados da exibição pública em revisões editoriais do Radar
(15/12/2026, 22/12/2026, 25/12/2026 e 29/12/2026). Eles permanecem aqui para preservar o histórico e a rastreabilidade,
não são apagados e não entram em `src/content/news` — portanto, não aparecem no site,
no feed RSS nem nos filtros.

## Critério

O Radar prioriza publicações oficiais que mudam regra, documento fiscal, obrigação,
alíquota, prazo ou procedimento com efeito na operação da empresa. Ficam fora:

- eventos, reuniões, seminários, congressos e agendas institucionais;
- homenagens, selos, prêmios e notícias de estrutura interna;
- apreensões, operações de fiscalização e notícias policiais sem alteração normativa;
- publicações antigas fora da janela de três anos;
- duplicidades do mesmo ato ou do mesmo fato, mantendo um item por fato — de
  preferência o de fonte oficial ou o já publicado e corrigido;
- proposta condicional superada por decisão posterior e reação/opinião de
  entidades, sem regra, prazo ou obrigação nova;
- pauta de pessoa física (restituição e malha fina do IRPF), que não muda a
  operação fiscal da empresa.

O bloqueio também foi incorporado ao coletor (`radar/lib/classify.mjs` e
`radar/sources.config.mjs`). O `radar/state.json` mantém as URLs conhecidas para
evitar que os mesmos itens sejam recoletados.

## Itens arquivados

| Data | Título | Motivo |
|---|---|---|
| 10/09/2018 | Simplificação das obrigações tributárias é foco do XII Enat | Evento antigo, fora da janela de três anos. |
| 01/10/2026 | Comitê Gestor da NFS-e e Fiscos da União, Estados e Municípios reúnem-se em São Paulo | Reunião institucional, sem regra ou obrigação nova. |
| 09/10/2026 | Comitê Gestor da NFS-e se reúne em Belo Horizonte/MG para homologar novas funcionalidades para a Reforma Tributária | Evento presencial de homologação, sem publicação normativa. |
| 09/12/2026 | Operação Nafta II identifica R$ 1,18 bilhão em pedidos de ressarcimento sem respaldo nas atividades exercidas pelos contribuintes | Operação de fiscalização; não altera regra, prazo ou obrigação. |
| 14/12/2026 | Receita Federal retém mercadorias avaliadas em R$ 2,2 milhões durante fiscalização de ônibus de turismo em Foz do Iguaçu | Apreensão e fiscalização de transporte; fora do escopo tributário do Radar. |
| 14/12/2026 | Reforma Tributária: Receita Federal e Comitê Gestor do IBS consolidam regras sobre documentos fiscais eletrônicos | Duplicidade. Mantida a versão do CGIBS, que cita o Ato Conjunto RFB/CGIBS nº 12. |
| 03/12/2026 | Programa de Conformidade tem como principal meta trazer segurança aos contribuintes, diz Presidente do CGIBS | Declaração institucional que repete o anúncio do programa, sem regra ou procedimento novo. Mantida a publicação sobre o programa. |
| 15/12/2026 | Comitê Gestor e Receita Federal informam ajuste temporário no retorno do Fechamento Mensal da DeRE | Aviso operacional sobre sistema, sem alteração de regra ou obrigação. |
| 15/12/2026 | Operação Blefe apura indícios de crimes tributário e financeiro no setor de apostas online | Operação de fiscalização; não altera regra, prazo ou obrigação. |
| 15/12/2026 | Receita Federal conclui Operação Panaceia com mais de R$ 2,5 bilhões em créditos tributários lançados | Operação de fiscalização; não altera regra, prazo ou obrigação. |
| 19/12/2026 | Governo aceita aumentar período de testes da reforma tributária | Proposta condicional superada pela homologação de 21/12/2026 e duplicidade temática: o fato já estava publicado via CGIBS (oficial) e ConJur. |
| 19/12/2026 | Setor produtivo elogia adiamento da reforma tributária pelo governo | Reação de entidades ao anúncio de 19/12, sem regra ou obrigação nova; superada pela homologação de 21/12/2026. |
| 21/12/2026 | Toffoli homologa acordo que adia reforma tributária em dois meses | Duplicidade de fato: a homologação já estava publicada (ConJur, 21/12/2026), item corrigido com relevância Relevante e confirmação oficial da AGU. |
| 22/12/2026 | Receita abre consulta a lote da malha fina do Imposto de renda | Fora do escopo: restituição de pessoa física (IRPF), sem efeito na operação da empresa; filtro do coletor corrigido. |
| 24/12/2026 | COMUNICADO Conjunto Receita Federal do Brasil – RFB e Comitê Gestor do IBS – CGIBS | Duplicidade do mesmo fato. Mantido o item do CGIBS de 23/12/2026, complementado com as perguntas e respostas oficiais da Receita Federal de 24/12/2026. URL preservada no `radar/state.json` para evitar recoleta. |
| 28/12/2026 | Ministério da Fazenda divulga primeira avaliação dos efeitos econômicos da tributação de remessas internacionais | Relatório de avaliação econômica e abertura de debate público; não cria, nesta publicação, nova regra, prazo, documento fiscal ou procedimento operacional no escopo do Radar. Metadados e URL preservados para rastreabilidade. |
