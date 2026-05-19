import { TaskType, matchKeywords } from './keywords';
import { analyzeContext, applyContextBoosts, ContextSignals } from './context';
import { scoreComplexity, ComplexityResult } from './complexity';

export { TaskType } from './keywords';
export { ContextSignals } from './context';
export { ComplexityResult } from './complexity';

export interface ClassificationResult {
  taskType: TaskType;
  complexity: number;
  confidence: number;
  details: {
    scores: Record<TaskType, number>;
    contextSignals: ContextSignals;
    complexityFactors: ComplexityResult['factors'];
  };
}

export function classify(prompt: string, previousTaskType?: TaskType): ClassificationResult {
  // Layer 1: Keyword matching
  const keywordScores = matchKeywords(prompt);

  // Layer 2: Context signals
  const contextSignals = analyzeContext(prompt, previousTaskType);
  const boostedScores = applyContextBoosts(keywordScores, contextSignals);

  // Layer 3: Complexity scoring
  const complexityResult = scoreComplexity(prompt);

  // Determine winning task type
  let bestType: TaskType = 'code_generation';
  let bestScore = 0;

  const scoresObj: Record<string, number> = {};
  for (const [taskType, score] of boostedScores.entries()) {
    scoresObj[taskType] = score;
    if (score > bestScore) {
      bestScore = score;
      bestType = taskType;
    }
  }

  // If no clear winner (all scores are 0 or very low), default to code_generation
  if (bestScore < 0.1) {
    bestType = 'code_generation';
    bestScore = 0.5;
  }

  // Calculate confidence: how much the winner leads over the runner-up
  const sortedScores = Array.from(boostedScores.values()).sort((a, b) => b - a);
  const runnerUpScore = sortedScores.length > 1 ? sortedScores[1] : 0;
  const confidence = bestScore > 0 ? Math.min(1, (bestScore - runnerUpScore) / bestScore + 0.3) : 0.5;

  return {
    taskType: bestType,
    complexity: complexityResult.score,
    confidence: Math.round(confidence * 100) / 100,
    details: {
      scores: scoresObj as Record<TaskType, number>,
      contextSignals,
      complexityFactors: complexityResult.factors,
    },
  };
}
