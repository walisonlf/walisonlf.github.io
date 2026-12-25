# WLF AI OS — motor determinístico de crescimento

**Objetivo:** conectar Neuralese às metas econômicas da WLF sem permitir que o modelo invente preços, conversões, margens, capacidade ou resultados.

## Capacidades

O módulo wlf-ai-os/growth-engine.mjs fornece cinco operações puras:

1. buildRevenuePlan: converte uma meta de receita mensal em gap financeiro, clientes adicionais, leads, leads qualificados, propostas, vitórias esperadas, ritmo semanal e capacidade de entrega.
2. forecastRecurringRevenue: projeta MRR mês a mês usando churn e novas vendas mensais constantes, explicitamente tratados como premissas.
3. scoreSalesOpportunity: calcula uma pontuação comercial explicável com pesos publicados e indica a próxima informação que precisa ser validada.
4. simulateOperatingCash: estima o saldo operacional, a reserva de caixa para tributos, o ponto de equilíbrio e a receita necessária para cobrir uma retirada-alvo com taxas informadas pelo proprietário.
5. compareFunnelCoverage: compara contagens agregadas atuais de leads, qualificados e propostas com o volume exigido pelo plano, sem somar etapas ou converter notas em probabilidades.

O protocolo roteia build_revenue_plan, forecast_recurring_revenue, simulate_operating_cash e compare_sales_funnel_coverage para Finance; prioritize_sales_opportunity vai para Sales. São cálculos e preparação interna; não existe integração externa ou efeito comercial.

## Painel privado de crescimento

A Central administrativa inclui três simuladores financeiros e um módulo local de triagem comercial:

- Plano de aquisição: converte meta, receita atual, ticket, conversões e capacidade em esforço comercial estimado.
- Projeção de MRR: mostra a evolução mês a mês, aplicando churn ao MRR existente e adicionando o novo MRR recorrente informado para cada mês. O plano de crescimento pode estimar o novo MRR mensal somente após o responsável informar o percentual de novos contratos recorrentes; um botão copia esse valor para a projeção sem preencher churn ou MRR atual.
- Resultado e ponto de equilíbrio: estima custos variáveis, reserva tributária informada, saldo antes/depois da retirada-alvo e receita necessária para cobrir custos fixos + retirada. Um botão transfere a receita atual e a meta calculada para o plano de crescimento, localmente e por ação explícita do responsável.
- Qualificação comercial: calcula nota ponderada, faixa de triagem, critério mais fraco e próxima ação sugerida. Referências HTTPS são apenas anexadas e não verificadas.
- Cobertura do funil: recebe somente quantidades agregadas, preenchidas pelo proprietário, e mostra cobertura e lacunas de leads, qualificados e propostas em relação ao plano de receita.

O simulador operacional considera a retirada como meta de saque, não como despesa da operação. A receita de equilíbrio operacional cobre apenas os custos fixos; a receita para cobrir a retirada-alvo soma os custos fixos e a retirada antes de dividir pela taxa restante após custos variáveis e reserva informada. A reserva tributária é exclusivamente uma premissa de planejamento, não cálculo do tributo devido.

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

## Painel de Sales Intelligence

O formulário recebe seis notas inteiras de 0 a 5, calcula os pesos publicados e identifica o critério mais fraco. Sem referências, a oportunidade fica Provisória, mesmo com nota máxima. Com referências HTTPS, a faixa pode ser Candidata prioritária (75–100), Qualificação necessária (50–74) ou Nutrição (0–49), sempre sem afirmar que a fonte foi validada.

A interface não consulta URLs, não salva leads, não chama CRM e não envia mensagens. Referências são limitadas a dez URLs HTTPS e devem ser públicas; nunca inserir dados pessoais, documentos fiscais ou links privados. A triagem é local e volátil.

## Governança e privacidade

