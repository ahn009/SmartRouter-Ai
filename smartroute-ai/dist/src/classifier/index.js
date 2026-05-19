"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.classify = classify;
const keywords_1 = require("./keywords");
const context_1 = require("./context");
const complexity_1 = require("./complexity");
function classify(prompt, previousTaskType) {
    // Layer 1: Keyword matching
    const keywordScores = (0, keywords_1.matchKeywords)(prompt);
    // Layer 2: Context signals
    const contextSignals = (0, context_1.analyzeContext)(prompt, previousTaskType);
    const boostedScores = (0, context_1.applyContextBoosts)(keywordScores, contextSignals);
    // Layer 3: Complexity scoring
    const complexityResult = (0, complexity_1.scoreComplexity)(prompt);
    // Determine winning task type
    let bestType = 'code_generation';
    let bestScore = 0;
    const scoresObj = {};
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
            scores: scoresObj,
            contextSignals,
            complexityFactors: complexityResult.factors,
        },
    };
}
//# sourceMappingURL=index.js.map