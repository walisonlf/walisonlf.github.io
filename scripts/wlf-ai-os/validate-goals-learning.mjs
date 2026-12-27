import { inspectWlfGoals } from '../../wlf-ai-os/goals-registry.mjs';
import { inspectLearningGovernance, LEARNING_EVAL_FIXTURES } from '../../wlf-ai-os/learning-governance.mjs';

const goals = inspectWlfGoals();
const learning = inspectLearningGovernance();
if (!goals.sourceBacked || goals.total < 1 || goals.measuredCurrentValues !== 0) {
  throw new Error('goals_registry_invalid');
}
if (learning.modelTraining || learning.modelCalls !== 0 || learning.paidSpendUsd !== 0
  || learning.automaticApproval || learning.automaticApplication || learning.runtimeChangesApplied
  || LEARNING_EVAL_FIXTURES.length < 6) {
  throw new Error('learning_governance_invalid');
}
console.log(JSON.stringify({
  goals: goals.total,
  ownerDefinitionPending: goals.pendingOwnerDefinition,
  dataVerificationPending: goals.pendingDataVerification,
  learningLessons: learning.lessonCount,
  syntheticEvals: learning.evalFixtureCount,
  state: learning.state,
  modelCalls: 0,
  paidSpendUsd: 0,
  automaticApplication: false,
}, null, 2));
