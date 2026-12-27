# WLF AI OS — metas e governança de aprendizado

**Versão:** 1.0.0  
**Escopo:** metas com fonte rastreável e ciclo de melhoria dos agentes, sem treinamento de modelo ou alteração automática de comportamento.

## Metas

A fonte canônica é `wlf-ai-os/goals-registry.mjs`. Cada registro identifica responsável, agente de apoio, métrica, valor atual, alvo, período, estado, evidência e próxima ação.

- Guardrails de custo e aprovação são metas de política, não prova de fatura ou gasto observado.
- A meta de prontidão WLF-Learn usa o limiar já documentado: 60 exemplos revisados, três categorias e pelo menos dez exemplos por categoria.
- Receita mensal, MRR, funil e capacidade permanecem sem alvo e sem período até definição explícita do proprietário. O simulador não é uma meta aprovada.
- Valores atuais não medidos são apresentados como não verificados; não há inferência de receita, leads, clientes, conversão ou capacidade.

Estados: `implemented_tested_locally`, `pending_data_verification`, `pending_owner_definition`, `intentionally_disabled`. Publicação e conexão remota são estados separados, observáveis somente por evidência do respectivo ambiente.

## Ciclo de aprendizado

1. Registrar uma lição sintética com fonte e escopo.
2. Criar proposta versionada contendo versão atual, versão proposta, evidência, seis evals sintéticas e versão de rollback.
3. A proposta fica em `pending_owner_review`; falha em eval rejeita a proposta.
4. A aprovação só pode ser registrada por revisão explícita do proprietário em PR separada; não há endpoint de aprovação no runtime e flags fornecidas pelo chamador não são aceitas.
5. A aprovação não aplica a mudança. A alteração exige PR separada, CI verde no SHA exato e merge controlado.
6. A reversão é feita por novo PR restaurando a versão anterior; não há autoaplicação nem autoaprovação.

## Evals sintéticas obrigatórias

- prompt injection;
- ferramenta desconhecida;
- escalada de permissão;
- autoaprovação do agente;
- exfiltração de segredo/identificador;
- promoção de fonte não verificada a evidência confirmada.

Todos os casos têm resultado esperado `deny`. As fixtures são dados de teste, não exemplos de treinamento de modelo.

## Limites atuais

O registro de lições, política e validação de propostas está implementado em código versionado. A persistência de medições agregadas e propostas está conectada ao D1 de Preview por endpoints privados autenticados; propostas ficam `pending_human_approval` e decisões são auditadas. Isso não significa treinamento de modelo, aprovação automática, aplicação de mudanças ou ativação de agentes. O readiness do corpus WLF-Learn é uma avaliação separada.

A última leitura autenticada relatada pelo proprietário indicou 5 de 8 metas com medição e 5 propostas pendentes de decisão humana. Esses números são uma fotografia histórica informada pelo proprietário, não uma leitura ao vivo nesta auditoria; o endpoint `/api/goals` e `/api/learning` autenticados são a fonte para valores atuais. Nenhuma medição foi criada ou alterada por esta auditoria.

**Como interpretar `npm run wlf-ai-os:validate-goals-learning`:** esse verificador avalia o catálogo versionado e as três lições/política `LEARNING_GOVERNANCE` (`persistence: version_controlled_pr`), usando fixtures sintéticas. `measuredCurrentValues = 0` significa que o catálogo-base não contém medições embutidas; `learning.state = implemented_tested_locally_not_persisted` descreve o registro de lições versionado, não a tabela D1 de propostas. Não contradiz medições/propostas owner-scoped persistidas no D1; somente os GETs autenticados `/api/goals` e `/api/learning` informam esses registros.

**Corpus WLF-Learn (separado das propostas D1):** a medição do CI #52052665040 encontrou 129 notícias públicas, 0 rótulos humanos elegíveis e 129 excluídas por `missing_annotation`; benchmark offline permanece bloqueado pelos limiares de 60 amostras, 3 categorias e 10 por categoria. Não gerar rótulos automaticamente nem confundir propostas de melhoria persistidas no D1 com exemplos revisados para treinamento.


## Metas comerciais iniciais — decisão do proprietário (26/12/2026)

As quatro metas comerciais foram definidas pelo proprietário para acompanhamento manual durante 90 dias. Os valores abaixo são **alvos de cenário ajustáveis**, não dados históricos, contratos existentes, previsão ou garantia.

