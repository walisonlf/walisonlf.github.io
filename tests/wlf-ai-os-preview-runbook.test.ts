import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path: string) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('preview runbook distinguishes static governance from persisted internal-cycle evidence', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /9 agentes com estado individual derivado do ledger D1/);
  assert.match(runbook, /runtimeExecution/);
  assert.match(runbook, /ciclos internos determinísticos R0\/R1/);
  assert.doesNotMatch(runbook, /registered_not_running/);
  assert.doesNotMatch(runbook, /PR #315/);
  assert.match(runbook, /WLF-HEALTH\/1\.1/);
  assert.match(runbook, /diagnostics\.audit\.state=valid/);
  assert.match(runbook, /escopo `preview_worker`/);
});

test('preview runbook distinguishes local validation from remote deployment evidence', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /simulação local de Access/);
  assert.match(runbook, /deploy --dry-run/);
  assert.match(runbook, /npm run wlf-ai-os:preview:preflight/);
  assert.match(runbook, /static_checks_passed_remote_state_unverified/);
  assert.match(runbook, /\*\*não\*\* comprova o SHA atualmente publicado no Worker preview/);
  assert.match(runbook, /não substitui leitura autenticada do ledger nem inspeção do Secret de kill switch/);
  assert.match(runbook, /23 migrations/);
  assert.match(runbook, /21\/21/);
  assert.match(runbook, /Access somente para sua identidade inclusive previews/);
});

test('preview remains isolated, owner-only and without remote integrations', async () => {
  const [config, worker, auth] = await Promise.all([
    read('wrangler.wlf-ai-os.preview.toml'),
    read('wlf-ai-os/worker.mjs'),
    read('wlf-ai-os/auth.mjs'),
  ]);

  assert.match(config, /name\s*=\s*"wlf-ai-os-admin-preview"/);
  assert.match(config, /workers_dev\s*=\s*true/);
  assert.doesNotMatch(config, /WLF_SYNTHETIC_DEMO_ENABLED\s*=/);
  assert.match(config, /WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED = "false"/);
  assert.doesNotMatch(worker, /runSyntheticRadarDemo|\/api\/demo\/radar|synthetic-radar-demo/);
  assert.doesNotMatch(config, /WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/);
  assert.match(config, /main\s*=\s*"wlf-ai-os\/worker\.mjs"/);
  assert.equal(config.includes('[[d1_databases]]'), false);
  assert.equal(config.includes('custom_domain ='), false);
  assert.equal(config.includes('routes ='), false);
  assert.equal(config.includes('WLF_OWNER_EMAIL ='), false);
  assert.equal(config.includes('[ai]'), true);
  assert.equal(config.includes('binding = "AI"'), true);
  assert.equal(config.includes('WLF_AI_OS_MODEL_PROVIDER_ENABLED = "false"'), true);
  assert.equal(config.includes('WLF_AI_OS_MODEL_ROUTER_ENABLED = "false"'), true);
  assert.equal(config.includes('WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED = "false"'), true);
  assert.equal(config.includes('WLF_AI_OS_MODEL_KILL_SWITCH = "ON"'), true);
  assert.equal(config.includes('WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED = "false"'), true);

  assert.match(worker, /resolveOwnerPrincipal\(ctx\?\.access, env\?\.WLF_OWNER_EMAIL\)/);
  assert.match(worker, /const supportedPost = request\.method === 'POST'/);
  assert.match(worker, /url\.pathname === '\/api\/tasks' \|\| url\.pathname === '\/mcp'/);
  assert.match(worker, /if \(!env\?\.DB\) return databaseNotProvisioned\(\)/);
  assert.match(worker, /if \(url\.pathname === '\/mcp'\)/);
  assert.match(worker, /externalActionsEnabled:\s*false/);
  assert.match(auth, /access\.getIdentity\(\)/);
  assert.match(auth, /authenticatedEmail !== expectedEmail/);
});

test('preview runbook preserves Access and limits routine activation to the owner-authorized internal scope', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');
  assert.match(runbook, /Access somente para sua identidade inclusive previews/);
  assert.match(runbook, /Não recriar D1, não alterar Access sem necessidade/);
  assert.match(runbook, /WLF_AI_OS_ROUTINES_KILL_SWITCH/);
  assert.match(runbook, /Demonstração sintética Radar — retirada/);
  assert.match(runbook, /piloto visual R0 baseado em fixture fixa foi retirado do painel e do Worker/i);
  assert.doesNotMatch(runbook, /habilitar somente este piloto sintético R0/);
  assert.match(runbook, /`false` habilita somente o escopo interno R0\/R1 já autorizado/);
  assert.match(runbook, /execução remota até que `\/api\/agent-cycles` apresente ledger válido/);
  assert.match(runbook, /WLF_OWNER_EMAIL/);
  assert.match(runbook, /WLF_PREVIEW_D1_DATABASE_ID/);
  assert.doesNotMatch(runbook, /### 2\. Proteger somente o Worker administrativo/);
});

test('preview runbook accounts for Cloudflare Access precedence and policy evaluation order', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /aplicação por hostname\/caminho tem precedência sobre a regra Worker-level/);
  assert.match(runbook, /regra Worker-level.*antes da regra de conta/);
  assert.match(runbook, /aplicação por hostname\/caminho tem precedência sobre a regra Worker-level/);
  assert.match(runbook, /Bypass e Service Auth são avaliados antes de Allow/);
  assert.match(runbook, /não deixe regras Bypass, Service Auth ou Allow amplas/i);
  assert.match(runbook, /Não altere a política existente/);
  assert.match(runbook, /cloudflare-one\/access-controls\/policies/);
});


test('preview runbook keeps MCP and task execution disabled despite connected D1 and internal cycles', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');
  const worker = await read('wlf-ai-os/worker.mjs');
  const mcp = await read('wlf-ai-os/mcp-server.mjs');
  const mcpContract = await read('wlf-ai-os/mcp-tool-contract.mjs');
  assert.match(runbook, /WLF_AI_OS_MCP_ENABLED/);
  assert.match(runbook, /WLF_AI_OS_MCP_SUBMIT_ENABLED/);
  assert.match(runbook, /503 `database_not_provisioned`/);
  assert.match(runbook, /MCP permanece deny-by-default/);
  assert.match(worker, /handleWlfMcpRequest\(request, env, principal\)/);
  assert.match(mcpContract, /WLF_AI_OS_MCP_ENABLED !== 'true'/);
  assert.match(mcpContract, /WLF_AI_OS_MCP_SUBMIT_ENABLED !== 'true'/);
  assert.match(mcp, /executionStarted: false/);
  assert.doesNotMatch(mcp, /registerTool\(\s*'wlf_neuralese_(?:approve|execute)/);
});
