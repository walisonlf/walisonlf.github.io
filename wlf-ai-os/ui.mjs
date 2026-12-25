const dashboardHtml = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow, noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="description" content="Central privada de operações da WLF Soluções Fiscais.">
    <title>WLF AI OS · Central privada</title>
    <link rel="stylesheet" href="/app.css">
    <script src="/app.js" defer></script>
  </head>
  <body>
    <main class="shell">
      <header class="topbar">
        <a class="brand" href="/" aria-label="WLF AI OS início">
          <span class="brand-mark">W</span>
          <span><strong>WLF</strong><small>AI OPERATING SYSTEM</small></span>
        </a>
        <span class="environment">AMBIENTE PRIVADO</span>
      </header>

      <section class="hero">
        <p class="eyebrow">GESTÃO · INTELIGÊNCIA · GOVERNANÇA</p>
        <h1>Central de Operações</h1>
        <p class="lead">Um único ambiente para acompanhar as operações, os agentes e as decisões da WLF — com rastreabilidade e controle do proprietário.</p>
        <div class="session" id="session-status" role="status" aria-live="polite">
          <span class="status-dot"></span>Verificando sessão protegida…
        </div>
      </section>

      <section class="notice" aria-labelledby="notice-title">
        <span class="notice-icon" aria-hidden="true">✓</span>
        <div>
          <h2 id="notice-title">Base administrativa inicial</h2>
          <p>Esta versão é somente uma estrutura autenticada. Nenhuma tarefa real, aprovação, publicação, movimentação financeira ou operação fiscal está habilitada.</p>
        </div>
      </section>

      <section class="agents-section" aria-labelledby="agents-title">
        <div class="section-heading">
          <div><p class="eyebrow">EQUIPE DIGITAL</p><h2 id="agents-title">Agentes especializados</h2></div>
          <span class="registered-count" id="agent-count">Consultando registro…</span>
        </div>
        <div class="agent-grid" id="agent-grid" aria-live="polite">
          <p class="agent-loading">Carregando registro de agentes…</p>
        </div>
      </section>


            <section class="executive-panel" aria-labelledby="executive-title">
        <div class="section-heading">
          <div><p class="eyebrow">WLF EXECUTIVE INTELLIGENCE</p><h2 id="executive-title">Visão executiva</h2></div>
          <span class="registered-count">Consolidação local · leitura somente</span>
        </div>
        <p class="growth-intro">Reúne os resultados calculados nos simuladores. Este painel não cria premissas, não recalcula projeções e não substitui a análise do responsável.</p>
        <div class="executive-toolbar">
          <button type="button" class="primary-action" id="executive-refresh">Consolidar visão executiva</button>
          <p class="form-feedback" id="executive-status" role="status" aria-live="polite">Calcule os módulos desejados e consolide para visualizar os indicadores. Nenhum valor é presumido.</p>
        </div>
        <div class="executive-grid" aria-live="polite">
          <article class="executive-card"><div class="executive-card-heading"><span>Resultado operacional</span><small id="exec-operating-state">Aguardando</small></div><strong id="exec-operating-value">—</strong><p id="exec-operating-note">Saldo após retirada-alvo e ponto de equilíbrio aparecerão após o cálculo.</p></article>
          <article class="executive-card"><div class="executive-card-heading"><span>Meta de crescimento</span><small id="exec-growth-state">Aguardando</small></div><strong id="exec-growth-value">—</strong><p id="exec-growth-note">Receita projetada, diferença até a meta e capacidade.</p></article>
          <article class="executive-card"><div class="executive-card-heading"><span>Cobertura comercial</span><small id="exec-funnel-state">Aguardando</small></div><strong id="exec-funnel-value">—</strong><p id="exec-funnel-note">Cobertura por etapa, sem somar estoques ou estimar fechamentos.</p></article>
          <article class="executive-card"><div class="executive-card-heading"><span>Receita recorrente</span><small id="exec-mrr-state">Aguardando</small></div><strong id="exec-mrr-value">—</strong><p id="exec-mrr-note">MRR final, variação e churn acumulado da simulação.</p></article>
          <article class="executive-card"><div class="executive-card-heading"><span>Triagem comercial</span><small id="exec-sales-state">Aguardando</small></div><strong id="exec-sales-value">—</strong><p id="exec-sales-note">Pontuação e próxima validação comercial sugerida.</p></article>
        </div>
        <section class="executive-attention" aria-labelledby="executive-attention-title">
          <h3 id="executive-attention-title">Pontos para revisar</h3>
          <ul id="executive-attention-list"><li>Calcule os módulos necessários e consolide a visão para identificar pontos de atenção.</li></ul>
        </section>
        <p class="growth-disclaimer">A consolidação apenas lê resultados recentes dos módulos nesta página. Alterar ou limpar premissas invalida a leitura daquele módulo até novo cálculo e nova consolidação. Nenhum dado é salvo, transmitido ou usado para executar ações.</p>
      </section>

      <section class="growth-panel" aria-labelledby="growth-title">
        <div class="section-heading">
          <div><p class="eyebrow">WLF GROWTH ENGINE</p><h2 id="growth-title">Simulador de crescimento</h2></div>
          <span class="registered-count">Cálculo local · sem salvar dados</span>
        </div>
        <p class="growth-intro">Informe suas premissas reais. O simulador calcula o esforço comercial necessário e mostra se a capacidade atual comporta a meta. Nenhum valor é enviado ou armazenado.</p>
        <form id="growth-form" class="growth-form" novalidate>
          <div class="form-group">
            <label for="growth-target">Meta de receita mensal (R$)</label>
            <input id="growth-target" name="targetMonthlyRevenue" type="number" min="0.01" step="0.01" placeholder="Ex.: 30000" required>
          </div>
          <div class="form-group">
            <label for="growth-current">Receita mensal atual (R$)</label>
            <input id="growth-current" name="currentMonthlyRevenue" type="number" min="0" step="0.01" placeholder="Ex.: 5000" required>
          </div>
          <div class="form-group">
            <label for="growth-ticket">Ticket médio mensal por cliente (R$)</label>
            <input id="growth-ticket" name="averageMonthlyTicket" type="number" min="0.01" step="0.01" placeholder="Ex.: 250" required>
          </div>
          <div class="form-group">
            <label for="growth-recurring-share">Percentual dos novos contratos com receita recorrente (%)</label>
            <input id="growth-recurring-share" name="recurringRevenueShare" type="number" min="0" max="100" step="0.1" placeholder="Opcional · sem percentual não há estimativa de MRR">
          </div>
          <div class="form-group">
            <label for="growth-margin">Margem de contribuição estimada (%)</label>
            <input id="growth-margin" name="contributionMarginRate" type="number" min="0" max="100" step="0.1" placeholder="Ex.: 55" required>
          </div>
          <div class="form-group">
            <label for="growth-clients">Clientes ativos</label>
            <input id="growth-clients" name="activeClients" type="number" min="0" step="1" placeholder="Ex.: 12" required>
          </div>
          <div class="form-group">
            <label for="growth-capacity">Capacidade total de clientes</label>
            <input id="growth-capacity" name="deliveryCapacityClients" type="number" min="0" step="1" placeholder="Ex.: 40" required>
          </div>
          <div class="form-group">
            <label for="growth-l2q">Leads que viram qualificados (%)</label>
            <input id="growth-l2q" name="leadToQualified" type="number" min="0.01" max="100" step="0.1" placeholder="Ex.: 40" required>
          </div>
          <div class="form-group">
            <label for="growth-q2p">Qualificados que recebem proposta (%)</label>
            <input id="growth-q2p" name="qualifiedToProposal" type="number" min="0.01" max="100" step="0.1" placeholder="Ex.: 60" required>
          </div>
          <div class="form-group">
            <label for="growth-p2w">Propostas que fecham (%)</label>
            <input id="growth-p2w" name="proposalToWon" type="number" min="0.01" max="100" step="0.1" placeholder="Ex.: 25" required>
          </div>
          <div class="form-group">
            <label for="growth-horizon">Prazo do plano (dias)</label>
            <input id="growth-horizon" name="planningHorizonDays" type="number" min="1" max="366" step="1" value="90" required>
          </div>
          <div class="pipeline-inputs">
            <div class="pipeline-inputs-heading">
              <p class="eyebrow">COBERTURA DO FUNIL ATUAL</p>
              <p>Informe somente quantidades agregadas por etapa, sem nomes ou dados de clientes. Cada campo representa a contagem daquela etapa; não some os estágios.</p>
            </div>
            <div class="form-group">
              <label for="growth-pipeline-leads">Leads em aberto</label>
              <input id="growth-pipeline-leads" name="currentPipelineLeads" type="number" min="0" max="1000000" step="1" value="0" required>
            </div>
            <div class="form-group">
              <label for="growth-pipeline-qualified">Oportunidades qualificadas</label>
              <input id="growth-pipeline-qualified" name="currentPipelineQualified" type="number" min="0" max="1000000" step="1" value="0" required>
            </div>
            <div class="form-group">
              <label for="growth-pipeline-proposals">Propostas enviadas</label>
              <input id="growth-pipeline-proposals" name="currentPipelineProposals" type="number" min="0" max="1000000" step="1" value="0" required>
            </div>
          </div>
          <div class="growth-actions">
            <button type="submit" class="primary-action">Calcular plano de crescimento</button>
            <button type="reset" class="secondary-action">Limpar campos</button>
          </div>
          <p class="form-feedback" id="growth-feedback" role="status" aria-live="polite">Preencha as premissas para calcular o cenário.</p>
        </form>
        <div class="growth-results" id="growth-results" hidden aria-live="polite">
          <div class="growth-kpis">
            <article class="growth-kpi"><span>Novos clientes necessários</span><strong id="growth-wins">—</strong></article>
            <article class="growth-kpi"><span>Leads necessários</span><strong id="growth-leads">—</strong></article>
            <article class="growth-kpi"><span>Propostas necessárias</span><strong id="growth-proposals">—</strong></article>
            <article class="growth-kpi"><span>Leads por semana</span><strong id="growth-weekly">—</strong></article>
          </div>
          <div class="growth-summary">
            <div><span>Diferença até a meta</span><strong id="growth-gap">—</strong></div>
            <div><span>Receita mensal estimada após as novas vendas</span><strong id="growth-projected">—</strong></div>
            <div><span>Contribuição estimada sobre o incremento</span><strong id="growth-contribution">—</strong></div>
            <div><span>Capacidade disponível</span><strong id="growth-capacity-result">—</strong></div>
          </div>
          <section class="pipeline-coverage" aria-labelledby="growth-coverage-title">
            <div class="section-heading">
              <div><p class="eyebrow">PLANO × PIPELINE</p><h3 id="growth-coverage-title">Cobertura comercial da meta</h3></div>
              <span class="registered-count">Contagem local · sem probabilidade</span>
            </div>
            <div class="growth-kpis coverage-kpis">
              <article class="growth-kpi"><span>Leads · atual / necessário</span><strong id="growth-coverage-leads">—</strong><small id="growth-coverage-leads-note">—</small></article>
              <article class="growth-kpi"><span>Qualificados · atual / necessário</span><strong id="growth-coverage-qualified">—</strong><small id="growth-coverage-qualified-note">—</small></article>
              <article class="growth-kpi"><span>Propostas · atual / necessário</span><strong id="growth-coverage-proposals">—</strong><small id="growth-coverage-proposals-note">—</small></article>
            </div>
            <p class="growth-warning" id="growth-coverage-status" role="status"></p>
            <p class="growth-disclaimer">A cobertura compara volumes agregados informados com quantidades exigidas pelas premissas do plano. As etapas são contagens independentes e não devem ser somadas. A nota do Sales Intelligence não altera conversões, cobertura ou previsão; nenhum fechamento é estimado.</p>
          </section>
          <section class="pipeline-coverage" aria-labelledby="growth-mrr-bridge-title">
            <div class="section-heading">
              <div><p class="eyebrow">RECEITA RECORRENTE</p><h3 id="growth-mrr-bridge-title">Ponte para projeção de MRR</h3></div>
              <span class="registered-count">Premissa explícita · sem presunção</span>
            </div>
            <div class="growth-summary">
              <div><span>Novo MRR mensal estimado no ritmo do plano</span><strong id="growth-mrr-estimate">—</strong></div>
            </div>
            <div class="growth-actions">
              <button type="button" class="secondary-action" id="growth-use-mrr-target" disabled>Copiar novo MRR para a projeção</button>
            </div>
            <p class="form-feedback" id="growth-mrr-transfer-status" role="status" aria-live="polite">Informe o percentual recorrente para habilitar a transferência. Não presumimos que todos os contratos serão recorrentes.</p>
            <p class="growth-disclaimer">Estimativa calculada pela quantidade de novos clientes do plano, ticket médio, percentual recorrente informado e ritmo médio do horizonte em dias (30,4375 dias por mês). O MRR atual e o churn continuam sendo premissas separadas no simulador de MRR.</p>
          </section>
          <p class="growth-warning" id="growth-warning"></p>
          <p class="growth-disclaimer">Cenário matemático baseado somente nos números informados. Não é previsão de vendas, lucro líquido, renda pessoal ou promessa de resultado. Valide custos, tributos, inadimplência, churn e capacidade antes de tomar decisões.</p>
        </div>
        <section class="forecast-panel" aria-labelledby="mrr-title">
          <div class="section-heading">
            <div><p class="eyebrow">RECEITA RECORRENTE</p><h3 id="mrr-title">Projeção de MRR</h3></div>
            <span class="registered-count">Simulação local · sem salvar dados</span>
          </div>
          <p class="growth-intro">Simule a evolução da receita recorrente mês a mês. O cálculo aplica o churn ao MRR existente e depois soma os novos contratos recorrentes informados para cada mês.</p>
          <form id="mrr-form" class="growth-form" novalidate>
            <div class="form-group">
              <label for="mrr-starting">MRR atual (R$)</label>
              <input id="mrr-starting" name="startingMrr" type="number" min="0" max="1000000000" step="0.01" placeholder="Ex.: 5000" required>
            </div>
            <div class="form-group">
              <label for="mrr-new">Novos contratos recorrentes por mês (R$ de MRR)</label>
              <input id="mrr-new" name="newMrrPerMonth" type="number" min="0" max="1000000000" step="0.01" placeholder="Ex.: 1500" required>
            </div>
            <div class="form-group">
              <label for="mrr-churn">Churn mensal (%)</label>
              <input id="mrr-churn" name="monthlyChurnRate" type="number" min="0" max="100" step="0.1" placeholder="Ex.: 2" required>
            </div>
            <div class="form-group">
              <label for="mrr-months">Horizonte da projeção (meses)</label>
              <input id="mrr-months" name="months" type="number" min="1" max="36" step="1" value="12" required>
            </div>
            <div class="growth-actions">
              <button type="submit" class="primary-action">Projetar receita recorrente</button>
              <button type="reset" class="secondary-action">Limpar projeção</button>
            </div>
            <p class="form-feedback" id="mrr-feedback" role="status" aria-live="polite">Informe o MRR atual, a entrada mensal e o churn para simular.</p>
          </form>
          <div class="growth-results" id="mrr-results" hidden aria-live="polite">
            <div class="growth-kpis mrr-kpis">
              <article class="growth-kpi"><span>MRR ao final do período</span><strong id="mrr-ending">—</strong></article>
              <article class="growth-kpi"><span>Variação líquida do MRR</span><strong id="mrr-change">—</strong></article>
              <article class="growth-kpi"><span>Cancelamentos acumulados</span><strong id="mrr-churn-total">—</strong></article>
            </div>
            <div class="table-wrap">
              <table class="forecast-table">
                <thead><tr><th>Mês</th><th>MRR inicial</th><th>Após churn</th><th>Novos contratos</th><th>MRR final</th></tr></thead>
                <tbody id="mrr-table-body"></tbody>
              </table>
            </div>
            <p class="growth-disclaimer">Cenário matemático, não previsão. Assume novas vendas recorrentes constantes e churn percentual constante; não considera sazonalidade, inadimplência, reajustes, custos, tributos, cancelamentos extraordinários ou capacidade de atendimento.</p>
          </div>
        </section>


        <section class="sales-panel" aria-labelledby="sales-title">
          <div class="section-heading">
            <div><p class="eyebrow">SALES INTELLIGENCE</p><h3 id="sales-title">Qualificação e prioridade comercial</h3></div>
            <span class="registered-count">Triagem local · sem CRM</span>
          </div>
          <p class="growth-intro">Avalie oportunidades com critérios explícitos. A pontuação organiza a próxima pergunta comercial, mas não representa probabilidade de fechamento nem comprova as informações. A nota individual é independente da cobertura agregada do funil e nunca é convertida em taxa de fechamento.</p>
          <form id="sales-form" class="growth-form" novalidate>
            <div class="form-group"><label for="sales-fit">Aderência aos serviços WLF (0–5)</label><select id="sales-fit" name="fit" required><option value="">Selecione</option><option value="0">0 · Nenhuma</option><option value="1">1 · Muito baixa</option><option value="2">2 · Baixa</option><option value="3">3 · Média</option><option value="4">4 · Alta</option><option value="5">5 · Muito alta</option></select></div>
            <div class="form-group"><label for="sales-pain">Intensidade do problema (0–5)</label><select id="sales-pain" name="pain" required><option value="">Selecione</option><option value="0">0 · Não identificado</option><option value="1">1 · Muito baixa</option><option value="2">2 · Baixa</option><option value="3">3 · Média</option><option value="4">4 · Alta</option><option value="5">5 · Muito alta</option></select></div>
            <div class="form-group"><label for="sales-urgency">Urgência percebida (0–5)</label><select id="sales-urgency" name="urgency" required><option value="">Selecione</option><option value="0">0 · Sem urgência</option><option value="1">1 · Muito baixa</option><option value="2">2 · Baixa</option><option value="3">3 · Média</option><option value="4">4 · Alta</option><option value="5">5 · Imediata</option></select></div>
            <div class="form-group"><label for="sales-budget">Compatibilidade de orçamento (0–5)</label><select id="sales-budget" name="budget" required><option value="">Selecione</option><option value="0">0 · Inexistente</option><option value="1">1 · Muito baixa</option><option value="2">2 · Baixa</option><option value="3">3 · Média</option><option value="4">4 · Alta</option><option value="5">5 · Confirmada</option></select></div>
            <div class="form-group"><label for="sales-access">Acesso ao decisor/processo (0–5)</label><select id="sales-access" name="decisionAccess" required><option value="">Selecione</option><option value="0">0 · Desconhecido</option><option value="1">1 · Muito baixo</option><option value="2">2 · Baixo</option><option value="3">3 · Médio</option><option value="4">4 · Alto</option><option value="5">5 · Direto</option></select></div>
            <div class="form-group"><label for="sales-recurring">Potencial de recorrência (0–5)</label><select id="sales-recurring" name="recurringPotential" required><option value="">Selecione</option><option value="0">0 · Pontual</option><option value="1">1 · Muito baixo</option><option value="2">2 · Baixo</option><option value="3">3 · Médio</option><option value="4">4 · Alto</option><option value="5">5 · Contínuo</option></select></div>
            <div class="form-group sales-reference"><label for="sales-evidence">Referências públicas HTTPS (uma URL por linha, até 10)</label><textarea id="sales-evidence" name="evidenceRefs" rows="3" maxlength="5000" placeholder="https://site-publico.example/empresa"></textarea></div>
            <div class="growth-actions"><button type="submit" class="primary-action">Qualificar oportunidade</button><button type="reset" class="secondary-action">Limpar avaliação</button></div>
            <p class="form-feedback" id="sales-feedback" role="status" aria-live="polite">Preencha as seis notas. Não inclua dados pessoais, documentos fiscais, CPF/CNPJ ou informações confidenciais.</p>
          </form>
          <div class="growth-results" id="sales-results" hidden aria-live="polite">
            <div class="growth-kpis sales-kpis">
              <article class="growth-kpi"><span>Pontuação ponderada</span><strong id="sales-score">—</strong></article>
              <article class="growth-kpi"><span>Faixa de triagem</span><strong id="sales-tier">—</strong></article>
              <article class="growth-kpi"><span>Referências</span><strong id="sales-evidence-status">—</strong></article>
            </div>
            <div class="growth-summary"><div><span>Próxima ação sugerida</span><strong id="sales-next-action">—</strong></div><div><span>Critério prioritário para validar</span><strong id="sales-weakest">—</strong></div></div>
            <p class="growth-disclaimer">Fontes anexadas não são verificadas automaticamente. Sem referências, a oportunidade permanece provisória, mesmo com nota máxima. O resultado não é previsão estatística, qualificação comprovada nem autorização para contato.</p>
          </div>
        </section>
        <section class="operating-panel" aria-labelledby="operating-title">
          <div class="section-heading">
            <div><p class="eyebrow">CONTROLE OPERACIONAL</p><h3 id="operating-title">Resultado e ponto de equilíbrio</h3></div>
            <span class="registered-count">Cálculo local · sem salvar dados</span>
          </div>
          <p class="growth-intro">Informe receita, custos, reserva de caixa para tributos e sua retirada-alvo. O simulador mostra quanto sobra antes e depois da retirada e qual receita mensal seria necessária para cobrir a operação.</p>
          <form id="operating-form" class="growth-form" novalidate>
            <div class="form-group">
              <label for="op-revenue">Receita total mensal (R$)</label>
              <input id="op-revenue" name="monthlyRevenue" type="number" min="0" max="1000000000" step="0.01" placeholder="Ex.: 12000" required>
            </div>
            <div class="form-group">
              <label for="op-fixed">Custos fixos mensais (R$)</label>
              <input id="op-fixed" name="fixedMonthlyCosts" type="number" min="0" max="1000000000" step="0.01" placeholder="Ex.: 2500" required>
            </div>
            <div class="form-group">
              <label for="op-variable-rate">Custos variáveis sobre a receita (%)</label>
              <input id="op-variable-rate" name="variableCostRate" type="number" min="0" max="99.9999" step="0.1" placeholder="Ex.: 12" required>
            </div>
            <div class="form-group">
              <label for="op-tax-rate">Reserva estimada para tributos sobre a receita (%)</label>
              <input id="op-tax-rate" name="taxReserveRate" type="number" min="0" max="99.9999" step="0.1" placeholder="Ex.: 8" required>
            </div>
            <div class="form-group">
              <label for="op-owner-draw">Retirada mensal desejada (R$)</label>
              <input id="op-owner-draw" name="ownerDrawTarget" type="number" min="0" max="1000000000" step="0.01" placeholder="Ex.: 4000" required>
            </div>
            <div class="growth-actions">
              <button type="submit" class="primary-action">Calcular resultado operacional</button>
              <button type="reset" class="secondary-action">Limpar cenário</button>
            </div>
            <p class="form-feedback" id="operating-feedback" role="status" aria-live="polite">Preencha os valores do mês para calcular o cenário.</p>
          </form>
          <div class="growth-results" id="operating-results" hidden aria-live="polite">
            <div class="growth-kpis operating-kpis">
              <article class="growth-kpi"><span>Custos variáveis estimados</span><strong id="op-variable-costs">—</strong></article>
              <article class="growth-kpi"><span>Reserva estimada para tributos</span><strong id="op-tax-reserve">—</strong></article>
              <article class="growth-kpi"><span>Saldo antes da retirada</span><strong id="op-before-draw">—</strong></article>
              <article class="growth-kpi"><span>Saldo após retirada-alvo</span><strong id="op-after-draw">—</strong></article>
              <article class="growth-kpi"><span>Ponto de equilíbrio operacional</span><strong id="op-break-even">—</strong></article>
              <article class="growth-kpi"><span>Receita necessária para cobrir operação + retirada</span><strong id="op-revenue-for-draw">—</strong></article>
            </div>
            <div class="growth-actions operating-bridge-actions">
              <button type="button" class="secondary-action" id="op-use-growth-target" disabled>Copiar receita atual e meta para o plano de crescimento</button>
            </div>
            <p class="form-feedback" id="op-growth-transfer-status" role="status" aria-live="polite">Após calcular, use o botão para transferir os dois valores localmente. Revise ticket, conversões e capacidade no plano.</p>
            <p class="growth-warning" id="op-status" role="status"></p>
            <p class="growth-disclaimer">A reserva tributária é apenas um percentual de planejamento informado por você: o simulador não calcula tributo devido, não substitui a apuração contábil e não determina lucro líquido ou renda pessoal disponível. O cenário não inclui capital de giro, inadimplência ou custos não informados.</p>
          </div>
        </section>
      </section>

      <section class="grid" aria-label="Módulos planejados">
        <article class="module"><span class="module-number">01</span><h2>WLF Central</h2><p>Orquestração de agentes, tarefas, prioridades e estado da operação.</p><span class="tag">Estrutura em desenvolvimento</span></article>
        <article class="module"><span class="module-number">02</span><h2>Radar Tributário</h2><p>Leitura das fontes públicas, curadoria, revisão e aprovação editorial.</p><span class="tag">Somente leitura planejada</span></article>
        <article class="module"><span class="module-number">03</span><h2>WLF-Learn</h2><p>Base de rótulos humanos, benchmark offline e previsões em modo sombra.</p><span class="tag">Prontidão implementada</span></article>
        <article class="module"><span class="module-number">04</span><h2>Auditoria e aprovações</h2><p>Trilha de evidências, decisões do proprietário e histórico imutável.</p><span class="tag">Backend ainda não conectado</span></article>
      </section>

      <section class="bottom">
        <div>
          <p class="eyebrow">PRINCÍPIO DE SEGURANÇA</p>
          <h2>Automação com limites claros.</h2>
          <p>Os agentes podem preparar e analisar. Ações externas e decisões de maior risco permanecem sob aprovação humana explícita.</p>
        </div>
        <a href="https://wlfsolucoesfiscais.online/" rel="noopener noreferrer">Voltar ao site WLF <span aria-hidden="true">↗</span></a>
      </section>

      <footer>WLF Soluções Fiscais · Ambiente administrativo privado · Sem dados de clientes nesta versão.</footer>
    </main>
  </body>