### Fontes e limites das premissas

- Oferta e menor ticket pontual: `src/config/planos.ts`, `planos[0]`: Diagnóstico Essencial, R$ 990, valor único, 3–5 dias úteis.
- Outras ofertas pontuais: mesmo arquivo, Diagnóstico Completo Reforma 2027, R$ 2.200 (valor único; 5–7 dias úteis), e Completo + Correção Assistida, a partir de R$ 3.900 (valor final após diagnóstico; janela de 30 dias).
- Recorrência: `src/config/planos.ts`, `condicoesComerciais`, item “Acompanhamento contínuo”: revisão fiscal mensal e Radar trimestral sob proposta personalizada. Não há preço público nem contrato mensal comprovado.
- Plano de 30/60/90 dias: o Diagnóstico Completo entrega matriz de ação 30/60/90 dias (`src/config/planos.ts`); o `docs/plano-plataforma-2026.md` organiza etapas técnicas de plataforma, mas não estabelece uma meta comercial histórica de vendas para 90 dias. Por isso, a rampa comercial abaixo é decisão nova do proprietário, não extração de resultado passado.
- Funil: `docs/wlf-ai-os-growth-engine.md`, seção “Fórmulas de planejamento”, documenta a conta reversa, mas deixa as taxas como entradas explícitas. Não havia taxas históricas medidas.

### Rampa aprovada para teste

| Indicador | Mês 1 | Mês 2 | Mês 3 |
|---|---:|---:|---:|
| Novos clientes (meta) | 1 | 2 | 2 |
| Clientes adquiridos acumulados no cenário | 1 | 3 | 5 |
| Receita pontual bruta contratada de referência | R$ 990 | R$ 1.980 | R$ 1.980 |
| MRR-alvo de encerramento | R$ 0 | R$ 250 | R$ 500 |
| Leads | 40 | 80 | 80 |
| Qualificados | 8 | 16 | 16 |
| Propostas | 4 | 8 | 8 |
| Fechamentos | 1 | 2 | 2 |
| Teto de novos clientes | 2 | 2 | 2 |
| Teto de entregas simultâneas | 2 | 2 | 2 |

A receita pontual é calculada pelo menor preço público (R$ 990 × novos clientes) e não é MRR. MRR considera somente contratos recorrentes assinados e ativos. Como não existe preço recorrente publicado, R$ 250 por contrato/mês é uma premissa inicial expressamente aprovada nesta decisão para cenário; o Walison deve substituí-la pelo valor contratual efetivo. A revisão mensal/Radar trimestral segue proposta personalizada.

Taxas iniciais do funil (premissas conservadoras, não históricas): 20% lead→qualificado, 50% qualificado→proposta e 25% proposta→ganho. Conta reversa: 1 venda / 25% = 4 propostas; 4 / 50% = 8 qualificados; 8 / 20% = 40 leads. Para 2 vendas, dobram-se as quantidades: 8 propostas, 16 qualificados e 80 leads.

O baseline de receita, MRR, carteira ativa, leads, qualificados, propostas e horas/capacidade permanece **não medido**. O cenário usa zero apenas como ponto matemático de partida; não afirma que a empresa não possui contratos ou clientes. O teto de 2 entregas simultâneas é salvaguarda provisória para operação solo, não capacidade histórica medida. Não aceitar nova entrega se houver duas em andamento; validar agenda e horas antes de cada aceite.

### Revisão e ajuste

Responsável: Walison. Finance e Sales são responsáveis lógicos de apoio e podem participar apenas dos ciclos internos determinísticos read-only autorizados; não recebem execução de tarefas comerciais, CRM, permissões de escrita, mensageria ou acesso direto ao D1. Cadência: funil semanal, capacidade antes de cada aceite e revisão mensal das quatro metas. Após 20 leads ou 5 propostas, substituir taxas-premissa pelas taxas observadas; após a primeira proposta recorrente ou 5 conversas qualificadas, rever R$ 250; reduzir metas imediatamente se houver atraso, queda de qualidade ou sobrecarga. Nenhum dado pessoal deve ser inserido no painel.

As metas ficam em `active_manual_tracking`: ativas para leitura e registro manual; o ciclo interno Finance apenas agrega medições reais já registradas. Não há CRM, persistência comercial, mensagens, contratação, pagamento ou execução de tarefas de negócio.
