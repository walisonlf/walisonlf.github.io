/**
 * OpenCode SDK boundary. Production receives no SDK host, provider or workspace.
 * Injected hosts are permitted only in isolated local tests until explicitly configured.
 */
export const OPENCODE_ADAPTER_PROTOCOL = 'WLF-OPENCODE-ADAPTER/1';
const MAX_PROMPT_LENGTH = 4000;
const SAFE_BRANCH = /^[a-z0-9][a-z0-9._/-]{0,79}$/;

function isSafeBranchName(value) {
  return typeof value === 'string' && SAFE_BRANCH.test(value)
    && !value.includes('..') && !value.includes('//') && !value.endsWith('/')
    && !value.split('/').some((part) => part === '.' || part === '..');
}

function describe(options) {
  if (typeof options.sdkFactory !== 'function') return { state: 'unavailable', reason: 'sdk_runtime_not_installed' };
  if (options.enabled !== true) return { state: 'disabled', reason: 'disabled_by_policy' };
  if (options.providerConfigured !== true) return { state: 'unavailable', reason: 'model_provider_not_configured' };
  if (typeof options.workspaceDirectory !== 'string' || !options.workspaceDirectory.trim()) {
    return { state: 'unavailable', reason: 'isolated_workspace_not_configured' };
  }
  return { state: 'available', reason: 'ready_not_executed' };
}

export function inspectOpenCodeAdapter(options = {}) {
  const state = describe(options);
  const sdkRuntimeAvailable = typeof options.sdkFactory === 'function';
  const providerConfigured = options.providerConfigured === true;
  const workspaceConfigured = typeof options.workspaceDirectory === 'string' && options.workspaceDirectory.trim() !== '';
  return Object.freeze({
    protocol: OPENCODE_ADAPTER_PROTOCOL, integration: 'opencode_sdk',
    state: state.state, reason: state.reason,
    configured: options.enabled === true && sdkRuntimeAvailable && providerConfigured && workspaceConfigured,
    available: state.state === 'available', sdkRuntimeAvailable, providerConfigured, workspaceConfigured,
    executionState: 'not_executed', executed: false,
    branchIsolation: 'worktree_required', worktreeIsolation: 'required_before_prompt',
    costPolicy: 'zero_cost_only', externalEffects: false,
  });
}

/** Injected host must implement @opencode/sdk sessions + worktree APIs. */
export function createOpenCodeAdapter(options = {}) {
  const inspect = () => inspectOpenCodeAdapter(options);
  async function executeIsolatedTask({ prompt, branchName }) {
    const status = inspect();
    if (!status.available) return Object.freeze({
      protocol: OPENCODE_ADAPTER_PROTOCOL, executed: false, executionState: 'blocked',
      reason: status.reason, externalEffects: false,
    });
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT_LENGTH) {
      return Object.freeze({ protocol: OPENCODE_ADAPTER_PROTOCOL, executed: false,
        executionState: 'rejected', reason: 'invalid_prompt', externalEffects: false });
    }
    if (!isSafeBranchName(branchName) || branchName === 'main' || branchName.startsWith('main/')) {
      return Object.freeze({ protocol: OPENCODE_ADAPTER_PROTOCOL, executed: false,
        executionState: 'rejected', reason: 'isolated_branch_name_required', externalEffects: false });
    }
    let host;
    try {
      host = await options.sdkFactory();
      const bootstrap = await host.sessions.create({
        location: { directory: options.workspaceDirectory }, title: 'WLF isolated task bootstrap',
      });
      if (!bootstrap?.projectID) throw new Error('opencode_project_id_missing');
      const worktree = await host.worktree.create({ projectID: bootstrap.projectID, name: branchName });
      if (typeof worktree?.directory !== 'string' || !worktree.directory) throw new Error('opencode_worktree_directory_missing');
      const session = await host.sessions.create({
        location: { directory: worktree.directory }, title: 'WLF isolated task',
      });
      if (!session?.id) throw new Error('opencode_session_id_missing');
      const result = await host.sessions.prompt({ sessionID: session.id, text: prompt });
      if (result === null || result === undefined) throw new Error('opencode_prompt_result_missing');
      return Object.freeze({ protocol: OPENCODE_ADAPTER_PROTOCOL, executed: true,
        executionState: 'executed', reason: null, sessionID: session.id, branchName,
        worktreeDirectory: worktree.directory, result, externalEffects: false });
    } catch (error) {
      const reason = ['opencode_project_id_missing','opencode_worktree_directory_missing','opencode_session_id_missing']
        .includes(error?.message) ? error.message : 'opencode_sdk_execution_failed';
      return Object.freeze({ protocol: OPENCODE_ADAPTER_PROTOCOL, executed: false,
        executionState: 'failed', reason, externalEffects: false });
    } finally {
      try { await host?.close?.(); } catch { /* do not mask execution result */ }
    }
  }
  return Object.freeze({ inspect, executeIsolatedTask });
}
