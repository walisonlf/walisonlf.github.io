const statusElement = document.querySelector('#session-status');

async function loadSession() {
  if (!statusElement) return;

  try {
    const response = await fetch('/api/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Sessão não autorizada.');

    const session = await response.json();
    if (session.authenticated !== true || session.actor !== 'owner') {
      throw new Error('Sessão não autorizada.');
    }

    statusElement.classList.add('is-ok');
    statusElement.textContent = 'Sessão autenticada · proprietário';
  } catch {
    statusElement.classList.add('is-error');
    statusElement.textContent = 'Não foi possível confirmar a sessão. Atualize a autenticação.';
  }
}


function setHealthValue(id, value, state = 'unknown') {
  const element = document.querySelector('#' + id);
  if (!element) return;
  element.textContent = value;
  element.dataset.state = state;
}

async function loadHealth() {
  const summary = document.querySelector('#health-summary');
  if (!summary) return;

  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error('health_unavailable');

    const payload = await response.json();
    const health = payload?.diagnostics;
    if (!health || health.version !== 'WLF-HEALTH/1.0'
      || !['partial', 'degraded'].includes(health.status)
      || health.readOnly !== true || health.executionStarted !== false
      || !health.worker || !health.integrations || !health.audit
      || !health.agentGovernance || !health.externalActions
      || !Array.isArray(health.checks)) {
      throw new Error('health_payload_invalid');
    }

    setHealthValue(
      'health-worker',
      health.worker.state === 'responding_for_this_request'
        ? 'Respondendo nesta consulta'
        : 'Não observado',
      health.worker.state === 'responding_for_this_request' ? 'safe' : 'unknown',
    );

    const integrationLabels = {
      queue: { not_connected: 'Não conectada · declarado' },
      database: { not_provisioned: 'Não provisionado · declarado' },
      radar: { read_only_not_connected: 'Somente leitura · não conectado' },
      model: { not_enabled: 'Desativado · declarado' },
    };
    for (const [key, id] of [
      ['queue', 'health-queue'],
      ['database', 'health-database'],
      ['radar', 'health-radar'],
      ['model', 'health-model'],
    ]) {
      const integration = health.integrations[key];
      const labels = integrationLabels[key];
      const known = integration && integration.source === 'declared_configuration'
        && Object.prototype.hasOwnProperty.call(labels, integration.state);
      setHealthValue(
        id,
        known ? labels[integration.state] : 'Estado não verificado',
        known ? 'neutral' : 'unknown',
      );
    }

    const actionsKnown = health.externalActions.source === 'declared_configuration'
      && ['disabled', 'enabled_review_required'].includes(health.externalActions.state);
    setHealthValue(
      'health-external',
      actionsKnown
        ? (health.externalActions.state === 'disabled' ? 'Desativadas · declarado' : 'Ativadas · revisar')
        : 'Estado não verificado',
      actionsKnown
        ? (health.externalActions.state === 'disabled' ? 'safe' : 'warning')
        : 'unknown',
    );

    const governance = health.agentGovernance;
    const registeredKnown = Number.isSafeInteger(governance.registeredAgentCount)
      && governance.registeredAgentCount >= 0;
    setHealthValue(
      'health-agents',
      registeredKnown && governance.executionState === 'not_observed'
        ? governance.registeredAgentCount + ' registrados · execução não observada'
        : 'Estado não verificado',
      registeredKnown && governance.executionState === 'not_observed' ? 'neutral' : 'unknown',
    );

    const approvalKnown = Number.isSafeInteger(governance.agentApprovalPermissionCount)
      && governance.agentApprovalPermissionCount >= 0;
    setHealthValue(
      'health-approvals',
      approvalKnown
        ? governance.agentApprovalPermissionCount + ' permissões declaradas'
        : 'Estado não verificado',
      approvalKnown && governance.agentApprovalPermissionCount === 0 ? 'safe' : 'unknown',
    );

    setHealthValue(
      'health-governance',
      governance.status === 'valid'
        ? 'Válida · contrato estático'
        : governance.status === 'invalid'
          ? 'Inconsistências detectadas'
          : 'Não verificada',
      governance.status === 'valid' ? 'safe' : governance.status === 'invalid' ? 'warning' : 'unknown',
    );

    setHealthValue(
      'health-audit',
      health.audit.state === 'not_observed' && health.audit.source === 'local_d1_smoke_only'
        ? 'Não observada · D1 apenas local'
        : 'Estado não verificado',
      'unknown',
    );

    summary.textContent = health.status === 'partial'
      ? 'Snapshot parcial: resposta desta consulta observada; integrações são declarações; execução e auditoria de produção não são observadas.'
      : 'Snapshot degradado: há estados desconhecidos ou inconsistências. Revise antes de qualquer ampliação de autonomia.';
  } catch {
    for (const id of [
      'health-worker', 'health-queue', 'health-database', 'health-radar',
      'health-model', 'health-external', 'health-agents', 'health-approvals',
      'health-governance', 'health-audit',
    ]) setHealthValue(id, 'Não foi possível verificar', 'unknown');
    summary.textContent = 'Diagnóstico indisponível. Nenhum indicador foi presumido como saudável.';
  }
}

