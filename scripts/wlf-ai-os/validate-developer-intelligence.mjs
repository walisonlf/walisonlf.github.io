import { validateDeveloperEvalSuite } from '../../wlf-ai-os/developer-intelligence/evals.mjs';
const result = validateDeveloperEvalSuite();
if (!result.valid) {
  console.error('Developer Intelligence eval suite INVALID:', result.errors.join(', '));
  process.exitCode = 1;
} else {
  console.log('Developer Intelligence eval suite VALID: ' + result.caseCount + ' synthetic cases, catalog only, zero external/model/paid permissions.');
}
