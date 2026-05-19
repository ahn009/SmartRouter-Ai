export interface ComplexityResult {
    score: number;
    factors: {
        wordCount: number;
        fileCount: number;
        constraintCount: number;
        technicalDepth: number;
        hasCodeBlocks: boolean;
        hasMultipleSteps: boolean;
    };
}
export declare function scoreComplexity(prompt: string): ComplexityResult;
//# sourceMappingURL=complexity.d.ts.map