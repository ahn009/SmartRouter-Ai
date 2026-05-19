import { TaskType } from './keywords';
export interface ContextSignals {
    hasStackTrace: boolean;
    hasErrorMessage: boolean;
    filePathCount: number;
    hasCodeBlocks: boolean;
    isShortPrompt: boolean;
    previousTaskType?: TaskType;
}
export declare function analyzeContext(prompt: string, previousTaskType?: TaskType): ContextSignals;
export declare function applyContextBoosts(scores: Map<TaskType, number>, signals: ContextSignals): Map<TaskType, number>;
//# sourceMappingURL=context.d.ts.map