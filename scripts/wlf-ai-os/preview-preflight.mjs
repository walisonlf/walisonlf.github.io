import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

async function source(path) {
  return readFile(resolve(ROOT, path), 'utf8');
}

function result(id, passed, detail) {
  return Object.freeze({ id, passed: Boolean(passed), detail });
}

function hasOrdered(text, first, second) {
  const a = text.indexOf(first);
  const b = text.indexOf(second);
  return a >= 0 && b > a;
}

async function main() {
  const [config, worker, auth, mcp, routines, governanceStorage, agentCycles, agentMigration] = await Promise.all([
    source('wrangler.wlf-ai-os.preview.toml'),
    source('wlf-ai-os/worker.mjs'),
    source('wlf-ai-os/auth.mjs'),
    source('wlf-ai-os/mcp-server.mjs'),
    source('wlf-ai-os/d1-internal-routines.mjs'),
    source('wlf-ai-os/governance-storage.mjs'),
    source('wlf-ai-os/agent-cycle-runtime.mjs'),
    source('migrations/0022_wlf_ai_os_agent_cycle_ledger.sql'),
  ]);

  const toolNames = [...mcp.matchAll(/server\.registerTool\(\s*['"]([^'"]+)['"]/g)]
    .map((match) => match[1]);
  const expectedTools = [
    'wlf_neuralese_list_tasks',
    'wlf_neuralese_submit',
    'wlf_neuralese_validate',
  ];

  const authCall = 'resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL)';
  const hostGuard = 'const hosts = configuredHosts(env?.WLF_AI_OS_MCP_ALLOWED_HOSTS)';
  const hostCheck = "if (hosts.length === 0)";
  const checks = [
    result(
      'preview_worker_identity',
      /name\s*=\s*"wlf-ai-os-admin-preview"/.test(config),
      'Nome do Worker isolado.',
    ),
    result(
      'preview_entrypoint',
      /main\s*=\s*"wlf-ai-os\/worker\.mjs"/.test(config),
      'Entrypoint aponta exclusivamente ao Worker administrativo.',
    ),
    result(
      'workers_dev_only',
      /workers_dev\s*=\s*true/.test(config)
        && !/custom_domain\s*=|\broutes?\s*=|\[\[routes\]\]/.test(config),
      'Somente workers.dev; sem domínio personalizado ou rotas.',
    ),
    result(
      'no_remote_bindings_or_credentials',
      !config.includes('[[d1_databases]]') && !config.includes('account_id =') && !config.includes('WLF_OWNER_EMAIL =') && !config.includes('WLF_AI_OS_MCP_ALLOWED_HOSTS ='),
      'Sem D1, account ID ou credenciais versionadas no TOML.',
    ),
    result(
    result(
      'workers_ai_binding_off',
      config.includes('[ai]') && config.includes('binding = "AI"') && config.includes('WLF_AI_OS_MODEL_PROVIDER_ENABLED = "false"') && config.includes('WLF_AI_OS_MODEL_KILL_SWITCH = "ON"') && config.includes('WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED = "false"'),
        && /^WLF_AI_OS_MODEL_PROVIDER_ENABLED\\s*=\\s*\"false\"\\s*$/m.test(config)
        && /^WLF_AI_OS_MODEL_KILL_SWITCH\\s*=\\s*\"ON\"\\s*$/m.test(config)
        && /^WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED\\s*=\\s*\"false\"\\s*$/m.test(config),
      'Binding nativo presente; provedor desligado, kill switch ligado e plano Free não presumido.',
    ),
      'owner_authentication_before_routing',
      hasOrdered(worker, authCall, 'const url = new URL(request.url)')
        && worker.includes('if (!principal) return unauthorized();'),
      'Cloudflare Access e principal owner são verificados antes da seleção de rotas.',
    ),
    result(
      'mcp_requires_owner_principal',
      mcp.includes("if (principal?.actor !== 'owner')")
        && hasOrdered(mcp, "if (principal?.actor !== 'owner')", hostGuard),
      'O handler MCP exige o principal owner verificado pelo Worker.',
    ),
    result(
      'mcp_host_and_origin_allowlist',
      mcp.includes(hostGuard)
        && mcp.includes(hostCheck)
        && mcp.includes('hostHeaderValidationResponse(request, hosts)')
        && mcp.includes('originValidationResponse(request, hosts)'),
      'Host e Origin precisam corresponder à allowlist; ausência da allowlist falha fechado.',
    ),
    result(
      'only_expected_mcp_tools',
      toolNames.length === expectedTools.length
        && [...toolNames].sort().every((name, index) => name === [...expectedTools].sort()[index]),
      'Catálogo contém somente validate, submit e list_tasks.',
    ),
    result(
      'no_approval_or_executor_tool',
      !toolNames.some((name) => /approve|execute|publish|send|payment|invoice/i.test(name)),
      'Nenhuma ferramenta MCP aprova, executa ou produz efeitos externos.',
    ),
    result(
      'database_missing_fails_closed',
      worker.includes('if (!env?.DB) return databaseNotProvisioned();')
        && mcp.includes('inspectTaskStore(env?.DB)'),
      'Fila e aprovação exigem D1; sem binding, submissão/listagem ficam indisponíveis.',
    ),
    result(
      'routines_cron_and_external_kill_switch_required',
      /^\[triggers\]\s*$/m.test(config)
        && /^crons\s*=\s*\["0 \* \* \* \*"\]\s*$/m.test(config)
        && /^WLF_AI_OS_ROUTINES_ENABLED\s*=\s*"true"\s*$/m.test(config)
        && /^WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED\s*=\s*"true"\s*$/m.test(config)
        && /^WLF_AI_OS_AGENT_CYCLES_ENABLED\s*=\s*"true"\s*$/m.test(config)
        && !/^WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/m.test(config)
        && routines.includes("WLF_AI_OS_ROUTINES_KILL_SWITCH === 'false'")
        && worker.includes('async scheduled(controller, env, ctx)')
        && worker.includes("controller?.cron !== '0 * * * *'"),
      'Cron e flags de capacidade declarados; a execução exige Secret externo com valor false. O preflight não lê nem confirma esse Secret.',
    ),
    result(
      'bounded_agent_cycles_are_d1_backed',
      worker.includes('runPreviewAgentCycles({ env, db: env.DB')
        && worker.includes("url.pathname === '/api/agent-cycles'")
        && agentCycles.includes('INSERT OR IGNORE INTO wlf_ai_agent_cycles')
        && agentCycles.includes('WLF_AI_OS_ROUTINES_KILL_SWITCH')
        && agentMigration.includes('UNIQUE(agent_id, cycle_key)')
        && agentMigration.includes('wlf_ai_agent_cycles_no_update'),
      'Nove ciclos determinísticos, idempotência por agente/slot, ledger imutável e kill switch.',
    ),
    result(
      'routines_ledger_is_d1_backed',
      worker.includes("url.pathname === '/api/routines'")
        && worker.includes('readVerifiedRoutineLedger(env?.DB, database)')
        && worker.includes('inspectPreviewRoutineLedger(db)')
        && worker.includes('runPreviewRoutines({ env, db: env?.DB })'),
      'Ledger e execução usam exclusivamente o binding D1 do preview.',
    ),
    result(
      'private_goals_and_learning_endpoints',
      hasOrdered(worker, authCall, 'const url = new URL(request.url)')
        && worker.includes("url.pathname === '/api/goals'")
        && worker.includes("url.pathname === '/api/learning'")
        && worker.includes('runLearningEvals()'),
      'Metas e evals sintéticas só são servidas depois da autenticação do proprietário.',
    ),
    result(
      'owner_measurement_and_learning_review_routes',
      worker.includes("url.pathname === '/api/goals/measurements'")
        && worker.includes("url.pathname === '/api/learning/proposals/generate'")
        && worker.includes('reviewEvidenceProposal')
        && worker.includes('sameOriginMutation(request, url)')
        && worker.includes('resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL)'),
      'Medições e decisões de aprendizado exigem identidade owner e POST same-origin; nenhuma rota é pública.',
    ),
    result(
      'learning_is_persisted_proposal_only',
      governanceStorage.includes('pending_human_approval')
        && governanceStorage.includes('approved_manual_followup')
        && worker.includes('automaticApproval: false')
        && worker.includes('automaticApplication: false')
        && worker.includes('generateOwnerLearningProposals'),
      'Propostas persistem no D1, aguardam decisão humana e aprovação não aplica mudanças.',
    ),
    result(
      'external_actions_disabled',
      worker.includes('externalActionsEnabled: false')
        && mcp.includes('executionStarted: false'),
      'Ações externas e execução permanecem desativadas.',
    ),
    result(
      'owner_identity_server_side_only',
      auth.includes('access.getIdentity()')
        && auth.includes('authenticatedEmail !== expectedEmail')
        && !/localStorage|sessionStorage|document\.cookie/.test(worker + mcp),
      'A identidade é resolvida no servidor; não há credenciais de browser.',
    ),
  ];

  const failed = checks.filter((check) => !check.passed);
  const report = {
    protocol: 'WLF-PREVIEW-PREFLIGHT/1',
    status: failed.length === 0 ? 'static_checks_passed_remote_state_unverified' : 'blocked',
    passed: checks.length - failed.length,
    failed: failed.length,
    checks,
    remoteVerification: {
      performed: false,
      access: 'not_verified_by_static_preflight',
      d1: 'not_verified_by_static_preflight',
      workerDeployment: 'not_verified_by_static_preflight',
      routineKillSwitch: 'not_verified_by_static_preflight',
    },
    deploymentStarted: false,
  };

  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write('WLF preview preflight failed: ' + error.message + '\n');
  process.exitCode = 1;
});
