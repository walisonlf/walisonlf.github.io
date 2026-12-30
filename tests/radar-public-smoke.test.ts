import assert from 'node:assert/strict';
import test from 'node:test';
import { fontes } from '../radar/sources.config.mjs';

// Deterministic collector evidence: a scheduled collection may legitimately
// discover new items. Never assert zero against mutable production telemetry.
const activeSources = fontes.filter((source) => source.ativo);
const status = {
  versao: 1,
  statusExecucao: 'completa',
  ultimaTentativa: '2026-12-30T09:00:00.000Z',
  ultimaExecucaoOk: '2026-12-30T09:00:00.000Z',
  fontesAtivas: activeSources.length,
  fontesOk: activeSources.length,
  fontes: activeSources.map((source) => ({ id: source.id, ok: true })),
  totalNovos: 0,
  itensDeduplicados: 148,
};
import { validatePublicRadarStatus } from '../radar/lib/public-status.mjs';

test('public Radar smoke accepts a complete current collection with its actual item count', () => {
  const now = new Date(Date.parse(status.ultimaExecucaoOk) + 60_000);
  const evidence = validatePublicRadarStatus(status, now);
  assert.equal(evidence.status, 'completa');
  assert.equal(evidence.activeSources, status.fontesAtivas);
  assert.equal(evidence.successfulSources, status.fontesAtivas);
  assert.ok(Number.isSafeInteger(evidence.newItems) && evidence.newItems >= 0);
  assert.equal(evidence.newItems, status.totalNovos);
  assert.ok(evidence.ageMs > 0 && evidence.ageMs < 4 * 60 * 60 * 1000);
});

test('public Radar smoke rejects stale, partial and incomplete source evidence', () => {
  const now = new Date(Date.parse(status.ultimaExecucaoOk) + 5 * 60 * 60 * 1000);
  assert.throws(() => validatePublicRadarStatus(status, now), /radar_status_stale/);
  assert.throws(() => validatePublicRadarStatus({ ...status, statusExecucao: 'parcial' }, new Date(status.ultimaExecucaoOk)), /radar_status_not_complete_or_invalid/);
  const failed = { ...status, fontes: status.fontes.map((source, index) => index ? source : { ...source, ok: false }), fontesOk: status.fontesOk - 1 };
  assert.throws(() => validatePublicRadarStatus(failed, new Date(status.ultimaExecucaoOk)), /radar_status_not_complete_or_invalid/);
});

test('public Radar smoke rejects duplicated or unknown source identities', () => {
  const now = new Date(Date.parse(status.ultimaExecucaoOk) + 60_000);
  const duplicate = { ...status, fontes: status.fontes.map((source, index) => index === 0 ? status.fontes[1] : source) };
  assert.throws(() => validatePublicRadarStatus(duplicate, now), /radar_status_not_complete_or_invalid/);
  const unknown = { ...status, fontes: status.fontes.map((source, index) => index === 0 ? { ...source, id: 'hardcoded-demo-source' } : source) };
  assert.throws(() => validatePublicRadarStatus(unknown, now), /radar_status_not_complete_or_invalid/);
});

test('public Radar smoke accepts a complete collection with three new items', () => {
  const now = new Date(Date.parse(status.ultimaExecucaoOk) + 60_000);
  const evidence = validatePublicRadarStatus({ ...status, totalNovos: 3 }, now);
  assert.equal(evidence.status, 'completa');
  assert.equal(evidence.newItems, 3);
  assert.equal(evidence.successfulSources, activeSources.length);
});
