const DEMO_ITEM = Object.freeze({
  demoId: 'WLF-DEMO-RADAR-001',
  title: 'Comunicado fictício de atualização de calendário demonstrativo',
  source: 'wlf-demo://radar/synthetic-source-001',
  content: 'CONTEÚDO 100% SINTÉTICO. Exemplo criado exclusivamente para demonstrar classificação local. Não representa empresa, cliente, obrigação fiscal ou fato real.',
  labels: Object.freeze(['SINTÉTICO', 'DEMONSTRAÇÃO', 'SEM VALOR OPERACIONAL']),
});

const ALLOWED_MAPPING = Object.freeze({
  agentId: 'radar',
  action: 'classify_public_item',
  tool: 'classify_cached_public_item',
  resource: 'cached_public_items',
  operation: 'read',
  risk: 'R0',
});

function deny(reason) {
  return Object.freeze({
    status: 'unavailable',
    allowed: false,
    reason,
    synthetic: true,
    executionStarted: false,
    sideEffects: false,
  });
}

/**
 * Stateless, deterministic demonstration. It is deliberately not an agent
 * executor: it cannot read external sources, persist state, enqueue work,
 * invoke a model, or perform an external action.
 */
export async function runSyntheticRadarDemo({ enabled = false, cryptoApi = globalThis.crypto } = {}) {
  if (enabled !== true) return deny('demo_kill_switch_disabled');
  if (!cryptoApi?.subtle?.digest) return deny('cryptographic_hash_unavailable');

  const payload = JSON.stringify({
    protocol: 'WLF-SYNTHETIC-DEMO/1',
    mapping: ALLOWED_MAPPING,
    item: DEMO_ITEM,
  });

  let payloadHash;
  try {
    const digest = await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(payload));
    payloadHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    return deny('payload_hash_failed');
  }

  if (!/^[a-f0-9]{64}$/.test(payloadHash)) return deny('payload_hash_invalid');

  return Object.freeze({
    protocol: 'WLF-SYNTHETIC-DEMO/1',
    status: 'SIMULATED',
    allowed: true,
    demoLabel: 'DEMONSTRAÇÃO — DADOS 100% SINTÉTICOS',
    synthetic: true,
    agent: Object.freeze({
      id: ALLOWED_MAPPING.agentId,
      mode: 'simulation_only',
      activated: false,
      realAgentExecution: false,
    }),
    mapping: ALLOWED_MAPPING,
    risk: 'R0',
    payloadHash,
    input: Object.freeze({
      demoId: DEMO_ITEM.demoId,
      title: DEMO_ITEM.title,
      source: DEMO_ITEM.source,
      labels: DEMO_ITEM.labels,
      content: DEMO_ITEM.content,
    }),
    result: Object.freeze({
      classification: 'INFORMATIVO_DEMONSTRATIVO',
      summary: 'O item fictício foi classificado localmente como informativo. Nenhuma fonte externa foi consultada.',
      confidence: 'NOT_MEASURED',
    }),
    controls: Object.freeze({
      readOnly: true,
      temporary: true,
      persisted: false,
      queueUsed: false,
      remoteD1Used: false,
      modelCalls: 0,
      externalRequests: 0,
      paidSpendUsd: 0,
      externalActions: false,
      messagesSent: false,
      contentPublished: false,
      productionChanged: false,
      executionStarted: false,
      sideEffects: false,
      replaySafe: true,
      maxItemsPerRequest: 1,
      maxInputBytes: 0,
      maxOutputBytes: 4096,
      killSwitch: 'WLF_SYNTHETIC_DEMO_ENABLED=false',
    }),
  });
}
