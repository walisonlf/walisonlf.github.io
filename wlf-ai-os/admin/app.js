const EXPECTED_ADMIN_WORKER_RELEASE = 'WLF-ADMIN-WORKER/2026.12.27.3';
const statusElement = document.querySelector('#session-status');
let previewD1Ready = false;

function isPreviewD1ConnectedAndAudited(d1) {
  return d1?.state === 'connected_audited'
    && d1.source === 'current_worker_d1_binding'
    && d1.readOnly === true
    && d1.executionStarted === false
    && d1.remoteWrites === false
    && d1.auditValid === true
    && Number.isSafeInteger(d1.migrationCount)
    && Number.isSafeInteger(d1.requiredMigrationCount)
    && d1.requiredMigrationCount > 0
    && d1.migrationCount >= d1.requiredMigrationCount
    && Array.isArray(d1.missingMigrations)
    && d1.missingMigrations.length === 0;
}

function isD1TaskSnapshotValid(d1) {
  return d1?.state === 'valid'
    && d1.persistent === true
    && d1.auditValid === true
    && d1.executionStarted === false
    && Number.isSafeInteger(d1.taskCount)
    && d1.taskCount >= 0
    && Number.isSafeInteger(d1.auditRecordCount)
    && d1.auditRecordCount >= 0;
}

function updateGoalMeasurementD1Status(d1, unavailable = false) {
  previewD1Ready = isPreviewD1ConnectedAndAudited(d1);
  const feedback = document.querySelector('#goal-measurement-feedback');
  const submit = document.querySelector('#goal-measurement-submit');
  if (submit) submit.disabled = !previewD1Ready;
  if (!feedback) return;
  const labels = {
    not_bound: 'binding DB ausente',
    probe_failed: 'probe de leitura falhou',
    migration_ledger_unavailable: 'ledger de migrations indisponível',
    migrations_incomplete: 'migrations pendentes',
    executor_schema_incomplete: 'schema obrigatório incompleto',
    audit_invalid: 'auditoria inválida',
    audit_unavailable: 'auditoria indisponível',
    probe_or_schema_query_failed: 'consulta ao D1 indisponível',
  };
  if (previewD1Ready) {
    feedback.textContent = 'D1 do preview conectado e auditado · ' + d1.migrationCount
      + '/' + d1.requiredMigrationCount + ' migrations · somente leitura no diagnóstico.';
    feedback.dataset.state = 'success';
  } else {
    feedback.textContent = unavailable
      ? 'Não foi possível verificar o D1 agora. O formulário permanece bloqueado até uma nova verificação.'
      : 'Medições bloqueadas: ' + (labels[d1?.state] || 'estado do D1 não verificado')
        + '. Nenhuma gravação foi iniciada.';
    feedback.dataset.state = 'warning';
  }
}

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