async function loadAgents() {
  const grid = document.querySelector('#agent-grid');
  const count = document.querySelector('#agent-count');
  const summary = document.querySelector('#agent-summary');
  const governance = document.querySelector('#agent-governance');
  if (!grid || !count || !summary) return;

  try {
    const response = await fetch('/api/agents', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error('agents_unavailable');

    const payload = await response.json();
    const agents = payload?.agents;
    const diagnostics = payload?.diagnostics;
    if (!Array.isArray(agents) || agents.length > 20
      || !agents.every((agent) => agent && typeof agent.id === 'string' && agent.id.length <= 64
        && typeof agent.name === 'string' && agent.name.length <= 120
        && typeof agent.purpose === 'string' && agent.purpose.length <= 300
        && typeof agent.mayApprove === 'boolean' && typeof agent.status === 'string')) {
      throw new Error('agents_payload_invalid');
    }

    const fragment = document.createDocumentFragment();
    let running = 0;
    let unknown = 0;
    let approvalCapable = 0;

    for (const agent of agents) {
      const card = document.createElement('article');
      card.className = 'agent-card';

      const name = document.createElement('h3');
      name.textContent = agent.name;

      const purpose = document.createElement('p');
      purpose.textContent = agent.purpose;

      const status = document.createElement('span');
      status.className = 'agent-status';
      if (agent.status === 'registered_not_observed') {
        status.textContent = 'Registrado · execução não observada';
      } else if (agent.status === 'running') {
        status.textContent = 'Em execução';
        running += 1;
      } else {
        status.textContent = 'Estado não reconhecido';
        unknown += 1;
      }

      const authority = document.createElement('small');
      authority.className = 'agent-authority';
      authority.textContent = agent.mayApprove
        ? 'Permissão de aprovação declarada · revisar'
        : 'Sem permissão de aprovação';
      authority.dataset.state = agent.mayApprove ? 'warning' : 'safe';
      if (agent.mayApprove) approvalCapable += 1;

      card.append(name, purpose, status, authority);
      fragment.append(card);
    }

    grid.replaceChildren(fragment);
    count.textContent = agents.length + ' registrados · ' + running + ' em execução';
    summary.textContent = agents.length === 0
      ? 'Nenhum agente foi retornado pelo catálogo. O estado deve ser investigado antes de considerar a camada operacional.'
      : unknown > 0
        ? unknown + ' agente(s) com estado não reconhecido. Revise o catálogo antes de interpretar o diagnóstico.'
        : approvalCapable > 0
        ? approvalCapable + ' agente(s) declaram permissão de aprovação; isso exige revisão de governança.'
        : 'Catálogo informativo. Agentes registrados não estão autorizados a executar tarefas ou aprovar decisões.';

    if (governance) {
      const numericFields = diagnostics
        && Number.isSafeInteger(diagnostics.expectedAgentCount)
        && Number.isSafeInteger(diagnostics.registeredAgentCount)
        && Number.isSafeInteger(diagnostics.agentApprovalPermissionCount)
        && Number.isSafeInteger(diagnostics.humanOwnerRouteCount);
      const executionIsNotClaimed = diagnostics?.executionState === 'not_observed'
        && diagnostics?.executionStarted === false;
      if (diagnostics && diagnostics.status === 'valid' && diagnostics.valid === true
        && numericFields && diagnostics.ownerIsAgent === false && executionIsNotClaimed) {
        governance.textContent = 'Governança íntegra · '
          + diagnostics.registeredAgentCount + '/' + diagnostics.expectedAgentCount
          + ' agentes · ' + diagnostics.agentApprovalPermissionCount
          + ' permissões de aprovação em agentes · ' + diagnostics.humanOwnerRouteCount
          + ' rotas reservadas ao responsável humano. Execução não observada por este diagnóstico.';
        governance.dataset.state = 'safe';
      } else if (diagnostics?.status === 'invalid') {
        governance.textContent = 'Atenção: inconsistências de catálogo, permissões ou roteamento foram detectadas. Revise o diagnóstico antes de qualquer ampliação de autonomia.';
        governance.dataset.state = 'warning';
      } else {
        governance.textContent = 'Não foi possível verificar a governança dos agentes. Nenhum estado íntegro foi presumido.';
        governance.dataset.state = 'unknown';
      }
    }
  } catch {
    grid.replaceChildren();
    count.textContent = 'Registro indisponível';
    summary.textContent = 'Não foi possível verificar os agentes. Nenhum estado ou permissão foi presumido.';
    if (governance) {
      governance.textContent = 'Diagnóstico de governança indisponível. Nenhum estado íntegro foi presumido.';
      governance.dataset.state = 'unknown';
    }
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


async function loadNeuraleseTasks() {
  const summary = document.querySelector('#tasks-summary');
  const tableBody = document.querySelector('#tasks-table-body');
  const refresh = document.querySelector('#tasks-refresh');
  if (!summary || !tableBody) return;

  if (refresh && refresh.dataset.bound !== 'true') {
    refresh.dataset.bound = 'true';
    refresh.addEventListener('click', () => loadNeuraleseTasks());
  }

  summary.textContent = 'Consultando auditoria somente leitura…';
  const placeholder = document.createElement('tr');
  const placeholderCell = document.createElement('td');
  placeholderCell.colSpan = 6;
  placeholderCell.textContent = 'Consultando estado da fila…';
  placeholder.append(placeholderCell);
  tableBody.replaceChildren(placeholder);

  try {
    const response = await fetch('/api/neuralese/tasks', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    const payload = await response.json();

    if (payload?.version !== 'WLF-NEURALESE-VIEW/1'
      || payload.readOnly !== true
      || payload.executionStarted !== false
      || !Array.isArray(payload.tasks)) {
      throw new Error('neuralese_view_invalid');
    }

    if (!response.ok || payload.valid !== true || payload.status !== 'valid') {
      tableBody.replaceChildren();
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 6;
      cell.textContent = payload.reason === 'd1_binding_not_configured'
        ? 'D1 ainda não está conectado ao Worker administrativo. Nenhum estado foi presumido.'
        : 'Auditoria indisponível ou inconsistente. Nenhum estado parcial foi exibido.';
      row.append(cell);
      tableBody.append(row);
      summary.textContent = 'Leitura indisponível · sem dados presumidos';
      return;
    }

    const stateLabels = {
      READY: 'Pronta · não executada',
      WAITING_APPROVAL: 'Aguardando aprovação',
      BLOCKED: 'Bloqueada',
      DUPLICATE: 'Duplicada',
      RUNNING: 'Em execução · evento observado',
      SUCCEEDED: 'Concluída · evento observado',
      FAILED: 'Falha · evento observado',
      REVIEW_REQUIRED: 'Revisão de auditoria',
    };
    const approvalLabels = {
      pending: 'Pendente',
      approved: 'Aprovada',
      rejected: 'Rejeitada',
      not_required: 'Não exigida',
      unknown: 'Não observada',
    };
    const executionLabels = {
      not_observed: 'Não observada',
      running: 'Em andamento · observada',
      succeeded: 'Sucesso · observado',
      failed: 'Falha · observada',
    };
    const fragment = document.createDocumentFragment();

    if (payload.tasks.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 6;
      cell.textContent = 'Nenhuma tarefa registrada na auditoria.';
      row.append(cell);
      fragment.append(row);
    } else {
      let renderedCount = 0;
      for (const task of payload.tasks) {
        if (!task || typeof task.taskId !== 'string'
          || typeof task.state !== 'string'
          || typeof task.approvalStatus !== 'string'
          || typeof task.executionStatus !== 'string'
          || typeof task.lastEvent !== 'string'
          || !Number.isSafeInteger(task.eventCount)) continue;

        const row = document.createElement('tr');
        const values = [
          task.taskId.slice(0, 8),
          stateLabels[task.state] || 'Estado não reconhecido',
          approvalLabels[task.approvalStatus] || 'Não observada',
          executionLabels[task.executionStatus] || 'Não observada',
          task.lastEvent,
          String(task.eventCount),
        ];
        for (const value of values) {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.append(cell);
        }
        fragment.append(row);
        renderedCount += 1;
      }
      if (renderedCount === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 6;
        cell.textContent = 'Nenhum registro de tarefa válido foi retornado.';
        row.append(cell);
        fragment.append(row);
      }
    }
    tableBody.replaceChildren(fragment);
    summary.textContent = payload.taskCount + ' tarefa(s) · ' + payload.totalRecords
      + ' evento(s) de auditoria · leitura somente';
  } catch {
    tableBody.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6;
    cell.textContent = 'Não foi possível consultar a projeção. Atualize a leitura mais tarde.';
    row.append(cell);
    tableBody.append(row);
    summary.textContent = 'Falha de consulta · nenhum dado alterado';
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

loadSession();
loadHealth();
loadAgents();
loadNeuraleseTasks();
