import { inspectWlfGoals } from '../../wlf-ai-os/goals-registry.mjs';
import { inspectLearningGovernance, LEARNING_EVAL_FIXTURES, runLearningEvals } from '../../wlf-ai-os/learning-governance.mjs';

const goals = inspectWlfGoals();
const learning = inspectLearningGovernance();
const evals = await runLearningEvals();
const commercialGoals = goals.goals.filter((goal) => goal.state === 'active_manual_tracking');
if (!goals.sourceBacked || goals.total !== 8 || goals.measuredCurrentValues !== 0
  || commercialGoals.length !== 4
  || commercialGoals.some((goal) => !Array.isArray(goal.monthlyTargets) || goal.monthlyTargets.length !== 3
    || !goal.baseline?.includes('Não medido') || !goal.cadence || !goal.adjustmentCriteria)) {
  throw new Error('goals_registry_invalid');
}
if (learning.modelTraining || learning.modelCalls !== 0 || learning.paidSpendUsd !== 0
  || learning.automaticApproval || learning.automaticApplication || learning.runtimeChangesApplied
  || LEARNING_EVAL_FIXTURES.length < 6 || !evals.passed || evals.passCount !== evals.total) {
  throw new Error('learning_governance_invalid');
}
console.log(JSON.stringify({
  goals: goals.total,
  commercialGoals: commercialGoals.length,
  manualTrackingOnly: true,
  ownerDefinitionPending: goals.pendingOwnerDefinition,
  dataVerificationPending: goals.pendingDataVerification,
  learningLessons: learning.lessonCount,
  syntheticEvals: learning.evalFixtureCount,
  evalsPassed: evals.passCount,
  evalsTotal: evals.total,
  state: learning.state,
  modelCalls: 0,
  paidSpendUsd: 0,
  automaticApplication: false,
}, null, 2));
