import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(
  new URL('../scripts/wlf-ai-os/preview-preflight.mjs', import.meta.url),
);

test('WLF preview preflight checks static safety gates without contacting Cloudflare', () => {
  const execution = spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    timeout: 10_000,
  });

  assert.equal(execution.error, undefined, execution.error?.message);
  assert.equal(execution.status, 0, execution.stderr || execution.stdout);

  const report = JSON.parse(execution.stdout);
  assert.equal(report.protocol, 'WLF-PREVIEW-PREFLIGHT/1');
  assert.equal(report.status, 'static_checks_passed_remote_state_unverified');
  assert.equal(report.failed, 0);
  assert.ok(report.passed >= 10);
  assert.ok(report.checks.every((check: { passed: boolean }) => check.passed));
  assert.equal(report.remoteVerification.performed, false);
  assert.equal(report.remoteVerification.access, 'not_verified_by_static_preflight');
  assert.equal(report.remoteVerification.d1, 'not_verified_by_static_preflight');
  assert.equal(report.remoteVerification.workerDeployment, 'not_verified_by_static_preflight');
  assert.equal(report.remoteVerification.routineKillSwitch, 'not_verified_by_static_preflight');
  assert.equal(report.deploymentStarted, false);
});