- Nenhum lead é gravado, enviado ou enriquecido pelo motor.
- Não inserir CPF, CNPJ de pessoa física, documentos fiscais, XML, SPED, dados pessoais ou segredos em pontuações, referências ou payloads.
- As pontuações são triagem comercial, não probabilidade estatística de fechamento.
- As projeções são cenários matemáticos, não previsão, promessa de vendas, avaliação de empresa, lucro líquido ou renda disponível ao proprietário.
- Custos, tributos, inadimplência, sazonalidade, churn fora do modelo e capacidade real precisam ser avaliados separadamente.
- A IA pode explicar resultados e sugerir perguntas, mas não pode inventar premissas ou alterar números informados pelo proprietário.
- CRM, mensagens, propostas, anúncios, publicações, contratação e pagamentos continuam fora deste módulo e exigem seus próprios controles e aprovação humana quando houver efeitos externos.
- O módulo não acessa provedores pagos, APIs externas, banco remoto ou modelos de IA.
- O simulador de resultado não determina alíquota, enquadramento ou tributo devido; o percentual de reserva é informado pelo responsável e precisa ser validado fora do simulador.

## Próxima etapa operacional

Quando o preview estiver autorizado e protegido, o painel poderá exibir indicadores derivados de entradas fornecidas pelo proprietário. Até lá, o código e os testes permanecem na branch de desenvolvimento, sem publicação ou operação financeira real.


## Integração de cobertura comercial

A função \`compareFunnelCoverage\` compara, por etapa, os volumes atuais informados manualmente com os volumes requeridos pelo \`buildRevenuePlan\`. Os campos agregados são: leads em aberto, oportunidades qualificadas e propostas enviadas. Cada valor representa o estoque daquela etapa e **não deve ser somado** a outras etapas.

O retorno apresenta quantidade disponível, quantidade necessária, lacuna, percentual de cobertura e estado por etapa. Quando a meta de receita já foi alcançada, as etapas ficam como não exigidas. Contagens acima da necessidade podem mostrar cobertura superior a 100%, sem significar vendas futuras.

A nota individual do Sales Intelligence permanece uma ferramenta de triagem qualitativa; ela não alimenta conversões, cobertura, taxa de fechamento ou projeção. O motor não calcula probabilidade de fechamento. Todos os campos são opcionais? Não: as três contagens começam em zero e precisam ser confirmadas ou alteradas pelo responsável. Os números são processados localmente, sem persistência, identificação de clientes, CRM ou envio a APIs.


## Ponte entre caixa operacional e meta comercial

Após calcular o resultado operacional, o botão de transferência copia a receita atual e a receita necessária para cobrir custos fixos, custos variáveis, reserva informada e retirada-alvo para os campos correspondentes do plano de crescimento. A ação é manual, ocorre somente no navegador e não recalcula automaticamente o plano. O responsável deve revisar ticket médio, taxas de conversão, horizonte e capacidade antes de calcular o funil. Se a receita necessária for zero, o botão fica desabilitado, pois o plano de crescimento exige uma meta positiva.


## Ponte entre aquisição e MRR

O plano de aquisição aceita um percentual opcional de novos contratos que se espera serem recorrentes. Sem esse valor, não há estimativa nem transferência para a projeção de MRR; nenhum percentual padrão é presumido. Com a premissa informada, o novo MRR mensal estimado é:

\`novos clientes necessários × ticket médio × percentual recorrente × 30,4375 ÷ horizonte em dias\`.

O fator de 30,4375 representa a duração média mensal usada para converter o horizonte de planejamento em ritmo mensal. Um botão copia somente esse novo MRR mensal ao campo correspondente do simulador MRR. O MRR inicial, churn e horizonte da projeção permanecem separados e devem ser informados/revisados pelo responsável. A transferência ocorre apenas no navegador, por ação explícita, sem salvar ou enviar dados e sem disparar a projeção automaticamente.


## Painel executivo de consolidação

A Central Executiva lê somente resultados recentes já exibidos pelos simuladores de operação, crescimento/funil, MRR e triagem comercial. Não repete cálculos nem cria premissas. O proprietário precisa calcular cada módulo e acionar explicitamente a consolidação.

Os formulários são monitorados para invalidar a leitura quando qualquer premissa muda ou é limpa. Um módulo alterado só volta a aparecer como atualizado após novo cálculo válido. A visão apresenta valores principais, notas dos módulos e alertas textuais diretamente derivados dos resultados; não cria ranking, score financeiro, previsão, probabilidade de fechamento ou recomendação automática de investimento.

A consolidação é exclusivamente local e de leitura. Não persiste dados, não envia conteúdo a APIs, não acessa CRM e não dispara tarefas, mensagens, publicações ou operações fiscais. A ausência de alertas na tela não significa garantia de desempenho ou ausência de risco.
