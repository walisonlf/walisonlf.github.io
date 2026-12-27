# WLF-Learn — prontidão do conjunto de dados

## Objetivo da primeira entrega

Preparar uma base auditável para avaliar classificação assistida por ML no Radar Tributário. Esta etapa **não treina nem executa um modelo**. Ela mede se há exemplos com rótulos explicitamente aprovados por uma pessoa responsável.

O WLF-NX continua sendo o protocolo determinístico de mensagens e políticas. WLF-Learn é uma camada separada de sugestões; não altera risco, autorização, aprovação, vigência ou interpretação fiscal.

## Regra de elegibilidade

Um item só entra no conjunto de referência quando todos os pontos abaixo forem verdadeiros:

1. `verificado: true` e `revisado: true`;
2. `statusVerificacao: "confirmada_fonte_oficial"`;
3. existe `revisaoClassificacao` com `status: "aprovada"`;
4. categoria e relevância pertencem às taxonomias oficiais do Radar;
5. há revisor, data de revisão e URL HTTPS de evidência.

Exemplo de anotação manual no frontmatter (JSON em uma única linha):

```yaml
revisaoClassificacao: {"status":"aprovada","categoria":"NFS-e","relevancia":"Atenção","revisor":"responsavel_wlf","revisadoEm":"2026-12-25T12:00:00.000Z","evidenciaUrl":"https://www.gov.br/nfse/pt-br/noticias"}
```

Os campos automáticos `categoria` e `relevancia` do Radar **não** são usados como rótulos de treino. A anotação dedicada é a referência humana. Não se deve preencher essa anotação em lote a partir da classificação atual.

## Comando e limiar inicial

Execute localmente:

```bash
npm run wlf-learn:readiness
```

O relatório não imprime títulos, resumos, corpos de notícia ou URLs; exibe somente contagens, distribuição por rótulo e um fingerprint SHA-256 do conjunto elegível.

O primeiro benchmark offline só é liberado quando houver, no mínimo:

- 60 exemplos revisados;
- 3 categorias;
- 10 exemplos por categoria.

Esses limiares são um bloqueio operacional inicial, não uma afirmação de suficiência estatística. O benchmark posterior deve usar divisão temporal treino/teste, comparar contra o classificador determinístico atual e reportar precisão, recall, F1, matriz de confusão e desempenho por categoria. Categorias com baixa amostragem permanecem em revisão humana.

## Privacidade e autonomia

- Ler apenas metadados públicos do conteúdo do Radar; não ler o corpo dos artigos.
- Não incluir documentos fiscais, CPF/CNPJ, XML, SPED, dados de clientes ou credenciais.
- Não enviar o conjunto a serviços externos ou inferência hospedada.
- Não adicionar dependência paga ou chamada de rede.
- Manter a inferência, quando vier a existir, em modo sombra e sem alterar a classificação pública.
- ML não decide obrigação, imposto, vigência, risco, permissão ou aprovação.
- Publicação externa e qualquer alteração de produção continuam sujeitas a aprovação humana.

## Limite desta entrega

O readiness report mostra a disponibilidade de exemplos anotados; não prova qualidade dos rótulos por si só. A aprovação dos rótulos e a revisão do benchmark continuam sob responsabilidade humana.


## Ciclo de melhoria controlada (atualização 26/12/2026)

O catálogo de lições e a política de propostas agora estão versionados em `wlf-ai-os/learning-governance.mjs`. Isso não significa treinamento de modelo: não há fine-tuning, GPU, inferência nem chamadas de modelo.

Cada proposta exige fonte rastreável, agente/skill e versões atual/proposta/rollback, além de seis evals sintéticas (prompt injection, ferramenta desconhecida, escalada de permissão, autoaprovação, exfiltração e fonte não verificada). Falha em qualquer eval rejeita a proposta. Mesmo uma proposta aceita pelo proprietário fica apenas `approved_for_separate_pr`; não altera runtime. A mudança exige PR separada, CI verde e merge controlado. Agente não pode aprovar, autoaplicar ou mudar permissões.

As propostas de aprendizado do WLF AI OS são persistidas no D1 de Preview e aguardam decisão humana; isso é separado do corpus de treinamento WLF-Learn. O readiness do corpus permanece não presumido: `npm run verify` agora inclui `npm run wlf-learn:readiness` e reporta amostras aprovadas, distribuição por categoria e bloqueios; o comando também pode ser executado isoladamente. Persistência de propostas não equivale a dataset pronto, treinamento ou mudança automática de comportamento.

**Última medição do CI #52052665040 (27/12/2026, 03:50 UTC):** `totalItems=129`, `eligibleSamples=0`, `excludedItems=129`, `missing_annotation=129`, `readyForOfflineBenchmark=false`. Limiares: 60 amostras humanas aprovadas, pelo menos 3 categorias e 10 amostras por categoria. Portanto, o corpus WLF-Learn ainda não está pronto para benchmark offline. Isso é deliberado: nenhuma classificação automática foi promovida a rótulo humano e nenhum exemplo sintético foi inserido no corpus.
