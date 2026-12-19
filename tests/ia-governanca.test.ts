import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const WORKFLOW_RADAR = readFileSync(
  new URL('../.github/workflows/radar.yml', import.meta.url),
  'utf8',
);

test('governança de IA: coleta agendada do Radar não recebe IA generativa por padrão', () => {
  assert.match(WORKFLOW_RADAR, /schedule:[\\s\\S]*cron:/);
  assert.match(WORKFLOW_RADAR, /usar_ia:[\\s\\S]*default: false/);
  assert.match(
    WORKFLOW_RADAR,
    /AI_API_KEY:\\s*\\$\\{\\{\\s*inputs\\.usar_ia\\s*==\\s*true\\s*&&\\s*secrets\\.AI_API_KEY\\s*\\|\\|\\s*''\\s*\\}\\}/,
  );
  assert.match(
    WORKFLOW_RADAR,
    /AI_VERIFICAR:\\s*\\$\\{\\{\\s*inputs\\.verificar_ia\\s*==\\s*true\\s*&&\\s*'1'\\s*\\|\\|\\s*'0'\\s*\\}\\}/,
  );
  assert.match(WORKFLOW_RADAR, /inputs\.diagnostico_ia == true && inputs\.usar_ia == true/);
  assert.match(WORKFLOW_RADAR, /RADAR_PR_TOKEN não configurado/);
});