</html>`;

const dashboardCss = `:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#071427;color:#edf3fb;font-synthesis:none;text-rendering:optimizeLegibility}
*{box-sizing:border-box}
body{margin:0;min-width:320px;background:radial-gradient(circle at 88% 0%,#203959 0,transparent 32rem),#071427}
.shell{width:min(1120px,calc(100% - 40px));margin:0 auto;padding:26px 0 32px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:24px;border-bottom:1px solid #263954}
.brand{display:inline-flex;align-items:center;gap:11px;color:inherit;text-decoration:none}
.brand-mark{display:grid;width:42px;height:42px;place-items:center;border-radius:13px;background:#d6b56c;color:#10213a;font-weight:900;font-size:22px}
.brand strong,.brand small{display:block;letter-spacing:.08em}
.brand small{margin-top:3px;font-size:9px;color:#9fb0c8}
.environment,.eyebrow{color:#d9bb7a;font-size:10px;font-weight:800;letter-spacing:.18em}
.hero{padding:68px 0 42px;max-width:800px}
.eyebrow{margin:0 0 15px}
h1{margin:0;font-size:clamp(36px,7vw,62px);line-height:1.03;letter-spacing:-.045em}
.lead{max-width:720px;margin:20px 0 25px;color:#bac8da;font-size:17px;line-height:1.7}
.session{display:inline-flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid #35506e;border-radius:999px;color:#cbd9e9;font-size:13px}
.status-dot{width:8px;height:8px;border-radius:50%;background:#d4ad5d;box-shadow:0 0 0 4px #d4ad5d20}
.session.is-ok .status-dot{background:#62c39c;box-shadow:0 0 0 4px #62c39c20}
.session.is-error .status-dot{background:#df7777;box-shadow:0 0 0 4px #df777720}
.notice{display:flex;align-items:flex-start;gap:15px;padding:19px;border:1px solid #315c58;border-radius:16px;background:#102c32}
.notice-icon{display:grid;flex:0 0 30px;width:30px;height:30px;place-items:center;border-radius:50%;background:#23594e;color:#b7f0d9;font-weight:900}
.notice h2,.module h2,.bottom h2{margin:0 0 8px;font-size:17px}
.notice p,.module p,.bottom p{margin:0;color:#b4c2d4;line-height:1.6;font-size:13px}
.agents-section{margin:30px 0}
.section-heading{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:15px}
.section-heading h2{margin:0;font-size:22px;letter-spacing:-.02em}
.registered-count{color:#9fb2c9;font-size:11px}
.agent-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.agent-card{padding:16px;border:1px solid #263c58;border-radius:13px;background:#0d1e34}
.agent-card h3{margin:0 0 7px;font-size:14px}
.agent-card p{min-height:42px;margin:0;color:#aebed2;font-size:12px;line-height:1.5}
.agent-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.agent-badge{padding:5px 7px;border-radius:5px;background:#1d344b;color:#b9cbe0;font-size:9px;letter-spacing:.05em}
.agent-badge.pending{background:#493a22;color:#ead19a}
.agent-loading{color:#9fb2c9;font-size:12px}
.agents-error{color:#e6aaaa;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:18px}
.module{min-height:205px;padding:21px;border:1px solid #253a55;border-radius:16px;background:#0d1e34}
.module-number{display:block;margin-bottom:26px;color:#d9bb7a;font-size:11px;letter-spacing:.1em}
.module h2{font-size:16px}
.module p{min-height:64px}
.tag{display:inline-block;margin-top:18px;padding:6px 8px;border-radius:6px;background:#1a2d45;color:#b9c9dc;font-size:10px}
.bottom{display:flex;align-items:center;justify-content:space-between;gap:22px;margin-top:22px;padding:25px;border:1px solid #2b405b;border-radius:16px;background:#0b1b30}
.bottom>div{max-width:660px}
.bottom h2{font-size:20px}
.bottom a{color:#e0c17e;text-decoration:none;font-size:13px;font-weight:700;white-space:nowrap}
footer{padding-top:24px;color:#788da9;font-size:11px;text-align:center}

.growth-panel{margin:30px 0;padding:24px;border:1px solid #35506e;border-radius:18px;background:linear-gradient(145deg,#10243c,#0b1b30)}
.growth-intro{max-width:760px;margin:0 0 20px;color:#b4c4d8;font-size:13px;line-height:1.65}
.growth-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
.form-group label{display:block;margin-bottom:7px;color:#c7d5e5;font-size:11px;font-weight:650}
.form-group input{width:100%;min-height:42px;padding:10px 12px;border:1px solid #344b67;border-radius:9px;background:#08172a;color:#f2f6fc;font:inherit;font-size:13px}
.form-group input:focus{outline:2px solid #d6b56c;outline-offset:2px}
.growth-actions{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
.primary-action,.secondary-action{min-height:40px;padding:10px 14px;border:0;border-radius:8px;font-weight:750;font-size:12px;cursor:pointer}
.primary-action{background:#d6b56c;color:#13233a}
.secondary-action{border:1px solid #415773;background:#172b43;color:#d5e0ed}
.form-feedback{grid-column:1/-1;margin:0;color:#9fb2c9;font-size:11px}
.growth-results{margin-top:20px;padding-top:20px;border-top:1px solid #2c425e}
.growth-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.growth-kpi{padding:15px;border:1px solid #314762;border-radius:11px;background:#0b1a2d}
.growth-kpi span,.growth-summary span{display:block;color:#9fb2c9;font-size:10px;line-height:1.5}
.growth-kpi strong{display:block;margin-top:7px;color:#f2d28d;font-size:24px}
.growth-summary{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:10px}
.growth-summary>div{padding:13px;border-radius:9px;background:#132941}
.growth-summary strong{display:block;margin-top:5px;color:#e7eef8;font-size:15px}
.growth-warning{margin:13px 0 0;padding:12px;border:1px solid #715c31;border-radius:9px;background:#30291c;color:#f0d99f;font-size:12px;line-height:1.55}
.growth-disclaimer{margin:12px 0 0;color:#8fa3bb;font-size:10px;line-height:1.6}
@media(max-width:700px){.growth-kpis{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.growth-panel{padding:17px}.growth-form,.growth-summary{grid-template-columns:1fr}.growth-actions{align-items:stretch;flex-direction:column}.growth-actions button{width:100%}}

@media(max-width:850px){.grid{grid-template-columns:repeat(2,1fr)}.agent-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.shell{width:min(100% - 28px,1120px);padding-top:18px}.environment{font-size:8px}.hero{padding:48px 0 30px}.lead{font-size:15px}.grid,.agent-grid{grid-template-columns:1fr}.module{min-height:auto}.module p{min-height:auto}.bottom{align-items:flex-start;flex-direction:column}.section-heading{align-items:flex-start;flex-direction:column}}
.forecast-panel{margin-top:28px;padding-top:25px;border-top:1px solid #2c425e}
.forecast-panel h3{margin:0;font-size:22px;letter-spacing:-.02em}
.mrr-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
.table-wrap{width:100%;margin-top:14px;overflow-x:auto;border:1px solid #314762;border-radius:10px}
.forecast-table{width:100%;min-width:610px;border-collapse:collapse;text-align:left}
.forecast-table th,.forecast-table td{padding:11px 13px;border-bottom:1px solid #273c56;white-space:nowrap;font-size:11px}
.forecast-table th{background:#132941;color:#b7c8dc;font-weight:700}
.forecast-table td{color:#e4edf8}
.forecast-table tbody tr:last-child td{border-bottom:0}
.forecast-table td:last-child{color:#f2d28d;font-weight:750}
@media(max-width:700px){.mrr-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}


.sales-panel{margin-top:28px;padding-top:25px;border-top:1px solid #2c425e}
.sales-panel h3{margin:0;font-size:22px;letter-spacing:-.02em}
.sales-panel select,.sales-panel textarea{width:100%;min-height:42px;padding:10px 12px;border:1px solid #344b67;border-radius:9px;background:#08172a;color:#f2f6fc;font:inherit;font-size:13px}
.sales-panel select:focus,.sales-panel textarea:focus{outline:2px solid #d6b56c;outline-offset:2px}
.sales-reference{grid-column:1/-1}
.sales-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
.sales-kpis .growth-kpi strong{font-size:18px}
@media(max-width:700px){.sales-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}

.pipeline-inputs{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:15px;border:1px solid #314762;border-radius:11px;background:#0b1a2d}
.pipeline-inputs-heading{grid-column:1/-1}
.pipeline-inputs-heading p:last-child{margin:5px 0 0;color:#9fb2c9;font-size:11px;line-height:1.55}
.pipeline-inputs .form-group{min-width:0}
.pipeline-coverage{margin-top:22px;padding-top:20px;border-top:1px solid #2c425e}
.pipeline-coverage h3{margin:0;font-size:20px;letter-spacing:-.02em}
.coverage-kpis{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:14px}
.coverage-kpis .growth-kpi strong{font-size:20px}
.coverage-kpis .growth-kpi small{display:block;margin-top:6px;color:#aebed1;font-size:10px;line-height:1.5}
@media(max-width:700px){.pipeline-inputs,.coverage-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.pipeline-inputs{grid-template-columns:1fr}.pipeline-coverage .section-heading{align-items:flex-start;flex-direction:column}}

.operating-panel{margin-top:28px;padding-top:25px;border-top:1px solid #2c425e}
.operating-panel h3{margin:0;font-size:22px;letter-spacing:-.02em}
.operating-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
.operating-panel .growth-warning{margin-top:14px}
@media(max-width:700px){.operating-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}

`;

const dashboardJs = `const statusElement=document.querySelector('#session-status');

async function loadSession(){
  if(!statusElement)return;
  try{
    const response=await fetch('/api/session',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{accept:'application/json'}});
    if(!response.ok)throw new Error('Sessão não autorizada.');
    const session=await response.json();
    if(session.authenticated!==true||session.actor!=='owner')throw new Error('Sessão não autorizada.');
    statusElement.classList.add('is-ok');
    statusElement.textContent='Sessão autenticada · proprietário';
  }catch{
    statusElement.classList.add('is-error');
    statusElement.textContent='Não foi possível confirmar a sessão. Atualize a autenticação.';
  }
}

async function loadAgents(){
  const grid=document.querySelector('#agent-grid');
  const count=document.querySelector('#agent-count');
  if(!grid||!count)return;
  try{
    const response=await fetch('/api/agents',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{accept:'application/json'}});
    if(!response.ok)throw new Error('Registro indisponível.');
    const result=await response.json();
    if(!Array.isArray(result.agents))throw new Error('Resposta inválida.');
    count.textContent=String(result.agents.length)+' agentes registrados · sem execução automática';
    grid.replaceChildren();
    for(const agent of result.agents){
      const card=document.createElement('article');
      card.className='agent-card';
      const heading=document.createElement('h3');
      heading.textContent=String(agent.name??'Agente sem nome');
      const description=document.createElement('p');
      description.textContent=String(agent.purpose??'Função não informada');
      const meta=document.createElement('div');
      meta.className='agent-meta';
      const state=document.createElement('span');
      state.className='agent-badge pending';
      state.textContent=agent.status==='registered_not_running'?'REGISTRADO · NÃO EXECUTA':'STATUS NÃO CONFIRMADO';
      const approval=document.createElement('span');
      approval.className='agent-badge';
      approval.textContent=agent.mayApprove===true?'APROVAÇÃO NÃO PERMITIDA':'SEM PODER DE APROVAÇÃO';
      meta.append(state,approval);
      card.append(heading,description,meta);
      grid.append(card);
    }
  }catch{
    count.textContent='Registro indisponível';
    grid.replaceChildren();
    const error=document.createElement('p');
    error.className='agents-error';
    error.textContent='Não foi possível consultar o registro de agentes.';
    grid.append(error);
  }
}


function setupGrowthCalculator(){
  const form=document.querySelector('#growth-form');
  const results=document.querySelector('#growth-results');
  const feedback=document.querySelector('#growth-feedback');
  if(!form||!results||!feedback)return;
  const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2});
  const read=(name)=>Number(new FormData(form).get(name));
  const show=(id,value)=>{const element=document.querySelector('#'+id);if(element)element.textContent=value;};
  let latestMrrBridge=null;
  form.addEventListener('submit',(event)=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const target=read('targetMonthlyRevenue');
    const current=read('currentMonthlyRevenue');
    const ticket=read('averageMonthlyTicket');
    const margin=read('contributionMarginRate')/100;
    const active=read('activeClients');
    const capacity=read('deliveryCapacityClients');
    const l2q=read('leadToQualified')/100;
    const q2p=read('qualifiedToProposal')/100;
    const p2w=read('proposalToWon')/100;
    const days=read('planningHorizonDays');
    const recurringShareRaw=String(new FormData(form).get('recurringRevenueShare')??'').trim();
    const recurringShare=recurringShareRaw===''?null:Number(recurringShareRaw)/100;
    const pipelineLeads=read('currentPipelineLeads');
    const pipelineQualified=read('currentPipelineQualified');
    const pipelineProposals=read('currentPipelineProposals');
    const values=[target,current,ticket,margin,active,capacity,l2q,q2p,p2w,days,pipelineLeads,pipelineQualified,pipelineProposals];
    if(values.some((value)=>!Number.isFinite(value))||target<=0||ticket<=0||current<0||margin<0||margin>1||active<0||capacity<0||!Number.isInteger(active)||!Number.isInteger(capacity)||l2q<=0||l2q>1||q2p<=0||q2p>1||p2w<=0||p2w>1||!Number.isInteger(days)||days<1||days>366||(recurringShare!==null&&(!Number.isFinite(recurringShare)||recurringShare<0||recurringShare>1))||[pipelineLeads,pipelineQualified,pipelineProposals].some(value=>!Number.isSafeInteger(value)||value<0||value>1000000)){
      feedback.textContent='Revise os valores: percentuais devem ficar acima de 0% e até 100%; clientes e prazo devem ser números válidos.';
      results.hidden=true;
      return;
    }
    const gap=Math.max(0,target-current);
    const wins=gap===0?0:Math.ceil(gap/ticket);
    const estimatedNewMrrPerMonth=recurringShare===null?null:Math.round((wins*ticket*recurringShare*30.4375/days+Number.EPSILON)*100)/100;
    latestMrrBridge=estimatedNewMrrPerMonth===null?null:{newMrrPerMonth:estimatedNewMrrPerMonth};
    show('growth-mrr-estimate',estimatedNewMrrPerMonth===null?'Percentual não informado':money.format(estimatedNewMrrPerMonth));
    const mrrBridgeButton=document.querySelector('#growth-use-mrr-target');
    if(mrrBridgeButton)mrrBridgeButton.disabled=estimatedNewMrrPerMonth===null||estimatedNewMrrPerMonth<=0;
    const mrrBridgeStatus=document.querySelector('#growth-mrr-transfer-status');
    if(mrrBridgeStatus){
      if(estimatedNewMrrPerMonth===null)mrrBridgeStatus.textContent='Sem percentual recorrente informado: nenhuma estimativa de MRR foi presumida.';
      else if(estimatedNewMrrPerMonth<=0)mrrBridgeStatus.textContent='A premissa informada resulta em MRR novo igual a zero; não há valor positivo para transferir.';
      else mrrBridgeStatus.textContent='Estimativa disponível com base no percentual informado e no ritmo médio do horizonte. Revise antes de transferir.';
    }
    const proposals=wins===0?0:Math.ceil(wins/p2w);
    const qualified=wins===0?0:Math.ceil(proposals/q2p);
    const leads=wins===0?0:Math.ceil(qualified/l2q);
    const slots=Math.max(0,capacity-active);
    const capacityGap=Math.max(0,wins-slots);
    const weekly=Math.ceil(leads*7/days);
    show('growth-wins',String(wins));
    show('growth-leads',String(leads));
    show('growth-proposals',String(proposals));
    show('growth-weekly',String(weekly));
    show('growth-gap',money.format(gap));
    show('growth-projected',money.format(current+wins*ticket));
    show('growth-contribution',money.format(gap*margin));
    show('growth-capacity-result',String(slots)+' vagas disponíveis');
    const coverageStages=[
      {key:'leads',available:pipelineLeads,required:leads,label:'leads',ids:['growth-coverage-leads','growth-coverage-leads-note']},
      {key:'qualifiedLeads',available:pipelineQualified,required:qualified,label:'qualificados',ids:['growth-coverage-qualified','growth-coverage-qualified-note']},
      {key:'proposals',available:pipelineProposals,required:proposals,label:'propostas',ids:['growth-coverage-proposals','growth-coverage-proposals-note']},
    ];
    const coverageGaps=[];
    let requiredStages=0;
    let coveredStages=0;
    for(const stage of coverageStages){
      const missing=Math.max(0,stage.required-stage.available);
      const pct=stage.required===0?100:Math.round((stage.available/stage.required)*1000)/10;
      if(stage.required>0)requiredStages+=1;
      if(stage.required===0||missing===0)coveredStages+=1;
      show(stage.ids[0],stage.available+' / '+stage.required);
      show(stage.ids[1],stage.required===0?'Não exigido pela meta':pct.toLocaleString('pt-BR')+'% coberto · '+missing+' faltando');
      if(missing>0)coverageGaps.push(missing+' '+stage.label);
    }
    const coverageStatus=document.querySelector('#growth-coverage-status');
    if(coverageStatus){
      if(requiredStages===0)coverageStatus.textContent='A receita atual já alcança a meta. As etapas de aquisição não são exigidas neste cenário.';
      else if(coverageGaps.length===0)coverageStatus.textContent='Cobertura quantitativa integral nas três etapas, conforme as contagens informadas. Isso não garante conversão nem fechamento.';
      else coverageStatus.textContent='Lacunas de cobertura: '+coverageGaps.join(', ')+'. Revise a geração e o avanço do funil antes de assumir que a meta está coberta.';
    }
    const warning=document.querySelector('#growth-warning');
    if(capacityGap>0){
      warning.textContent='Atenção: faltam '+capacityGap+' vagas de atendimento para comportar todos os novos clientes do cenário. Ajuste capacidade, prazo ou meta antes de acelerar vendas.';
      warning.hidden=false;
    }else if(gap===0){
      warning.textContent='A meta informada já foi alcançada pela receita atual. Revise retenção, margem e capacidade antes de definir a próxima meta.';
      warning.hidden=false;
    }else{
      warning.textContent='A capacidade informada comporta o cenário, desde que a estimativa de horas, equipe e complexidade por cliente esteja correta.';
      warning.hidden=false;
    }
    results.hidden=false;
    feedback.textContent='Cenário calculado localmente. Nenhum dado foi salvo ou enviado.';
  });
  form.addEventListener('reset',()=>{
    latestMrrBridge=null;
    results.hidden=true;
    feedback.textContent='Preencha as premissas para calcular o cenário.';
    const button=document.querySelector('#growth-use-mrr-target');
    if(button)button.disabled=true;
    const status=document.querySelector('#growth-mrr-transfer-status');
    if(status)status.textContent='Informe o percentual recorrente para habilitar a transferência. Não presumimos que todos os contratos serão recorrentes.';
  });
  form.addEventListener('input',()=>{
    latestMrrBridge=null;
    const button=document.querySelector('#growth-use-mrr-target');
    if(button)button.disabled=true;
    const status=document.querySelector('#growth-mrr-transfer-status');
    if(status)status.textContent='As premissas foram alteradas. Recalcule o plano antes de transferir o novo MRR.';
  });
  const mrrBridgeButton=document.querySelector('#growth-use-mrr-target');
  if(mrrBridgeButton){
    mrrBridgeButton.addEventListener('click',()=>{
      if(!latestMrrBridge||latestMrrBridge.newMrrPerMonth<=0)return;
      const newMrrInput=document.querySelector('#mrr-new');
      const mrrResults=document.querySelector('#mrr-results');
      const mrrFeedback=document.querySelector('#mrr-feedback');
      if(!newMrrInput)return;
      newMrrInput.value=String(latestMrrBridge.newMrrPerMonth);
      if(mrrResults)mrrResults.hidden=true;
      if(mrrFeedback)mrrFeedback.textContent='Novo MRR mensal copiado do plano de crescimento. Informe ou revise MRR atual, churn e horizonte antes de projetar.';
      const status=document.querySelector('#growth-mrr-transfer-status');
      if(status)status.textContent='Novo MRR mensal copiado apenas nesta página. Nenhum dado foi salvo ou enviado.';
    });
  }
}

function setupRecurringForecast(){
  const form=document.querySelector('#mrr-form');
  const results=document.querySelector('#mrr-results');
  const feedback=document.querySelector('#mrr-feedback');
  const tableBody=document.querySelector('#mrr-table-body');
  if(!form||!results||!feedback||!tableBody)return;
  const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2});
  const read=(name)=>Number(new FormData(form).get(name));
  const show=(id,value)=>{const element=document.querySelector('#'+id);if(element)element.textContent=value;};
  const round=(value)=>Math.round((value+Number.EPSILON)*100)/100;
  form.addEventListener('submit',(event)=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const startingMrr=read('startingMrr');
    const newMrr=read('newMrrPerMonth');
    const churnPercent=read('monthlyChurnRate');
    const months=read('months');
    const values=[startingMrr,newMrr,churnPercent,months];
    if(values.some((value)=>!Number.isFinite(value)||value<0||value>1000000000)
      ||churnPercent>100||!Number.isInteger(months)||months<1||months>36){
      feedback.textContent='Revise os valores: MRR não pode ser negativo, churn deve ficar entre 0% e 100% e o prazo entre 1 e 36 meses.';
      results.hidden=true;
      return;
    }
    const churnRate=churnPercent/100;
    let previous=round(startingMrr);
    let accumulatedChurn=0;
    const rows=[];
    for(let month=1;month<=months;month+=1){
      const retained=round(previous*(1-churnRate));
      const lost=round(previous-retained);
      const ending=round(retained+newMrr);
      accumulatedChurn=round(accumulatedChurn+lost);
      rows.push({month,starting:previous,retained,newMrr,ending});
      previous=ending;
    }
    const netChange=round(previous-startingMrr);
    show('mrr-ending',money.format(previous));
    show('mrr-change',(netChange>0?'+':'')+money.format(netChange));
    show('mrr-churn-total',money.format(accumulatedChurn));
    tableBody.replaceChildren();
    for(const row of rows){
      const tr=document.createElement('tr');
      const cells=[
        'Mês '+row.month,
        money.format(row.starting),
        money.format(row.retained),
        money.format(row.newMrr),
        money.format(row.ending),
      ];
      for(const value of cells){
        const td=document.createElement('td');
        td.textContent=value;
        tr.append(td);
      }
      tableBody.append(tr);
    }
    results.hidden=false;
    feedback.textContent='Projeção calculada localmente. Nenhum dado foi salvo ou enviado.';
  });
  form.addEventListener('reset',()=>{
    results.hidden=true;
    tableBody.replaceChildren();
    feedback.textContent='Informe o MRR atual, a entrada mensal e o churn para simular.';
  });
}

function setupOperatingSimulator(){
  const form=document.querySelector('#operating-form');
  const results=document.querySelector('#operating-results');
  const feedback=document.querySelector('#operating-feedback');
  if(!form||!results||!feedback)return;
  const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2});
  const read=(name)=>Number(new FormData(form).get(name));
  const show=(id,value)=>{const element=document.querySelector('#'+id);if(element)element.textContent=value;};
  const round=(value)=>Math.round((value+Number.EPSILON)*100)/100;
  let latestGrowthBridge=null;
  form.addEventListener('submit',(event)=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const revenue=read('monthlyRevenue');
    const fixed=read('fixedMonthlyCosts');
    const variableRate=read('variableCostRate')/100;
    const taxReserveRate=read('taxReserveRate')/100;
    const ownerDraw=read('ownerDrawTarget');
    const values=[revenue,fixed,variableRate,taxReserveRate,ownerDraw];
    if(values.some((value)=>!Number.isFinite(value)||value<0||value>1000000000)
      ||variableRate+taxReserveRate>=1){
      feedback.textContent='Revise os valores: custos e receita não podem ser negativos e a soma das taxas de custo variável e reserva tributária deve ser inferior a 100%.';
      results.hidden=true;
      return;
    }
    const contributionRate=1-variableRate-taxReserveRate;
    const variableCosts=round(revenue*variableRate);
    const taxReserve=round(revenue*taxReserveRate);
    const beforeDraw=round(revenue-variableCosts-taxReserve-fixed);
    const afterDraw=round(beforeDraw-ownerDraw);
    const breakEven=round(fixed/contributionRate);
    const revenueForDraw=round((fixed+ownerDraw)/contributionRate);
    const gap=round(Math.max(0,revenueForDraw-revenue));
    latestGrowthBridge={currentRevenue:round(revenue),targetRevenue:revenueForDraw};
    const bridgeButton=document.querySelector('#op-use-growth-target');
    if(bridgeButton)bridgeButton.disabled=revenueForDraw<=0;
    const bridgeStatus=document.querySelector('#op-growth-transfer-status');
    if(bridgeStatus)bridgeStatus.textContent=revenueForDraw>0?'Meta calculada. Copie a receita atual e a meta para o plano de crescimento quando estiver pronto.':'A receita necessária calculada é zero; informe uma meta positiva diretamente no plano de crescimento.';
    show('op-variable-costs',money.format(variableCosts));
    show('op-tax-reserve',money.format(taxReserve));
    show('op-before-draw',money.format(beforeDraw));
    show('op-after-draw',money.format(afterDraw));
    show('op-break-even',money.format(breakEven));
    show('op-revenue-for-draw',money.format(revenueForDraw));
    const status=document.querySelector('#op-status');
    if(beforeDraw<0){
      status.textContent='Resultado operacional negativo antes da retirada-alvo. Revise custos, receita e premissas antes de assumir compromissos.';
    }else if(afterDraw<0){
      status.textContent='A operação cobre os custos estimados, mas ainda não cobre integralmente a retirada-alvo. Falta '+money.format(gap)+' de receita mensal no cenário informado.';
    }else if(afterDraw===0){
      status.textContent='A receita do cenário cobre os custos estimados e atinge exatamente a retirada-alvo, sem sobra adicional.';
    }else{
      status.textContent='A operação cobre os custos estimados e a retirada-alvo, com saldo adicional de '+money.format(afterDraw)+'.';
    }
    results.hidden=false;
    feedback.textContent='Cenário calculado localmente. Nenhum dado foi salvo ou enviado.';
  });
  form.addEventListener('reset',()=>{
    latestGrowthBridge=null;
    results.hidden=true;
    feedback.textContent='Preencha os valores do mês para calcular o cenário.';
    const bridgeButton=document.querySelector('#op-use-growth-target');
    if(bridgeButton)bridgeButton.disabled=true;
    const bridgeStatus=document.querySelector('#op-growth-transfer-status');
    if(bridgeStatus)bridgeStatus.textContent='Após calcular, use o botão para transferir os dois valores localmente. Revise ticket, conversões e capacidade no plano.';
  });
  const bridgeButton=document.querySelector('#op-use-growth-target');
  if(bridgeButton){
    bridgeButton.addEventListener('click',()=>{
      if(!latestGrowthBridge||latestGrowthBridge.targetRevenue<=0)return;
      const targetInput=document.querySelector('#growth-target');
      const currentInput=document.querySelector('#growth-current');
      const growthResults=document.querySelector('#growth-results');
      const growthFeedback=document.querySelector('#growth-feedback');
      if(!targetInput||!currentInput)return;
      targetInput.value=String(latestGrowthBridge.targetRevenue);
      currentInput.value=String(latestGrowthBridge.currentRevenue);
      if(growthResults)growthResults.hidden=true;
      if(growthFeedback)growthFeedback.textContent='Receita atual e meta copiadas do simulador operacional. Revise ticket, conversões, prazo e capacidade antes de calcular.';
      const bridgeStatus=document.querySelector('#op-growth-transfer-status');
      if(bridgeStatus)bridgeStatus.textContent='Valores copiados apenas nesta página. Nenhum dado foi salvo ou enviado.';
    });
  }
}


function setupSalesQualification(){
  const form=document.querySelector('#sales-form');
  const results=document.querySelector('#sales-results');
  const feedback=document.querySelector('#sales-feedback');
  if(!form||!results||!feedback)return;
  const weights={fit:25,pain:20,urgency:20,budget:15,decisionAccess:10,recurringPotential:10};
  const labels={fit:'Aderência ao serviço',pain:'Intensidade do problema',urgency:'Urgência',budget:'Compatibilidade de orçamento',decisionAccess:'Acesso ao decisor',recurringPotential:'Potencial recorrente'};
  const actions={fit:'Validar aderência ao serviço',pain:'Entender o problema de negócio',urgency:'Confirmar prazo de decisão',budget:'Confirmar faixa de orçamento',decisionAccess:'Identificar decisor e processo',recurringPotential:'Validar necessidade recorrente'};
  const read=(name)=>new FormData(form).get(name);
  const show=(id,value)=>{const el=document.querySelector('#'+id);if(el)el.textContent=value;};
  form.addEventListener('submit',(event)=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const keys=Object.keys(weights);
    const ratings=Object.fromEntries(keys.map(key=>[key,Number(read(key))]));
    if(keys.some(key=>!Number.isInteger(ratings[key])||ratings[key]<0||ratings[key]>5)){
      feedback.textContent='Informe uma nota inteira de 0 a 5 em cada critério.';
      results.hidden=true;
      return;
    }
    const raw=String(read('evidenceRefs')||'').split(/\r?\n/).map(value=>value.trim()).filter(Boolean);
    if(raw.length>10||raw.some(value=>value.length>500||!/^https:\/\/[^\s]+$/i.test(value))){
      feedback.textContent='Use no máximo 10 referências HTTPS válidas, uma por linha. Não inclua dados pessoais ou links privados.';
      results.hidden=true;
      return;
    }
    const score=Math.round(keys.reduce((sum,key)=>sum+ratings[key]*weights[key]/5,0));
    const weakest=keys.reduce((a,b)=>ratings[b]<ratings[a]?b:a,keys[0]);
    const tier=raw.length===0?'Provisória':score>=75?'Candidata prioritária':score>=50?'Qualificação necessária':'Nutrição';
    show('sales-score',score+'/100');
    show('sales-tier',tier);
    show('sales-evidence-status',raw.length?'Anexadas · não verificadas':'Nenhuma · provisória');
    show('sales-next-action',actions[weakest]);
    show('sales-weakest',labels[weakest]);
    results.hidden=false;
    feedback.textContent='Triagem calculada localmente. Nenhum lead foi salvo, enriquecido ou contatado.';
  });
  form.addEventListener('reset',()=>{
    results.hidden=true;
    feedback.textContent='Preencha as seis notas. Não inclua dados pessoais, documentos fiscais, CPF/CNPJ ou informações confidenciais.';
  });
}


function setupExecutiveSnapshot(){
  const button=document.querySelector('#executive-refresh');
  const status=document.querySelector('#executive-status');
  const attention=document.querySelector('#executive-attention-list');
  if(!button||!status||!attention)return;
  const modules=[
    {key:'operating',form:'#operating-form',results:'#operating-results',value:'#op-after-draw',details:['#op-break-even','#op-revenue-for-draw'],note:'#op-status',title:'Resultado operacional'},
    {key:'growth',form:'#growth-form',results:'#growth-results',value:'#growth-projected',details:['#growth-gap','#growth-capacity-result'],note:'#growth-warning',title:'Meta de crescimento'},
    {key:'funnel',form:'#growth-form',results:'#growth-results',value:'#growth-coverage-status',details:['#growth-coverage-leads','#growth-coverage-qualified','#growth-coverage-proposals'],note:null,title:'Cobertura comercial'},
    {key:'mrr',form:'#mrr-form',results:'#mrr-results',value:'#mrr-ending',details:['#mrr-change','#mrr-churn-total'],note:null,title:'Receita recorrente'},
    {key:'sales',form:'#sales-form',results:'#sales-results',value:'#sales-score',details:['#sales-tier','#sales-next-action'],note:'#sales-evidence-status',title:'Triagem comercial'}
  ];
  const dirty=new Map();
  for(const module of modules){
    const form=document.querySelector(module.form);
    if(!form)continue;
    dirty.set(module.key,true);
    form.addEventListener('input',()=>{dirty.set(module.key,true);status.textContent='Há premissas alteradas. Recalcule os módulos e consolide novamente.';});
    form.addEventListener('change',()=>{dirty.set(module.key,true);status.textContent='Há premissas alteradas. Recalcule os módulos e consolide novamente.';});
    form.addEventListener('reset',()=>{dirty.set(module.key,true);status.textContent='Um ou mais módulos foram limpos. Consolide novamente após recalcular.';});
    form.addEventListener('submit',()=>{
      const result=document.querySelector(module.results);
      if(result&&!result.hidden&&form.checkValidity())dirty.set(module.key,false);
    });
  }
  const readText=(selector)=>{const el=document.querySelector(selector);return el?el.textContent.trim():'';};
  const setText=(selector,value)=>{const el=document.querySelector(selector);if(el)el.textContent=value;};
  const attentionItem=(text)=>{const li=document.createElement('li');li.textContent=text;attention.append(li);};
  button.addEventListener('click',()=>{
    const current=[];
    const issues=[];
    let freshCount=0;
    for(const module of modules){
      const result=document.querySelector(module.results);
      const fresh=Boolean(result&&!result.hidden&&dirty.get(module.key)===false);
      const state=fresh?'Atualizado':dirty.get(module.key)===false?'Indisponível':'Pendente';
      setText('#exec-'+module.key+'-state',state);
      if(!fresh){
        setText('#exec-'+module.key+'-value','—');
        setText('#exec-'+module.key+'-note',state==='Pendente'?'Calcule ou recalcule este módulo antes de consolidar.':'Resultado ainda não disponível.');
        continue;
      }
      freshCount+=1;
      const main=readText(module.value)||'—';
      const detailValues=module.details.map(readText).filter(Boolean);
      const note=module.note?readText(module.note):'';
      setText('#exec-'+module.key+'-value',main);
      setText('#exec-'+module.key+'-note',detailValues.concat(note?[note]:[]).join(' · ')||'Resultado atualizado.');
      if(module.key==='operating'&&(note.includes('negativo')||note.includes('ainda não cobre'))){
        issues.push('Resultado operacional: '+note);
      }
      if(module.key==='growth'&&note.includes('faltam')){
        issues.push('Capacidade de atendimento: '+note);
      }
      if(module.key==='funnel'&&main.toLocaleLowerCase('pt-BR').includes('lacunas')){
        issues.push('Cobertura comercial: '+main);
      }
      if(module.key==='sales'&&detailValues[0]==='Provisória'){
        issues.push('Triagem comercial permanece provisória: as referências públicas não foram verificadas.');
      }
    }
    attention.replaceChildren();
    if(issues.length===0&&freshCount===0){
      attentionItem('Nenhum módulo possui resultado recente. Calcule os simuladores necessários e consolide novamente.');
    }else if(issues.length===0){
      attentionItem('Nenhum alerta textual identificado nos resultados atualizados. Isso não garante desempenho, fechamento ou segurança financeira.');
    }else{
      for(const issue of issues)attentionItem(issue);
    }
    const pending=modules.length-freshCount;
    status.textContent='Consolidação concluída: '+freshCount+' de '+modules.length+' visões atualizadas; '+pending+' pendentes ou desatualizadas. Leitura local, sem salvar ou enviar dados.';
  });
}

setupSalesQualification();
setupGrowthCalculator();
setupRecurringForecast();
setupOperatingSimulator();
setupExecutiveSnapshot();
setupGrowthCalculator();
setupRecurringForecast();
setupOperatingSimulator();

loadSession();
loadAgents();`;

export const ADMIN_UI = Object.freeze({
  '/': { body: dashboardHtml, type: 'text/html; charset=utf-8' },
  '/index.html': { body: dashboardHtml, type: 'text/html; charset=utf-8' },
  '/app.css': { body: dashboardCss, type: 'text/css; charset=utf-8' },
  '/app.js': { body: dashboardJs, type: 'application/javascript; charset=utf-8' },
});
