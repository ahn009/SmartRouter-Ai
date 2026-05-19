import { TaskType } from './keywords';
import { ContextSignals } from './context';
import { ComplexityResult } from './complexity';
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
export declare function classify(prompt: string, previousTaskType?: TaskType): ClassificationResult;
//# sourceMappingURL=index.d.ts.map