let healthRefreshing = false;
async function loadHealth() {
  const summary = document.querySelector('#health-summary');
  if (!summary || healthRefreshing) return;
  healthRefreshing = true;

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
    const runtime = payload?.runtime;
    if (!health || health.version !== 'WLF-HEALTH/1.1'
      || !['partial', 'degraded'].includes(health.status)
      || health.readOnly !== true || health.executionStarted !== false
      || !health.worker || !health.integrations || !health.audit
      || !health.agentGovernance || !health.externalActions
      || !Array.isArray(health.checks)) {
      throw new Error('health_payload_invalid');
    }

    const generatedAt = typeof payload.generatedAt === 'string' && Number.isFinite(Date.parse(payload.generatedAt))
      ? payload.generatedAt : null;
    if (!generatedAt || runtime?.generatedAt !== generatedAt) throw new Error('health_timestamp_invalid');
    const releaseId = typeof runtime?.release?.id === 'string' ? runtime.release.id : null;
    const releaseVersion = typeof runtime?.release?.version === 'string' ? runtime.release.version : releaseId;
    const releaseMatches = releaseVersion === EXPECTED_ADMIN_WORKER_RELEASE;
    setHealthValue(
      'health-worker',
      health.worker.state === 'responding_for_this_request'
        ? 'Respondendo nesta consulta' + (releaseId ? ' · build ' + releaseId : ' · build não informado')
          + ' · commit ' + (runtime?.release?.commit || 'não informado')
          + ' · versão Cloudflare ' + (runtime?.release?.versionId || 'não informada')
        : 'Não observado',
      health.worker.state === 'responding_for_this_request' ? (releaseMatches ? 'safe' : 'warning') : 'unknown',
    );

    const radarSnapshot = runtime?.radarSnapshot;
    const radarSnapshotAvailable = radarSnapshot?.protocol === 'WLF-RADAR-SNAPSHOT/1'
      && radarSnapshot.source === 'https://wlfsolucoesfiscais.online/radar-status.json'
      && radarSnapshot.freshness === 'live_public_site_status_fetch'
      && ['complete', 'partial', 'failed'].includes(radarSnapshot.status)
      && Number.isFinite(Date.parse(radarSnapshot.retrievedAt || ''))
      && ['fresh', 'stale', 'clock_skew'].includes(radarSnapshot.collectionFreshness)
      && Array.isArray(radarSnapshot.sources)
      && radarSnapshot.sources.length === radarSnapshot.activeSources
      && radarSnapshot.sources.filter((source) => source?.ok === true).length === radarSnapshot.successfulSources;
    const radarFailedSources = radarSnapshotAvailable ? radarSnapshot.sources.filter((source) => source.ok !== true) : [];
    const collectionLabels = { complete: 'Completa', partial: 'Parcial', failed: 'Falhada' };
    const freshnessLabels = { fresh: 'Recente', stale: 'Desatualizada', clock_skew: 'Relógio inconsistente' };
    setHealthValue('health-radar', radarSnapshotAvailable
      ? 'Disponível · consultado em ' + new Date(radarSnapshot.retrievedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
      : 'Indisponível · leitura ao vivo não confirmada', radarSnapshotAvailable ? 'safe' : 'unknown');
    setHealthValue('health-radar-collection', radarSnapshotAvailable
      ? collectionLabels[radarSnapshot.status] : 'Não verificada', !radarSnapshotAvailable ? 'unknown' : radarSnapshot.status === 'complete' ? 'safe' : 'warning');
    setHealthValue('health-radar-sources', radarSnapshotAvailable
      ? radarSnapshot.successfulSources + '/' + radarSnapshot.activeSources + ' responderam · ' + radarFailedSources.length + ' falharam'
      : 'Não verificadas', !radarSnapshotAvailable ? 'unknown' : radarFailedSources.length ? 'warning' : 'neutral');
    setHealthValue('health-radar-freshness', radarSnapshotAvailable
      ? freshnessLabels[radarSnapshot.collectionFreshness] : 'Não verificada',
      !radarSnapshotAvailable ? 'unknown' : radarSnapshot.collectionFreshness === 'fresh' ? 'safe' : 'warning');

    const integrationLabels = {
      queue: { not_connected: 'Não conectada · declarado' },
      database: { not_provisioned: 'Não provisionado · declarado', binding_present_not_verified: 'Binding presente · conexão não verificada', connected_audited: 'Conectado e auditado · probe do Worker' },
      model: { not_enabled: 'Desativado · declarado' },
    };
    for (const [key, id] of [
      ['queue', 'health-queue'],
      ['database', 'health-database'],
      ['model', 'health-model'],
    ]) {
      const integration = health.integrations[key];
      const labels = integrationLabels[key];
      const known = integration && Object.prototype.hasOwnProperty.call(labels, integration.state)
        && (integration.source === 'declared_configuration'
          || key === 'database' && integration.source === 'current_worker_d1_binding' && integration.state === 'connected_audited');
      setHealthValue(
        id,
        known ? labels[integration.state] : 'Estado não verificado',
        known ? 'neutral' : 'unknown',
      );
    }

    const modelProvider = runtime?.modelProvider;
    const modelStateLabels = {
      disabled: 'Desativado · flag OFF',
      router_disabled: 'Bloqueado · Model Router OFF',
      provider_not_authorized: 'Bloqueado · provedor não autorizado',
      kill_switch_on: 'Bloqueado · kill switch ON',
      free_plan_unconfirmed: 'Bloqueado · plano Free não confirmado',
      binding_missing: 'Binding AI ausente',
      budget_store_unavailable: 'Orçamento D1 indisponível',
      ready: 'Pronto · aguardando diagnóstico',
    };
    const modelProviderKnown = modelProvider && Object.hasOwn(modelStateLabels, modelProvider.state)
      && modelProvider.externalFallback === false && modelProvider.paidSpendUsd === 0;
    setHealthValue('health-model',
      modelProviderKnown ? modelStateLabels[modelProvider.state] : 'Estado do provedor não verificado',
      modelProviderKnown ? (modelProvider.state === 'ready' ? 'safe' : 'neutral') : 'unknown');

    const agentEvidence = runtime?.agentEvidence;
    const reasoning = agentEvidence?.modelReasoning;
    const reasoningKnown = reasoning && ['real_inference_observed', 'not_observed', 'not_verified'].includes(reasoning.state);
    const reasoningText = reasoningKnown && reasoning.state === 'real_inference_observed'
      ? String(reasoning.successfulCalls) + ' inferência(s) real(is) · último agente: ' + String(reasoning.lastAgentId || 'não informado')
        + (Number.isSafeInteger(reasoning.lastSuccessAt) ? ' · ' + new Date(reasoning.lastSuccessAt).toLocaleString('pt-BR') : '')
      : reasoningKnown && reasoning.state === 'not_observed' ? 'Nenhuma inferência real persistida'
        : 'Não verificado';
    setHealthValue('health-model-reasoning', reasoningText,
      reasoningKnown && reasoning.state === 'real_inference_observed' ? 'safe' : reasoningKnown && reasoning.state === 'not_observed' ? 'neutral' : 'unknown');

    const tools = agentEvidence?.tools;
    setHealthValue('health-tools',
      tools?.state === 'not_supported_by_model_protocol' ? 'Não suportado pelo contrato WLF-MODEL/1.0' : 'Não verificado',
      tools?.state === 'not_supported_by_model_protocol' ? 'neutral' : 'unknown');

    const businessTasks = agentEvidence?.businessTasks;
    const taskEvidenceKnown = businessTasks && (businessTasks.state === 'not_verified' && businessTasks.source === 'd1_read_only_task_ledger'
      || ['observed', 'none_observed'].includes(businessTasks.state) && businessTasks.source === 'validated_d1_execution_audit');
    setHealthValue('health-business-tasks',
      taskEvidenceKnown && businessTasks.state === 'observed'
        ? String(businessTasks.executionObservedCount) + ' execução(ões) auditada(s) · ' + String(businessTasks.taskCount) + ' tarefa(s) no D1'
        : taskEvidenceKnown && businessTasks.state === 'none_observed'
          ? '0 execuções observadas · ledger D1 validado'
          : 'Não verificadas · ledger D1 indisponível',
      taskEvidenceKnown && businessTasks.state === 'observed' ? 'safe' : taskEvidenceKnown && businessTasks.state === 'none_observed' ? 'neutral' : 'unknown');

    const diagnosticButton = document.querySelector('#model-diagnostic-run');
    if (diagnosticButton) diagnosticButton.disabled = modelProvider?.state !== 'ready';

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
      registeredKnown && governance.executionState === 'internal_cycles_observed'
        ? governance.registeredAgentCount + ' registrados · ' + governance.agentsWithCycleCount + ' com ciclo · ' + governance.cyclesObservedCount + ' registros D1'
        : registeredKnown && governance.executionState === 'not_observed'
          ? governance.registeredAgentCount + ' registrados · nenhum ciclo persistido observado'
          : 'Estado não verificado',
      registeredKnown && ['internal_cycles_observed', 'not_observed'].includes(governance.executionState)
        ? (governance.executionState === 'internal_cycles_observed' ? 'safe' : 'neutral') : 'unknown',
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

    const d1 = runtime?.database;
    const d1Ready = isPreviewD1ConnectedAndAudited(d1);
    updateGoalMeasurementD1Status(d1);
    if (d1Ready) {
      setHealthValue('health-database', 'Conectado · ' + d1.migrationCount + ' migrations e auditoria válida', 'safe');
      setHealthValue('health-audit', d1.auditRecordCount + ' evento(s) · cadeia válida no D1 de preview', 'safe');
    } else {
      const labels = { not_bound:'Binding DB ausente', migrations_incomplete:'Migrations pendentes',
        executor_schema_incomplete:'Schema executor incompleto', audit_invalid:'Auditoria inválida',
        audit_unavailable:'Auditoria indisponível', probe_failed:'Probe D1 falhou',
        migration_ledger_unavailable:'Ledger de migrations indisponível',
        probe_or_schema_query_failed:'D1 indisponível' };
      setHealthValue('health-database', labels[d1?.state] || 'Estado D1 não verificado', 'unknown');
      setHealthValue('health-audit', d1?.auditValid === false ? 'Não validada · falha fechada' : 'Não verificada', 'unknown');
    }
    const boundary = runtime?.approvalBoundary;
    const boundarySafe = boundary?.protocol === 'WLF-OWNER-APPROVAL/1'
      && boundary.state === 'prepared_not_routed'
      && boundary.nonceIssueEnabled === false && boundary.nonceConsumeEnabled === false
      && boundary.sensitiveHandlersEnabled === false && boundary.executorNonceEndpointExposed === false
      && boundary.humanOwnerRequired === true && boundary.agentSelfApprovalAllowed === false
      && boundary.accessBoundNonce === true && boundary.payloadHashBound === true
      && boundary.atomicConsumeWithLeaseAuditPrepared === true
      && boundary.atomicConsumeWithLeaseAuditEnabled === false && boundary.executorRuntimeWired === false;
    setHealthValue('health-approvals', boundarySafe
      ? 'Preparada · nonce e handlers OFF' : 'Fronteira R2/R3 não verificada', 'unknown');
    setHealthValue('health-approval-atomicity', boundarySafe
      ? 'Preparada no D1 · runtime OFF' : 'Não verificada', 'unknown');
    setHealthValue('health-agent-approval', boundarySafe
      ? 'Bloqueada · somente Walison aprova' : 'Não verificada', 'unknown');

    summary.textContent = d1Ready
      ? 'D1 de preview verificado em leitura: migrations, tabelas de reserva e cadeia de auditoria. Nenhuma execução ou gravação foi iniciada.'
      : 'Diagnóstico autenticado. D1 permanece não verificado ou incompleto; nenhuma execução ou gravação foi iniciada.';
  } catch {
    for (const id of [
      'health-worker', 'health-queue', 'health-database', 'health-radar',
      'health-radar-collection', 'health-radar-sources', 'health-radar-freshness',
      'health-model', 'health-external', 'health-agents', 'health-approvals',
      'health-governance', 'health-audit', 'health-approval-atomicity', 'health-agent-approval',
    ]) setHealthValue(id, 'Não foi possível verificar', 'unknown');
    updateGoalMeasurementD1Status(null, true);
    summary.textContent = 'Diagnóstico indisponível. Nenhum indicador foi presumido como saudável.';
  } finally {
    healthRefreshing = false;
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
    const runtimeExecution = payload?.runtimeExecution;
    if (!Array.isArray(agents) || agents.length > 20
      || !agents.every((agent) => agent && typeof agent.id === 'string' && agent.id.length <= 64
        && typeof agent.name === 'string' && agent.name.length <= 120
        && typeof agent.purpose === 'string' && agent.purpose.length <= 300
        && typeof agent.mayApprove === 'boolean' && typeof agent.status === 'string')) {
      throw new Error('agents_payload_invalid');
    }

    const fragment = document.createDocumentFragment();
    let observed = 0;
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
      if (agent.status === 'COMPLETED') {
        status.textContent = 'Ciclo interno concluído';
      } else if (agent.status === 'WAITING_FOR_EVIDENCE') {
        status.textContent = 'Aguardando evidência real';
      } else if (agent.status === 'FAILED') {
        status.textContent = 'Falha no ciclo · investigar';
        unknown += 1;
      } else if (agent.status === 'DUPLICATE') {
        status.textContent = 'Ciclo já registrado · idempotente';
      } else if (agent.status === 'not_yet_scheduled') {
        status.textContent = 'Registrado · aguardando primeiro ciclo';
      } else if (agent.status === 'registered_not_observed' || agent.status === 'not_observed') {
        status.textContent = 'Registrado · execução não observada';
      } else {
        status.textContent = 'Estado não reconhecido';
        unknown += 1;
      }
      if (agent.lastCycle?.completedAt) {
        observed += 1;
        const lastCycle = document.createElement('small');
        lastCycle.className = 'agent-last-cycle';
        lastCycle.textContent = 'Último ciclo: ' + new Date(agent.lastCycle.completedAt).toLocaleString('pt-BR');
        card.append(lastCycle);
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
    count.textContent = agents.length + ' registrados · ' + observed + ' com último ciclo persistido';
    summary.textContent = agents.length === 0
      ? 'Nenhum agente foi retornado pelo catálogo. O estado deve ser investigado antes de considerar a camada operacional.'
      : unknown > 0
        ? unknown + ' agente(s) com estado não reconhecido. Revise o catálogo antes de interpretar o diagnóstico.'
        : approvalCapable > 0
        ? approvalCapable + ' agente(s) declaram permissão de aprovação; isso exige revisão de governança.'
        : runtimeExecution?.observed === true
          ? 'Ciclos internos determinísticos observados no ledger D1 (' + runtimeExecution.recordsObserved + ' registros; ' + runtimeExecution.agentsWithCycle + ' agentes). Aguardando evidência significa ausência de insumo comercial validado; nenhuma aprovação ou ação externa é executada.'
          : 'Nenhum ciclo persistido foi observado neste ledger. O catálogo e a autorização de capacidades não substituem evidência de execução remota.';

    if (governance) {
      const numericFields = diagnostics
        && Number.isSafeInteger(diagnostics.expectedAgentCount)
        && Number.isSafeInteger(diagnostics.registeredAgentCount)
        && Number.isSafeInteger(diagnostics.agentApprovalPermissionCount)
        && Number.isSafeInteger(diagnostics.humanOwnerRouteCount);
      if (diagnostics && diagnostics.status === 'valid' && diagnostics.valid === true
        && numericFields && diagnostics.ownerIsAgent === false) {
        governance.textContent = 'Governança estática íntegra · '
          + diagnostics.registeredAgentCount + '/' + diagnostics.expectedAgentCount
          + ' agentes · ' + diagnostics.agentApprovalPermissionCount
          + ' permissões de aprovação em agentes · ' + diagnostics.humanOwnerRouteCount
          + ' rotas reservadas ao responsável humano. '
          + (runtimeExecution?.observed === true
            ? 'Execução interna comprovada por ' + runtimeExecution.recordsObserved + ' registros D1.'
            : 'Nenhum ciclo remoto persistido observado.');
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
  const worklist=document.querySelector('#executive-worklist');
  if(!button||!status||!attention||!worklist)return;

  const set=(selector,value)=>{
    const el=document.querySelector(selector);
    if(el)el.textContent=String(value);
  };
  const fmtMoney=(value)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}).format(Number(value||0));
  const addAttention=(text)=>{
    const li=document.createElement('li');
    li.textContent=text;
    attention.append(li);
  };
  const addField=(card,label,value)=>{
    const p=document.createElement('p');
    const strong=document.createElement('strong');
    strong.textContent=label+': ';
    const span=document.createElement('span');
    span.textContent=String(value);
    p.append(strong,span);
    card.append(p);
  };
  const timeLabel=(value)=>{
    if(!value)return 'Não registrado';
    const date=new Date(value);
    return Number.isNaN(date.getTime())?'Data inválida':date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
  };

  let refreshing=false;
  async function refresh(){
    if(refreshing)return;
    refreshing=true;
    button.disabled=true;
    status.dataset.state='neutral';
    status.textContent='Lendo snapshot executivo autenticado…';
    try{
      const response=await fetch('/api/operations',{
        method:'GET',credentials:'same-origin',cache:'no-store',
        headers:{accept:'application/json'}
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok||data.protocol!=='WLF-EXECUTIVE-OPERATIONS/1'
        ||!data.goals||!Array.isArray(data.goals.goals)
        ||!Array.isArray(data.agents?.registered)
        ||!Array.isArray(data.queue?.workplan?.tasks)
        ||data.radarSnapshot?.protocol!=='WLF-RADAR-SNAPSHOT/1'
        ||!Array.isArray(data.radarSnapshot?.sources)
        ||typeof data.generatedAt!=='string'||!Number.isFinite(Date.parse(data.generatedAt))
        ||typeof data.release!=='string'
        ||!data.routines||!data.learning||!data.guardrails||!data.pilot){
        throw new Error(data.error||'snapshot_unavailable');
      }

      const goals=data.goals.goals;
      const commercial=goals.filter(g=>g.id.startsWith('growth.'));
      const active=goals.filter(g=>g.state==='active_manual_tracking').length;
      const measured=goals.filter(g=>g.measured===true).length;
      const work=data.queue.workplan;
      const tasks=work.tasks;
      const d1=data.queue.d1||{};
      const d1Valid=isD1TaskSnapshotValid(d1);
      const ramp=goals.find(g=>g.id==='operations.delivery-capacity')?.monthlyTargets||[];
      const revenue=goals.find(g=>g.id==='growth.monthly-revenue')?.monthlyTargets||[];
      const mrr=goals.find(g=>g.id==='growth.recurring-revenue')?.monthlyTargets||[];
      const funnel=goals.find(g=>g.id==='growth.sales-funnel')?.monthlyTargets||[];
      const routine=data.routines;
      const cfg=routine.configuration||{};
      const ledger=routine.ledger||{};
      const lastRun=Array.isArray(ledger.records)&&ledger.records.length?ledger.records[0]:null;
      const radar=data.radarSnapshot;
      const learning=data.learning;
      const evals=learning.evaluation||{};
      const radarAvailable=radar.freshness==='live_public_site_status_fetch'
        && ['complete','partial','failed'].includes(radar.status)
        && Number.isFinite(Date.parse(radar.retrievedAt||''))
        && ['fresh','stale','clock_skew'].includes(radar.collectionFreshness)
        && radar.sources.length===radar.activeSources
        && radar.sources.filter(s=>s?.ok===true).length===radar.successfulSources;
      const radarFresh=radarAvailable&&radar.collectionFreshness==='fresh';
      const failedSources=radarAvailable?radar.sources.filter(s=>s.ok!==true):[];
      const respondedSources=radarAvailable?radar.sources.filter(s=>s.ok===true):[];
      const collectionLabels={complete:'completa',partial:'parcial',failed:'falhada'};
      const freshnessLabels={fresh:'recente',stale:'desatualizada',clock_skew:'relógio inconsistente'};
      const totalRead=radar.sources.reduce((sum,s)=>sum+Number(s.itemsRead||0),0);

      set('#exec-operating-state',goals.length+' metas no registro');
      set('#exec-operating-value',active+' em acompanhamento manual');
      set('#exec-operating-note',measured+' baselines medidos; '+(goals.length-measured)+' ainda não medidos. Metas acompanhadas não significam resultados realizados.');
      set('#exec-growth-state','Meta · não realizado');
      set('#exec-growth-value',ramp.map(x=>x.newClientsMax??x.newClients??0).join(' / ')+' novos clientes');
      set('#exec-growth-note','Receita pontual pretendida: '+revenue.map(x=>fmtMoney(x.grossOneOffRevenueBrl)).join(' / ')+'. Teto: 2 novos/mês; até 2 entregas simultâneas.');
      set('#exec-funnel-state','Premissas · não medido');
      set('#exec-funnel-value',funnel.map(x=>[x.leads,x.qualified,x.proposals,x.wins].join('/')).join(' · '));
      set('#exec-funnel-note','Ordem: leads / qualificados / propostas / ganhos. Taxas iniciais 20% / 50% / 25%; substituir por taxas observadas.');
      set('#exec-mrr-state','Premissa ajustável');
      set('#exec-mrr-value',mrr.map(x=>fmtMoney(x.mrrBrl)).join(' / '));
      set('#exec-mrr-note','MRR pretendido M1/M2/M3. R$ 250 por contrato/mês é premissa, não preço publicado nem MRR contratado.');
      set('#exec-sales-state','Plano operacional versionado');
      set('#exec-sales-value',tasks.length+' ações planejadas');
      set('#exec-sales-note','Plano no código, não é fila executável. Registro D1: '+(d1Valid?String(d1.taskCount)+' tarefa(s) persistida(s)':'não verificado')+'. Cloudflare Queue não conectada.');

      attention.replaceChildren();
      addAttention('Agentes: '+data.agents.count+' registrados; ciclos internos no ledger D1 '+(data.agents.cyclesObserved?'observados':'ainda não observados')+'; executor de tarefas de negócio e autoaprovação bloqueados.');
      if(radarAvailable) addAttention('Radar: snapshot disponível; coleta '+collectionLabels[radar.status]+'; '+radar.successfulSources+'/'+radar.activeSources+' fontes responderam e '+failedSources.length+' falharam; atualidade '+freshnessLabels[radar.collectionFreshness]+'.');
      else addAttention('Radar: snapshot indisponível; leitura ao vivo falhou e nenhum dado antigo foi usado.');
      addAttention('Radar agente: '+(data.radarAgent?.executionHistoryPersisted===true?'ciclo interno persistido no D1':data.radarAgent?.executionObserved===true?'ciclo observado sem ledger válido':'sem ciclo persistido')+'; coletor e agente são separados; efeitos externos '+(data.radarAgent?.externalEffects===true?'habilitados':'desativados')+'.');
      addAttention('D1/NEURALESE: '+(d1Valid?'integridade válida, '+d1.taskCount+' tarefas persistidas e '+d1.auditRecordCount+' eventos de auditoria.':'snapshot de tarefas D1 não validado ('+(d1.state||'desconhecido')+'); não confundir com as '+tasks.length+' tarefas versionadas do plano operacional.'));
      addAttention('Rotinas R0/R1: '+(cfg.enabled?'habilitadas por configuração':'pausadas')+'; kill switch '+(cfg.killSwitch||'não verificado')+'; último registro '+(lastRun?lastRun.routineId+' · '+lastRun.status+' · '+timeLabel(lastRun.completedAtMs):'nenhuma execução persistida observada')+'.');
      addAttention('Próxima rotina prevista: '+(cfg.schedule||'sem agenda declarada')+'; execução remota só é comprovada pelo ledger autenticado.');
      if(radarAvailable){
        addAttention('Radar: snapshot consultado em '+timeLabel(radar.retrievedAt)+'; coleta '+collectionLabels[radar.status]+'; '+respondedSources.length+'/'+radar.activeSources+' fontes responderam; '+failedSources.length+' falharam; '+totalRead+' itens lidos; '+radar.newItemsLastCollection+' novos; '+(radar.uniqueItemsInIndex??'não informado')+' itens únicos.');
        addAttention('Radar atualidade: '+freshnessLabels[radar.collectionFreshness]+' ('+Math.round(Number(radar.collectionAgeMs||0)/60000)+' min; relógio negativo não é mascarado); última tentativa '+timeLabel(radar.lastAttemptAt)+'.');
        addAttention('Último sucesso integral (histórico, não estado atual): '+timeLabel(radar.lastCompleteCollectionAt)+'; próxima janela prevista: '+timeLabel(radar.nextScheduledCollectionAt)+'.');
      }else{
        addAttention('Radar indisponível: a leitura ao vivo do endpoint público falhou ('+(radar.reason||'motivo não informado')+'). Nenhum snapshot antigo foi usado.');
      }
      if(failedSources.length) addAttention('Fontes com falha: '+failedSources.map(s=>s.name+' ('+(s.error||'erro não informado')+')').join('; ')+'.');
      addAttention('Aprendizado: '+learning.lessonCount+' lições; '+(evals.passCount??0)+'/'+(evals.total??0)+' evals sintéticas nesta consulta; '+(learning.pendingProposalCount??0)+' propostas pendentes; aprovação e aplicação automáticas bloqueadas.');
      addAttention('Guardrails: R2/R3, nonce, MCP e efeitos externos permanecem bloqueados conforme configuração; gasto pago declarado R$ 0, sem instrumentação de fatura nesta API.');
      addAttention('Próximas ações: revisar funil e capacidade semanalmente; validar fontes Radar; conferir smoke após publicação; revisar propostas e metas com Walison.');

      worklist.replaceChildren();
      for(const task of tasks){
        const card=document.createElement('article');
        card.className='task-card';
        const title=document.createElement('h3');
        title.textContent=task.title;
        const state=document.createElement('span');
        state.className='task-meta';
        state.textContent=task.state==='planned_manual'?'Planejada · acompanhamento manual':task.state;
        card.append(title,state);
        addField(card,'Agente',task.agent);
        addField(card,'Prioridade / cadência',task.priority+' · '+task.cadence);
        addField(card,'Entrada',task.input);
        addField(card,'Saída esperada',task.expectedOutput);
        addField(card,'Conclusão',task.completion);
        addField(card,'Aprovação',task.approvalRequired?'Obrigatória para a decisão/aplicação indicada':'Não exigida para preparação interna');
        addField(card,'Limite',task.approvalBoundary);
        worklist.append(card);
      }

      const queueHealth=document.querySelector('#health-queue');
      if(queueHealth){
        queueHealth.textContent='Cloudflare Queue não conectada · outbox D1 '+(d1Valid?d1.taskCount+' registro(s) persistido(s)':'não verificado')+' · plano '+tasks.length+' ações';
        queueHealth.dataset.state='neutral';
      }
      const radarPanel=document.querySelector('#radar-snapshot-panel');
      if(radarPanel){
        const state=radarPanel.querySelector('#radar-snapshot-state');
        const details=radarPanel.querySelector('#radar-snapshot-details');
        const sourceList=radarPanel.querySelector('#radar-snapshot-sources');
        const availability=document.querySelector('#radar-snapshot-availability');
        const collection=document.querySelector('#radar-snapshot-collection');
        const sourceSummary=document.querySelector('#radar-snapshot-source-summary');
        const freshness=document.querySelector('#radar-snapshot-freshness');
        const history=document.querySelector('#radar-snapshot-history');
        if(state)state.textContent=radarAvailable
          ? 'Snapshot disponível · coleta '+collectionLabels[radar.status]+' · '+radar.successfulSources+'/'+radar.activeSources+' fontes OK'
          : 'Snapshot indisponível · sem fallback para dados antigos';
        if(details)details.textContent=radarAvailable
          ? 'Consulta ao site: '+timeLabel(radar.retrievedAt)+' · itens únicos: '+(radar.uniqueItemsInIndex??'não informado')+'.'
          : 'Falha ao consultar '+(radar.source||'endpoint público')+': '+(radar.reason||'sem detalhes')+'. Nenhum dado antigo será apresentado como atual.';
        if(availability)availability.textContent='Disponibilidade do snapshot: '+(radarAvailable?'disponível · leitura ao vivo validada':'indisponível · leitura ao vivo não validada')+'.';
        if(collection)collection.textContent='Resultado da coleta: '+(radarAvailable?collectionLabels[radar.status]:'não verificado')+'. Coleta falhada nunca é classificada como saudável.';
        if(sourceSummary)sourceSummary.textContent='Fontes: '+(radarAvailable?respondedSources.length+'/'+radar.activeSources+' responderam · '+failedSources.length+' falharam':'não verificadas')+'.';
        if(freshness)freshness.textContent='Atualidade dos dados: '+(radarAvailable?freshnessLabels[radar.collectionFreshness]:'não verificada')+(radarAvailable?' · idade '+Math.round(Number(radar.collectionAgeMs||0)/60000)+' min.':'.');
        if(history)history.textContent='Último sucesso integral (histórico): '+(radarAvailable?timeLabel(radar.lastCompleteCollectionAt):'não disponível nesta leitura')+'. Não representa o estado da tentativa atual.';
        if(sourceList){
          sourceList.replaceChildren();
          if(!radarAvailable){
            const item=document.createElement('li');item.textContent='Fontes não verificadas: o snapshot não está disponível.';sourceList.append(item);
          }else{
            for(const source of radar.sources){
              const item=document.createElement('li');
              item.textContent=source.name+': '+(source.ok?'respondeu':'falhou')+' · '+source.itemsRead+' itens lidos'+(source.ok?'':' · '+(source.error||'erro não informado'));
              sourceList.append(item);
            }
          }
        }
      }
      const moduleState=document.querySelector('#module-radar-state');
      if(moduleState)moduleState.textContent=radarAvailable
        ? 'Snapshot disponível · coleta '+collectionLabels[radar.status]+' · '+respondedSources.length+'/'+radar.activeSources+' fontes responderam · '+freshnessLabels[radar.collectionFreshness]
        : 'Snapshot indisponível · endpoint público não verificado';
      const snapshotIssues=[];
      if(data.release!==EXPECTED_ADMIN_WORKER_RELEASE)snapshotIssues.push('build do Worker diferente do esperado ou não informado');
      if(!d1Valid)snapshotIssues.push('snapshot de tarefas D1 não validado');
      if(!ledger.valid)snapshotIssues.push('ledger de rotinas indisponível');
      if(!radarAvailable)snapshotIssues.push('endpoint público do Radar indisponível; nenhum fallback foi usado');
      else if(!radarFresh)snapshotIssues.push('última coleta do Radar desatualizada ou com relógio inconsistente');
      if(radar.status==='failed')snapshotIssues.push('coleta do Radar falhou, mesmo que fontes individuais tenham respondido');
      else if(radar.status==='partial'||failedSources.length)snapshotIssues.push('coleta parcial ou '+failedSources.length+' fonte(s) do Radar com falha');
      status.dataset.state=snapshotIssues.length?'warning':'success';
      status.textContent='Visão executiva consultada · '+timeLabel(data.generatedAt)+' · Radar buscado no site em '+timeLabel(radar.retrievedAt)+'. '+(snapshotIssues.length?'Atenção: '+snapshotIssues.join('; ')+'. ':'Tudo que aparece está vinculado a registros versionados ou medições reais.')+' Metas e rampas são alvos, não resultados realizados.';
    }catch(error){
      status.dataset.state='warning';
      status.textContent='Snapshot executivo indisponível: '+(error.message||'falha de leitura')+'. Nenhum valor anterior será apresentado como atual.';
      for(const id of ['exec-operating-state','exec-growth-state','exec-funnel-state','exec-mrr-state','exec-sales-state'])set('#'+id,'Indisponível');
      for(const id of ['exec-operating-value','exec-growth-value','exec-funnel-value','exec-mrr-value','exec-sales-value'])set('#'+id,'—');
      for(const id of ['exec-operating-note','exec-growth-note','exec-funnel-note','exec-mrr-note','exec-sales-note'])set('#'+id,'Leitura indisponível; nenhum dado anterior é considerado atual.');
      const radarPanel=document.querySelector('#radar-snapshot-panel');
      if(radarPanel){
        for(const id of ['radar-snapshot-availability','radar-snapshot-collection','radar-snapshot-source-summary','radar-snapshot-freshness','radar-snapshot-history']){const el=radarPanel.querySelector('#'+id);if(el)el.textContent='Indisponível: falha na leitura autenticada do snapshot executivo.';}
        const state=radarPanel.querySelector('#radar-snapshot-state');if(state)state.textContent='Snapshot indisponível · erro de leitura';
        const details=radarPanel.querySelector('#radar-snapshot-details');if(details)details.textContent='Não foi possível consultar /api/operations. Nenhum dado anterior é exibido como atual.';
        const list=radarPanel.querySelector('#radar-snapshot-sources');if(list)list.replaceChildren();
      }
      const moduleState=document.querySelector('#module-radar-state');if(moduleState)moduleState.textContent='Snapshot indisponível · erro de leitura';
      attention.replaceChildren();
      const li=document.createElement('li');
      li.textContent='Atualize a sessão e consulte /api/operations; não confundir ausência de conexão com zero medido.';
      attention.append(li);
      worklist.replaceChildren();
    }finally{
      refreshing=false;
      button.disabled=false;
    }
  }
  button.addEventListener('click',refresh);
  refresh();
  window.setInterval(()=>{if(document.visibilityState==='visible')refresh();},60_000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
}

function setupNeuraleseQueue(){
  const form=document.querySelector('#neuralese-form');
  const sourceInput=document.querySelector('#neuralese-source');
  const submit=document.querySelector('#neuralese-submit');
  const feedback=document.querySelector('#neuralese-feedback');
  const refresh=document.querySelector('#task-refresh');
  const grid=document.querySelector('#task-grid');
  const count=document.querySelector('#task-count');
  const auditStatus=document.querySelector('#task-audit-status');
  if(!form||!sourceInput||!submit||!feedback||!refresh||!grid||!count||!auditStatus)return;

  let connected=false;
  let loading=false;
  const stateLabels={
    READY:'Pronta · executor desativado',
    WAITING_APPROVAL:'Aguardando aprovação humana',
    BLOCKED:'Bloqueada',
    RUNNING:'Execução observada',
    SUCCEEDED:'Concluída · evento observado',
    FAILED:'Falha · evento observado',
    REVIEW_REQUIRED:'Revisão manual necessária'
  };
  const setFeedback=(message,state='neutral')=>{
    feedback.textContent=message;
    feedback.dataset.state=state;
  };
  const node=(tag,className,text)=>{
    const element=document.createElement(tag);
    if(className)element.className=className;
    if(text!==undefined)element.textContent=String(text);
    return element;
  };
  const formatDate=(value)=>{
    const date=new Date(value);
    return Number.isFinite(date.getTime())?date.toLocaleString('pt-BR'):'Data indisponível';
  };
  const disableComposer=(disabled)=>{
    sourceInput.disabled=disabled;
    submit.disabled=disabled;
  };

  function renderEvidence(evidence){
    const list=node('ul','task-evidence-list');
    for(const item of evidence){
      const line=node('li','task-evidence-item');
      const header=node('div','task-evidence-header',item.type==='url'?'Fonte pública':'Referência registrada');
      line.append(header);
      if(item.type==='url'&&typeof item.reference==='string'){
        let safeUrl=null;
        try{
          const parsed=new URL(item.reference);
          if(parsed.protocol==='https:'&&!parsed.username&&!parsed.password)safeUrl=parsed.href;
        }catch{}
        if(safeUrl){
          const link=node('a','task-evidence-link',item.reference);
          link.href=safeUrl;
          link.target='_blank';
          link.rel='noopener noreferrer';
          line.append(link);
        }else{
          line.append(node('span','task-evidence-reference','Referência HTTPS indisponível'));
        }
      }else{
        line.append(node('span','task-evidence-reference',item.reference));
      }
      const observed=node('small','task-evidence-meta','Observada em '+formatDate(item.observedAt));
      if(item.sha256)observed.textContent+=' · SHA-256 '+item.sha256.slice(0,12)+'…';
      line.append(observed);
      list.append(line);
    }
    return list;
  }

  async function decideTask(task,decision,reviewed,buttons){
    if(!reviewed.checked){
      setFeedback('Marque a confirmação após revisar ação, risco e evidências.','warning');
      return;
    }
    const verb=decision==='approve'?'aprovar':'rejeitar';
    const confirmed=window.confirm('Confirma '+verb+' a tarefa '+task.taskId+' ('+task.action+', '+task.risk+')? A decisão será registrada na auditoria.');
    if(!confirmed)return;
    buttons.forEach((button)=>{button.disabled=true;});
    try{
      const response=await fetch('/api/tasks/'+encodeURIComponent(task.taskId)+'/approval',{
        method:'POST',
        credentials:'same-origin',
        cache:'no-store',
        headers:{'content-type':'application/json','accept':'application/json'},
        body:JSON.stringify({decision})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok){
        setFeedback(result.reason||result.error||'A decisão não foi aplicada. Atualize a fila e confira a auditoria.','warning');
        await loadTasks();
        return;
      }
      setFeedback(decision==='approve'?'Aprovação registrada. A tarefa permanece sem execução externa.':'Rejeição registrada na auditoria.','success');
      await loadTasks();
    }catch{
      setFeedback('Não foi possível confirmar a decisão. Atualize a fila antes de tentar novamente.','warning');
    }finally{
      buttons.forEach((button)=>{button.disabled=false;});
    }
  }

  function renderTasks(tasks){
    grid.replaceChildren();
    count.textContent=tasks.length+' tarefa(s) registrada(s)';
    if(!tasks.length){
      grid.append(node('p','task-empty','Nenhuma tarefa registrada. Envie uma instrução NEURALESE/1 para iniciar.'));
      return;
    }

    for(const task of tasks){
      const card=node('article','task-card');
      const heading=node('div','task-card-heading');
      const title=node('h3','task-card-title',task.action.replaceAll('_',' '));
      const risk=node('span','task-risk',task.risk);
      heading.append(title,risk);
      card.append(heading);

      const state=node('p','task-state',stateLabels[task.state]||task.state);
      state.dataset.state=task.state;
      card.append(state);
      card.append(node('p','task-id','ID '+task.taskId));
      card.append(node('p','task-payload','Destino: '+task.payloadRef));
      card.append(node('p','task-meta','Criada em '+formatDate(task.createdAt)+' · expira em '+formatDate(task.expiresAt)+' · '+task.eventCount+' evento(s) auditado(s)'));

      const evidenceHeading=node('h4','task-subheading','Evidências ('+task.evidence.length+')');
      card.append(evidenceHeading);
      if(task.evidence.length){
        card.append(renderEvidence(task.evidence));
      }else{
        card.append(node('p','task-empty-evidence','Nenhuma evidência anexada.'));
      }

      if(task.reviewRequired){
        card.append(node('p','task-warning','A auditoria sinalizou esta tarefa para revisão. Não aprove pela interface.'));
      }else if(task.requiresApproval&&task.approvalStatus==='pending'&&task.state==='WAITING_APPROVAL'){
        const expired=Date.parse(task.expiresAt)<=Date.now();
        if(expired){
          card.append(node('p','task-warning','Prazo de aprovação expirado. A decisão será recusada pelo backend.'));
        }else{
          const reviewLabel=node('label','task-review');
          const reviewed=document.createElement('input');
          reviewed.type='checkbox';
          const reviewText=document.createTextNode('Revisei a ação, o risco, o destino e as referências de evidência.');
          reviewLabel.append(reviewed,reviewText);
          card.append(reviewLabel);

          const actions=node('div','task-actions');
          const approve=node('button','primary-action','Aprovar');
          const reject=node('button','secondary-action','Rejeitar');
          approve.type='button';
          reject.type='button';
          approve.disabled=true;
          reject.disabled=true;
          reviewed.addEventListener('change',()=>{
            approve.disabled=!reviewed.checked;
            reject.disabled=!reviewed.checked;
          });
          approve.addEventListener('click',()=>decideTask(task,'approve',reviewed,[approve,reject]));
          reject.addEventListener('click',()=>decideTask(task,'reject',reviewed,[approve,reject]));
          actions.append(approve,reject);
          card.append(actions);
        }
      }else if(task.approvalStatus==='approved'){
        card.append(node('p','task-approved','Aprovada pelo proprietário · executor externo desativado.'));
      }else if(task.approvalStatus==='rejected'){
        card.append(node('p','task-warning','Rejeitada pelo proprietário.'));
      }else{
        card.append(node('p','task-meta','Execução externa não habilitada neste ambiente.'));
      }
      grid.append(card);
    }
  }

  async function loadTasks(){
    if(loading)return;
    loading=true;
    refresh.disabled=true;
    try{
      const response=await fetch('/api/tasks',{
        credentials:'same-origin',
        cache:'no-store',
        headers:{'accept':'application/json'}
      });
      const data=await response.json().catch(()=>({}));
      if(response.status===503&&data.error==='database_not_provisioned'){
        connected=false;
        disableComposer(true);
        count.textContent='D1 não provisionado';
        auditStatus.textContent='Binding D1 ausente';
        grid.replaceChildren(node('p','task-empty','O Worker está protegido, mas o banco D1 ainda não foi vinculado ao ambiente administrativo. Nenhuma tarefa foi enviada.'));
        setFeedback('Conecte e valide o D1 remoto antes de habilitar a fila. O ambiente atual permanece sem gravações.','warning');
        return;
      }
      if(!response.ok||data.valid!==true||data.source!=='d1_read_only_snapshot'||data.readOnly!==true
        ||data.executionStarted!==false||data.audit?.valid!==true||data.audit?.headHashMatches!==true
        ||!Array.isArray(data.tasks)){
        connected=false;
        disableComposer(true);
        count.textContent='Histórico indisponível';
        auditStatus.textContent='Auditoria não validada';
        grid.replaceChildren(node('p','task-empty','A leitura foi bloqueada porque o histórico ou os metadados não passaram na validação. Nenhuma tarefa parcial será exibida.'));
        setFeedback('Corrija a integridade do histórico D1 antes de enviar ou aprovar tarefas.','warning');
        return;
      }

      connected=true;
      disableComposer(false);
      renderTasks(data.tasks);
      auditStatus.textContent='Auditoria íntegra · '+data.audit.totalRecords+' evento(s)';
      setFeedback('Registro D1 conectado e auditado. Cloudflare Queue/consumidor não conectado; as tarefas ficam no D1 e nenhuma tarefa é executada automaticamente.','success');
    }catch{
      connected=false;
      disableComposer(true);
      count.textContent='Serviço indisponível';
      auditStatus.textContent='Sem resposta';
      grid.replaceChildren(node('p','task-empty','Não foi possível consultar a fila autenticada.'));
      setFeedback('Verifique o acesso ao Worker e atualize a fila.','warning');
    }finally{
      loading=false;
      refresh.disabled=false;
    }
  }

  form.addEventListener('submit',async(event)=>{
    event.preventDefault();
    if(!connected)return;
    const source=sourceInput.value;
    if(!source.trim()){
      setFeedback('Informe uma instrução NEURALESE/1.','warning');
      return;
    }
    if(new TextEncoder().encode(source).byteLength>16_384){
      setFeedback('A instrução excede o limite de 16 KB.','warning');
      return;
    }
    submit.disabled=true;
    try{
      const response=await fetch('/api/tasks',{
        method:'POST',
        credentials:'same-origin',
        cache:'no-store',
        headers:{'content-type':'text/plain; charset=utf-8','accept':'application/json'},
        body:source
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok){
        const message=result.reason==='invalid_neuralese_source'
          ?'Sintaxe NEURALESE/1 inválida. Revise os campos e tente novamente.'
          :result.reason==='insufficient_evidence'
            ?'A política WLF-NX exige evidências adicionais para esta ação.'
            :result.reason==='unknown_action_or_route'
              ?'A ação não está cadastrada no catálogo autorizado.'
              :result.error||result.reason||'A instrução foi bloqueada pela política de segurança.';
        setFeedback(message,'warning');
        return;
      }
      sourceInput.value='';
      setFeedback(result.state==='WAITING_APPROVAL'
        ?'Tarefa persistida e aguardando sua decisão. A execução permanece desativada.'
        :result.state==='QUEUED'
          ?'Tarefa persistida e pronta para uma etapa futura do executor; nada foi executado.'
          :'Chave idempotente já utilizada. Nenhuma tarefa duplicada foi criada.','success');
      await loadTasks();
    }catch{
      setFeedback('Falha de comunicação. Atualize a fila antes de reenviar para evitar duplicidade.','warning');
    }finally{
      submit.disabled=!connected;
    }
  });

  refresh.addEventListener('click',loadTasks);
  loadTasks();
}


async function loadGoals() {
  const grid = document.querySelector('#goals-grid');
  const summary = document.querySelector('#goals-summary');
  if (!grid || !summary) return;
  try {
    const response = await fetch('/api/goals', { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('goals_unavailable');
    const payload = await response.json();
    if (payload.protocol !== 'WLF-GOALS/1' || !Array.isArray(payload.goals) || payload.goals.length !== payload.total) throw new Error('goals_payload_invalid');
    const labels = {
      implemented_tested_locally: 'Implementado · testado localmente',
      pending_data_verification: 'Aguardando verificação de dados',
      pending_owner_definition: 'Pendente de definição do proprietário',
      intentionally_disabled: 'Desativado intencionalmente',
      active_manual_tracking: 'Ativa · acompanhamento manual',
    };
    const fragment = document.createDocumentFragment();
    for (const goal of payload.goals) {
      const card = document.createElement('article');
      card.className = 'goal-card';
      const title = document.createElement('h3'); title.textContent = goal.title;
      const state = document.createElement('span'); state.className = 'goal-state';
      state.textContent = goal.measured ? (goal.measurementKind === 'code_evidence' ? 'Medida por evidência versionada' : 'Medida pelo proprietário · D1') : (labels[goal.state] || 'Não medida');
      const metric = document.createElement('p'); metric.textContent = 'Métrica: ' + goal.metric;
      const current = document.createElement('p');
      current.textContent = 'Atual: ' + (goal.currentValue && typeof goal.currentValue === 'object' ? JSON.stringify(goal.currentValue) : String(goal.currentValue ?? 'Não medido'));
      const target = document.createElement('p'); target.textContent = 'Alvo: ' + String(goal.target ?? 'Pendente de definição');
      const progress = document.createElement('p');
      progress.textContent = goal.progress ? ('Progresso ' + goal.progress.period + ': ' + (goal.progress.percent === null ? 'não aplicável' : goal.progress.percent + '%') + ' · realizado ' + goal.progress.actual + ' / alvo ' + goal.progress.target + (goal.progress.withinConcurrentCapacity === false ? ' · capacidade acima do limite' : '')) : 'Progresso: sem medição ou alvo comparável.';
      const evidence = document.createElement('p'); evidence.className = 'goal-evidence';
      evidence.textContent = 'Fonte: ' + String(goal.measurementSource || goal.source) + ' · ' + String(goal.measurement?.evidenceSource || goal.evidence);
      const next = document.createElement('p'); next.className = 'goal-next';
      next.textContent = 'Próxima ação: ' + (goal.measured ? 'Revisar o resultado e manter a evidência; não alterar alvos sem decisão.' : 'Registrar uma medição agregada verdadeira no formulário abaixo.');
      card.append(title, state, metric, current, target, progress, evidence, next);
      fragment.append(card);
    }
    grid.replaceChildren(fragment);
    const measured = payload.goals.filter((goal) => goal.measured).length;
    summary.textContent = payload.total + ' metas · ' + measured + ' medidas com fonte · ' + (payload.total - measured) + ' aguardando evidência do proprietário.' + (payload.securityEvaluations ? ' · Segurança: ' + payload.securityEvaluations.passCount + '/' + payload.securityEvaluations.total + ' fixtures.' : '') + (payload.wlfLearnReadiness ? ' WLF-Learn: rótulos humanos ainda não medidos.' : '');
  } catch {
    grid.replaceChildren(Object.assign(document.createElement('p'), { className: 'task-empty', textContent: 'Metas indisponíveis. Nenhum valor foi presumido.' }));
    summary.textContent = 'Não foi possível verificar o registro de metas.';
  }
}

function renderLearningProposals(proposals) {
  const grid = document.querySelector('#learning-proposals');
  if (!grid) return;
  if (!Array.isArray(proposals) || proposals.length === 0) {
    grid.replaceChildren(Object.assign(document.createElement('p'), { className: 'task-empty', textContent: 'Nenhuma proposta persistida no D1. Use “Gerar propostas” para analisar as evidências atuais.' }));
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const proposal of proposals) {
    const card = document.createElement('article'); card.className = 'task-card';
    const title = document.createElement('h3'); title.textContent = proposal.title;
    const state = document.createElement('p'); state.className = 'task-state'; state.textContent = proposal.status;
    const rationale = document.createElement('p'); rationale.textContent = proposal.rationale;
    const evidence = document.createElement('pre'); evidence.className = 'task-payload'; evidence.textContent = JSON.stringify(proposal.evidence, null, 2);
    card.append(title, state, rationale, evidence);
    if (proposal.status === 'pending_human_approval') {
      const actions = document.createElement('div'); actions.className = 'task-actions';
      for (const [decision, label, className] of [['approve','Aprovar · encaminhar para PR manual','primary-action'],['reject','Rejeitar proposta','secondary-action']]) {
        const button = document.createElement('button'); button.type = 'button'; button.className = className; button.textContent = label;
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const response = await fetch('/api/learning/proposals/' + encodeURIComponent(proposal.id) + '/decision', {
              method: 'POST', credentials: 'same-origin', cache: 'no-store',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ decision, note: decision === 'approve' ? 'Aprovado pelo proprietário para acompanhamento manual; não aplicado.' : 'Rejeitado pelo proprietário.' }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || result.reason || 'review_failed');
            await loadLearningGovernance();
          } catch (error) {
            const status = document.querySelector('#learning-action-status');
            if (status) status.textContent = 'Não foi possível registrar a decisão: ' + error.message;
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      card.append(actions);
    } else {
      const decision = document.createElement('p'); decision.textContent = proposal.status === 'approved_manual_followup'
        ? 'Aprovada pelo proprietário. Aplicação permanece pendente de PR manual e CI.' : 'Rejeitada pelo proprietário.';
      card.append(decision);
    }
    fragment.append(card);
  }
  grid.replaceChildren(fragment);
}

async function loadLearningGovernance() {
  const summary = document.querySelector('#learning-summary');
  const grid = document.querySelector('#learning-grid');
  const badge = document.querySelector('#learning-state');
  if (!summary || !grid || !badge) return;
  try {
    const response = await fetch('/api/learning', { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('learning_unavailable');
    const payload = await response.json();
    if (payload.protocol !== 'WLF-LEARNING-GOVERNANCE/1' || payload.mode !== 'proposal_only'
      || !Array.isArray(payload.lessons) || !Array.isArray(payload.requiredEvalIds)
      || payload.modelTraining !== false || payload.modelCalls !== 0 || payload.paidSpendUsd !== 0
      || payload.automaticApproval !== false || payload.automaticApplication !== false
      || payload.agentSelfApproval !== false || payload.runtimeChangesApplied !== false || payload.evaluation?.passed !== true
      || payload.evaluation?.total !== payload.evalFixtureCount || !Array.isArray(payload.proposals)) throw new Error('learning_payload_invalid');
    badge.textContent = 'D1 · APROVAÇÃO HUMANA · SEM APLICAÇÃO';
    summary.textContent = payload.proposalCount + ' propostas persistidas · ' + payload.pendingProposalCount
      + ' aguardando decisão · ' + payload.evaluation.passCount + '/' + payload.evaluation.total
      + ' avaliações de segurança aprovadas · 0 chamadas de modelo · R$ 0.';
    const items = [
      ['Persistência', payload.persistentStore === 'connected' ? 'D1 conectado' : 'Não conectado'],
      ['Propostas pendentes', String(payload.pendingProposalCount)],
      ['Aprovação automática', 'Bloqueada'],
      ['Aplicação automática', 'Bloqueada'],
      ['Autoaprovação por agente', 'Bloqueada'],
      ['Evals sintéticas', payload.evaluation.passCount + '/' + payload.evaluation.total],
    ];
    const fragment = document.createDocumentFragment();
    for (const [label, value] of items) {
      const card = document.createElement('article'); card.className = 'learning-card';
      const heading = document.createElement('strong'); heading.textContent = label;
      const detail = document.createElement('span'); detail.textContent = value;
      card.append(heading, detail); fragment.append(card);
    }
    grid.replaceChildren(fragment);
    renderLearningProposals(payload.proposals);
  } catch {
    badge.textContent = 'NÃO VERIFICADO';
    summary.textContent = 'Política ou persistência de aprendizado indisponível. Nenhuma mudança será aplicada.';
    grid.replaceChildren();
  }
}


async function loadOpenCodeStatus() {
  const summary = document.querySelector('#opencode-summary');
  if (!summary) return;
  const ids = ['sdk','configured','provider','available','isolation','execution','reason'];
  const nodes = Object.fromEntries(ids.map(id => [id, document.querySelector('#opencode-' + id)]));
  try {
    const response = await fetch('/api/opencode', { credentials: 'same-origin', cache: 'no-store',
      headers: { accept: 'application/json' } });
    const p = await response.json();
    if (!response.ok || p.protocol !== 'WLF-OPENCODE-ADAPTER/1'
      || typeof p.configured !== 'boolean' || typeof p.available !== 'boolean'
      || typeof p.executed !== 'boolean' || p.externalEffects !== false || p.costPolicy !== 'zero_cost_only') {
      throw new Error('opencode_status_unverified');
    }
    const set = (node, value, state = 'neutral') => { if (node) { node.textContent = value; node.dataset.state = state; } };
    set(nodes.sdk, p.sdkRuntimeAvailable ? 'Disponível' : 'Não instalado');
    set(nodes.configured, p.configured ? 'Configurado' : 'Não configurado');
    set(nodes.provider, p.providerConfigured ? 'Configurado' : 'Não configurado');
    set(nodes.available, p.available ? 'Disponível' : 'Indisponível');
    set(nodes.isolation, p.available ? 'Worktree obrigatório' : 'Não disponível');
    set(nodes.execution, p.executed ? 'Execução confirmada' : 'Não executada', p.executed ? 'safe' : 'neutral');
    set(nodes.reason, 'Estado real: ' + p.state + ' · motivo: ' + p.reason + '. Custo zero obrigatório; efeitos externos bloqueados.');
    summary.textContent = p.available ? 'Disponível · não executado' : 'Desativado / indisponível · sem execução';
  } catch {
    for (const node of Object.values(nodes)) if (node) { node.textContent = 'Não verificado'; node.dataset.state = 'unknown'; }
    summary.textContent = 'Estado não verificado';
  }
}

function setupGoalMeasurement() {
  const form = document.querySelector('#goal-measurement-form');
  const goalSelect = document.querySelector('#goal-measurement-id');
  const fields = document.querySelector('#goal-measurement-fields');
  const period = document.querySelector('#goal-measurement-period');
  const targetPeriod = document.querySelector('#goal-measurement-target-period');
  const evidenceSource = document.querySelector('#goal-measurement-evidence-source');
  const feedback = document.querySelector('#goal-measurement-feedback');
  const submit = document.querySelector('#goal-measurement-submit');
  if (!form || !goalSelect || !fields || !period || !targetPeriod || !evidenceSource || !feedback || !submit) return;
  submit.disabled = !previewD1Ready;
  const schemas = {
    'growth.monthly-revenue': [['grossRevenueBrl','Receita bruta pontual (R$)']],
    'growth.recurring-revenue': [['mrrBrl','MRR contratado (R$)']],
    'growth.sales-funnel': [['leads','Leads'],['qualified','Qualificados'],['proposals','Propostas'],['wins','Fechamentos']],
    'operations.delivery-capacity': [['activeClients','Clientes ativos'],['concurrentDeliveries','Entregas simultâneas'],['hoursCommitted','Horas comprometidas no mês']],
  };
  const evidenceOptions = {
    'growth.monthly-revenue': [['financial_control','Controle financeiro agregado'],['manual_aggregate','Contagem manual agregada']],
    'growth.recurring-revenue': [['signed_contracts','Contratos assinados (sem identificação)'],['financial_control','Controle financeiro agregado']],
    'growth.sales-funnel': [['crm_aggregate','CRM · contagem agregada'],['manual_aggregate','Contagem manual agregada']],
    'operations.delivery-capacity': [['delivery_schedule','Agenda de entregas agregada'],['timesheet_aggregate','Apontamento de horas agregado'],['manual_aggregate','Contagem manual agregada']],
  };
  const renderFields = () => {
    fields.replaceChildren();
    evidenceSource.replaceChildren();
    for (const [value,label] of evidenceOptions[goalSelect.value]) {
      const option = document.createElement('option'); option.value = value; option.textContent = label; evidenceSource.append(option);
    }
    for (const [name,label] of schemas[goalSelect.value]) {
      const wrapper = document.createElement('div'); wrapper.className = 'form-group';
      const caption = document.createElement('label'); caption.textContent = label; caption.htmlFor = 'measurement-' + name;
      const input = document.createElement('input'); input.id = 'measurement-' + name; input.name = name;
      input.type = 'number'; input.min = '0'; input.max = name === 'hoursCommitted' ? '744' : '1000000000'; input.step = '0.01'; input.required = true;
      wrapper.append(caption,input); fields.append(wrapper);
    }
  };
  goalSelect.addEventListener('change', renderFields);
  renderFields();
  const now = new Date(); period.value = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); submit.disabled = true; feedback.textContent = 'Validando e gravando medição agregada no D1…';
    const metrics = {};
    for (const input of fields.querySelectorAll('input')) metrics[input.name] = Number(input.value);
    try {
      const response = await fetch('/api/goals/measurements', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ goalId: goalSelect.value, periodKey: period.value, targetPeriod: Number(targetPeriod.value), metrics,
          evidenceSource: evidenceSource.value }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || result.reason || 'measurement_failed');
      feedback.textContent = 'Medição registrada e auditada no D1. ID: ' + result.measurementId;
      form.reset(); period.value = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0'); renderFields();
      await loadGoals();
    } catch (error) {
      feedback.textContent = error.message === 'measurement_already_exists_for_period'
        ? 'Já existe uma medição imutável para esta meta e período. Corrija em um novo período após revisão.'
        : 'Medição não registrada: ' + error.message;
    } finally { submit.disabled = !previewD1Ready; }
  });
}

function setupLearningProposalGeneration() {
  const button = document.querySelector('#learning-generate');
  const status = document.querySelector('#learning-action-status');
  if (!button || !status) return;
  button.addEventListener('click', async () => {
    button.disabled = true; status.textContent = 'Lendo metas, avaliações e ledger D1…';
    try {
      const response = await fetch('/api/learning/proposals/generate', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', accept: 'application/json' }, body: '{}',
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || result.reason || 'proposal_generation_failed');
      status.textContent = result.createdCount + ' nova(s) proposta(s); duplicadas foram ignoradas. Todas aguardam decisão humana.';
      await loadLearningGovernance();
    } catch (error) { status.textContent = 'Geração bloqueada ou indisponível: ' + error.message; }
    finally { button.disabled = false; }
  });
}

function setupModelDiagnostic() {
  const button = document.querySelector('#model-diagnostic-run');
  const agent = document.querySelector('#model-diagnostic-agent');
  const status = document.querySelector('#model-diagnostic-status');
  const output = document.querySelector('#model-diagnostic-output');
  if (!button || !agent || !status || !output) return;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'Executando diagnóstico sintético com o modelo real…';
    output.hidden = true;
    output.textContent = '';
    try {
      const response = await fetch('/api/model/diagnostic', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ agentId: agent.value }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.state !== 'real_inference_observed' || result.toolsInvoked !== false
        || result.businessTaskExecuted !== false || result.persistedPromptOrResponse !== false) {
        throw new Error(result.providerState || result.databaseState || result.error || 'inference_not_verified');
      }
      status.textContent = 'Inferência real confirmada · ' + result.providerId + ' / ' + result.modelId
        + ' · agente ' + result.agentId + ' · nenhuma ferramenta ou tarefa executada.';
      output.textContent = result.content;
      output.hidden = false;
      await loadHealth();
    } catch (error) {
      status.textContent = 'Inferência não confirmada: ' + String(error.message || 'erro indisponível')
        + '. Nenhuma ferramenta ou tarefa de negócio foi iniciada.';
    } finally {
      button.disabled = document.querySelector('#health-model')?.textContent !== 'Pronto · aguardando diagnóstico';
      await loadHealth();
    }
  });
}

function setupHealthRefresh(){
  const button=document.querySelector('#health-refresh');
  if(!button)return;
  button.addEventListener('click',async()=>{
    button.disabled=true;
    const previous=button.textContent;
    button.textContent='Atualizando…';
    try{const refreshHealth=loadHealth;await refreshHealth();}
    finally{button.disabled=false;button.textContent=previous;}
  });
}

setupGoalMeasurement();
setupLearningProposalGeneration();
setupHealthRefresh();
setupModelDiagnostic();

setupSalesQualification();
setupGrowthCalculator();
setupRecurringForecast();
setupOperatingSimulator();
setupExecutiveSnapshot();
setupNeuraleseQueue();

loadSession();
loadHealth();
loadOpenCodeStatus();
window.setInterval(() => { if (document.visibilityState === 'visible') { loadHealth(); loadOpenCodeStatus(); } }, 60_000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { loadHealth(); loadOpenCodeStatus(); } });
loadAgents();
loadGoals();
loadLearningGovernance();
