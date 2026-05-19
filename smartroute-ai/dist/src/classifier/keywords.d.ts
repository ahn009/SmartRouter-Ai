export type TaskType = 'code_generation' | 'debugging' | 'refactoring' | 'explanation' | 'test_writing' | 'documentation' | 'code_review' | 'quick_answer';
export interface KeywordMatch {
    taskType: TaskType;
    score: number;
}
export declare function matchKeywords(prompt: string): Map<TaskType, number>;
//# sourceMappingURL=keywords.d.ts.map