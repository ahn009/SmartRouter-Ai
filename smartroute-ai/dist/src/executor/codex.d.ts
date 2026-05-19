export interface ExecutionResult {
    success: boolean;
    executionTimeMs: number;
    output: string;
    error?: string;
    rateLimited?: boolean;
}
export declare function runCodex(prompt: string, model: string, binary?: string): Promise<ExecutionResult>;
//# sourceMappingURL=codex.d.ts.map