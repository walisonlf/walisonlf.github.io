import { NEURALESE_VERSION, parseNeuralese } from './neuralese.mjs';
import { enqueueTask } from './queue.mjs';

/**
 * Converts a declarative NEURALESE/1 source into a persisted WLF-NX queue task.
 * Only typed fields and opaque references are stored; raw source text is not.
 *
 * This flow creates queue metadata and audit events only. It never executes
 * the task, calls an external tool, or bypasses approval policy.
 *
 * @param {string} source
 * @param {object} storage Transactional queue storage adapter.
 * @param {{now?: number | Date}} [options]
 */
export async function enqueueNeuraleseTask(source, storage, options = {}) {
  const parsed = parseNeuralese(source);
  if (!parsed.valid) {
    return Object.freeze({
      state: 'BLOCKED',
      reason: 'invalid_neuralese_source',
      languageVersion: NEURALESE_VERSION,
      sourceValid: false,
      errors: parsed.errors,
      executionStarted: false,
    });
  }

  const result = await enqueueTask(parsed.ast, storage, options);
  return Object.freeze({
    ...result,
    languageVersion: NEURALESE_VERSION,
    sourceValid: true,
  });
}
