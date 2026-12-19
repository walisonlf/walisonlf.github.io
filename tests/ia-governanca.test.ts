import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const WORKFLOW_RADAR = readFileSync(
  new URL('../.github/workflows/radar.yml', import.meta.url),
  'utf8',
);

test('governança de IA: coleta agendada do Radar não recebe IA generativa por padrão', () => {
  const inputUsarIA = WORKFLOW_RADAR.split('usar_ia:')[1]?.split('verificar_ia:')[0] ?? '';
  const inputVerificarIA = WORKFLOW_RADAR.split('verificar_ia:')[1]?.split('dry_run:')[0] ?? '';

  assert.ok(WORKFLOW_RADAR.includes('schedule:'));
  assert.ok(inputUsarIA.includes('default: false'));
  assert.ok(inputVerificarIA.includes('default: false'));
  assert.ok(WORKFLOW_RADAR.includes("AI_API_KEY: ${{ inputs.usar_ia == true && secrets.AI_API_KEY || '' }}"));
  assert.ok(WORKFLOW_RADAR.includes("AI_VERIFICAR: ${{ inputs.verificar_ia == true && '1' || '0' }}"));
  assert.equal(WORKFLOW_RADAR.includes("AI_API_KEY: ${{ secrets.AI_API_KEY }}"), false);
  assert.ok(WORKFLOW_RADAR.includes('inputs.diagnostico_ia == true && inputs.usar_ia == true'));
  assert.ok(WORKFLOW_RADAR.includes('inputs.verificar_ia == true && inputs.usar_ia != true'));
  assert.ok(WORKFLOW_RADAR.includes('RADAR_PR_TOKEN não configurado'));
});
