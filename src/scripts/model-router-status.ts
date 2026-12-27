type RouterStatus = {
  protocol: string;
  generatedAt: string;
  router: {
    enabled: boolean;
    state: string;
    costCeilingMicros: number;
    authorizedProviderCount: number;
    configuredProviderCount: number;
    budgetStoreConfigured: boolean;
    metrics: { requests: number; completed: number; fallbacks: number; providerFailures: number; budgetRejected: number; estimatedInputTokens: number; requestedOutputTokens: number };
  };
  inference: { modelRouterFlagEnabled: boolean; configuredCostCeilingMicros: number | null; publicRouteEnabled: boolean; groqFallbackEnabled: boolean };
};

export function iniciarStatusModelRouter(): void {
  const panel = document.querySelector<HTMLElement>('[data-model-router-panel]');
  if (!panel) return;
  const endpoint = panel.dataset.modelRouterStatusEndpoint ?? '';
  const state = panel.querySelector<HTMLElement>('[data-model-router-state]');
  const metrics = panel.querySelector<HTMLElement>('[data-model-router-metrics]');
  if (!state || !metrics) return;
  const fail = (message: string): void => {
    state.textContent = message;
    state.dataset.state = 'unknown';
    metrics.textContent = 'Métricas não verificadas.';
  };
  if (!endpoint) {
    fail('Estado do Worker não verificado: endpoint de status não configurado.');
    return;
  }
  void fetch(endpoint, {
    method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
    headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000),
  }).then(async (response) => {
    if (!response.ok) throw new Error('status_unavailable');
    const payload = await response.json() as RouterStatus;
    if (payload.protocol !== 'WLF-ROUTER/1.0'
      || typeof payload.generatedAt !== 'string' || !Number.isFinite(Date.parse(payload.generatedAt))
      || !payload.router || payload.router.enabled !== false || payload.router.costCeilingMicros !== 0
      || payload.router.authorizedProviderCount !== 0 || payload.router.configuredProviderCount !== 0
      || payload.router.budgetStoreConfigured !== false
      || payload.router.state !== 'disabled_by_policy'
      || payload.inference?.modelRouterFlagEnabled !== false
      || payload.inference?.configuredCostCeilingMicros !== 0
      || payload.inference?.publicRouteEnabled !== false || payload.inference?.groqFallbackEnabled !== false) {
      throw new Error('status_policy_mismatch');
    }
    state.textContent = 'Bloqueado por política · nenhum provedor autorizado ou ativo · limite de custo: R$ 0,00. Nenhuma inferência é executada.';
    state.dataset.state = 'safe';
    metrics.textContent = 'Solicitações avaliadas: ' + payload.router.metrics.requests
      + ' · respostas por IA: ' + payload.router.metrics.completed
      + ' · fallback local: ' + payload.router.metrics.fallbacks
      + ' · falhas de provedor: ' + payload.router.metrics.providerFailures
      + ' · reservas de quota recusadas: ' + payload.router.metrics.budgetRejected
      + ' · tokens de entrada estimados: ' + payload.router.metrics.estimatedInputTokens
      + ' · tokens de saída solicitados: ' + payload.router.metrics.requestedOutputTokens
      + ' · verificado em ' + new Date(payload.generatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }).catch(() => {
    fail('Não foi possível confirmar o estado efetivo do Worker. A interface não presume que a IA esteja desligada.');
  });
}
