import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path: string) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('preview runbook matches the current registered-but-unobserved agent contract', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /9 agentes `registered_not_observed`/);
  assert.match(runbook, /execução não observada/i);
  assert.doesNotMatch(runbook, /registered_not_running/);
  assert.doesNotMatch(runbook, /PR #315/);
  assert.match(runbook, /WLF-HEALTH\/1\.0/);
  assert.match(runbook, /auditoria `not_observed`/);
});

test('preview runbook distinguishes local validation from remote deployment evidence', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /simulação local de Access/);
  assert.match(runbook, /deploy --dry-run/);
  assert.match(runbook, /npm run wlf-ai-os:preview:preflight/);
  assert.match(runbook, /static_checks_passed_remote_state_unverified/);
  assert.match(runbook, /\*\*não\*\* comprova o SHA atualmente publicado no Worker preview/);
  assert.match(runbook, /não esteja executando o SHA atual da main/);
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
  assert.match(config, /main\s*=\s*"wlf-ai-os\/worker\.mjs"/);
  assert.doesNotMatch(config, /\[\[d1_databases\]\]|\[ai\]|custom_domain\s*=|routes\s*=|WLF_OWNER_EMAIL\s*=/);

  assert.match(worker, /resolveOwnerPrincipal\(ctx\?\.access, env\?\.WLF_OWNER_EMAIL\)/);
  assert.match(worker, /const supportedPost = request\.method === 'POST'/);
  assert.match(worker, /url\.pathname === '\/api\/tasks' \|\| url\.pathname === '\/mcp'/);
  assert.match(worker, /if \(!env\?\.DB\) return databaseNotProvisioned\(\)/);
  assert.match(worker, /if \(url\.pathname === '\/mcp'\)/);
  assert.match(worker, /externalActionsEnabled:\s*false/);
  assert.match(auth, /access\.getIdentity\(\)/);
  assert.match(auth, /authenticatedEmail !== expectedEmail/);
});

test('preview instructions apply Access to one Worker before adding the owner secret', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');
  const preflight = runbook.indexOf('npm run wlf-ai-os:preview:preflight');
  const firstDeploy = runbook.indexOf('npm run wlf-ai-os:preview:deploy:build', preflight);
  const protectWorker = runbook.indexOf('### 2. Proteger somente o Worker administrativo');
  const addOwnerSecret = runbook.indexOf('secret put WLF_OWNER_EMAIL');
  const addMcpAllowlist = runbook.indexOf('secret put WLF_AI_OS_MCP_ALLOWED_HOSTS');

  assert.ok(preflight >= 0 && preflight < firstDeploy);
  assert.ok(firstDeploy > preflight);
  assert.ok(protectWorker > firstDeploy);
  assert.ok(addOwnerSecret > protectWorker);
  assert.ok(addMcpAllowlist > addOwnerSecret);
  assert.match(runbook, /\*\*All traffic\*\*/);
  assert.match(runbook, /\*\*Allow → Include → Emails\*\*/);
  assert.match(runbook, /Selecionar somente `wlf-ai-os-admin-preview`/);
  assert.match(runbook, /Protect all Workers/);
});

test('preview runbook accounts for Cloudflare Access precedence and policy evaluation order', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');

  assert.match(runbook, /regra por hostname\/caminho tem precedência sobre a regra Worker-level/);
  assert.match(runbook, /regra Worker-level é avaliada antes da regra geral de conta/);
  assert.match(runbook, /aplicação por hostname\/caminho primeiro, política Worker-level depois e política de conta para Workers por último/);
  assert.match(runbook, /\*\*Bypass\*\* e \*\*Service Auth\*\* antes de \*\*Allow\*\*/);
  assert.match(runbook, /não deixar regras Bypass, Service Auth ou Allow amplas/i);
  assert.match(runbook, /interromper a configuração e revisar suas políticas/);
  assert.match(runbook, /cloudflare-one\/access-controls\/policies/);
});


test('preview runbook keeps MCP disabled despite connected D1 and no execution', async () => {
  const runbook = await read('docs/wlf-ai-os-preview-runbook.md');
  const worker = await read('wlf-ai-os/worker.mjs');
  const mcp = await read('wlf-ai-os/mcp-server.mjs');
  assert.match(runbook, /WLF_AI_OS_MCP_ALLOWED_HOSTS/);
  assert.match(runbook, /wlf_neuralese_validate/);
  assert.match(runbook, /503 `database_not_provisioned`/);
  assert.match(runbook, /MCP permanece desligado pelos kill switches do preview/);
  assert.match(worker, /handleWlfMcpRequest\(request, env, principal\)/);
  assert.match(mcp, /wlf_neuralese_validate/);
  assert.match(mcp, /executionStarted: false/);
  assert.doesNotMatch(mcp, /registerTool\(\s*'wlf_neuralese_(?:approve|execute)/);
});
