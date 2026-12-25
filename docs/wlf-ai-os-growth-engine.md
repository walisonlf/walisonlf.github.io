# WLF AI OS — motor determinístico de crescimento

**Objetivo:** conectar Neuralese às metas econômicas da WLF sem permitir que o modelo invente preços, conversões, margens, capacidade ou resultados.

## Capacidades

O módulo wlf-ai-os/growth-engine.mjs fornece três operações puras:

1. buildRevenuePlan: converte uma meta de receita mensal em gap financeiro, clientes adicionais, leads, leads qualificados, propostas, vitórias esperadas, ritmo semanal e capacidade de entrega.
2. forecastRecurringRevenue: projeta MRR mês a mês usando churn e novas vendas mensais constantes, explicitamente tratados como premissas.
3. scoreSalesOpportunity: calcula uma pontuação comercial explicável com pesos publicados e indica a próxima informação que precisa ser validada.

O protocolo roteia build_revenue_plan para Finance, forecast_recurring_revenue para Finance e prioritize_sales_opportunity para Sales. São cálculos e preparação interna; não existe integração externa ou efeito comercial.

## Painel privado de crescimento

A Central administrativa inclui dois simuladores locais:

- Plano de aquisição: converte meta, receita atual, ticket, conversões e capacidade em esforço comercial estimado.
- Projeção de MRR: mostra a evolução mês a mês, aplicando churn ao MRR existente e adicionando o novo MRR recorrente informado para cada mês.

O arredondamento mensal da interface segue a mesma ordem do motor central: primeiro calcula o MRR retido após churn, depois calcula a perda derivada e adiciona o novo MRR. Os campos são processados somente no navegador, não são persistidos e não são enviados a APIs. O horizonte do MRR é limitado a 36 meses. Não há taxa de churn ou conversão padrão embutida: o proprietário informa as premissas. A projeção é um cenário, não previsão de resultado.

## Fórmulas de planejamento

Seja:

- gap = max(0, meta mensal - receita mensal atual)
- clientes adicionais = teto(gap / ticket médio mensal)
- propostas = teto(clientes adicionais / conversão proposta → ganho)
- leads qualificados = teto(propostas / conversão qualificado → proposta)
- leads = teto(leads qualificados / conversão lead → qualificado)
- contribuição estimada = gap × margem de contribuição informada

O ritmo semanal é calculado a partir do horizonte de planejamento informado. As taxas precisam ser informadas expressamente pelo proprietário; não há benchmarks ou valores fictícios embutidos.

A capacidade disponível é max(0, capacidade de clientes - clientes ativos). Se os novos contratos projetados superarem esse limite, o estado será capacity_constrained; o motor não recomenda vender além da capacidade sem expor a lacuna.

## Priorização de oportunidades

A pontuação vai de 0 a 100, a partir de notas inteiras de 0 a 5:

| Critério | Peso |
|---|---:|
| Aderência ao serviço | 25% |
| Intensidade do problema | 20% |
| Urgência | 20% |
| Orçamento | 15% |
| Acesso ao processo decisório | 10% |
| Potencial recorrente | 10% |

Sem referências anexadas, a oportunidade fica sempre como provisional, independentemente da nota. Com referências anexadas, as faixas são priority_candidate (75–100), qualification_needed (50–74) e nurture (0–49). O menor critério aponta a próxima pergunta/ação comercial. Uma referência anexada recebe estado references_attached_not_verified; o código não declara que a fonte foi confirmada ou que a oportunidade está qualificada.

## Governança e privacidade

- Nenhum lead é gravado, enviado ou enriquecido pelo motor.
- Não inserir CPF, CNPJ de pessoa física, documentos fiscais, XML, SPED, dados pessoais ou segredos em pontuações, referências ou payloads.
- As pontuações são triagem comercial, não probabilidade estatística de fechamento.
- As projeções são cenários matemáticos, não previsão, promessa de vendas, avaliação de empresa, lucro líquido ou renda disponível ao proprietário.
- Custos, tributos, inadimplência, sazonalidade, churn fora do modelo e capacidade real precisam ser avaliados separadamente.
- A IA pode explicar resultados e sugerir perguntas, mas não pode inventar premissas ou alterar números informados pelo proprietário.
- CRM, mensagens, propostas, anúncios, publicações, contratação e pagamentos continuam fora deste módulo e exigem seus próprios controles e aprovação humana quando houver efeitos externos.
- O módulo não acessa provedores pagos, APIs externas, banco remoto ou modelos de IA.

## Próxima etapa operacional

Quando o preview estiver autorizado e protegido, o painel poderá exibir indicadores derivados de entradas fornecidas pelo proprietário. Até lá, o código e os testes permanecem na branch de desenvolvimento, sem publicação ou operação financeira real.
