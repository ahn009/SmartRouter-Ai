export interface ExecutionResult {
    success: boolean;
    executionTimeMs: number;
    output: string;
    error?: string;
    rateLimited?: boolean;
}
export declare function runClaude(prompt: string, model: string, binary?: string): Promise<ExecutionResult>;
//# sourceMappingURL=claude.d.ts.map