export interface DecisionLog {
    promptPreview: string;
    taskType: string;
    complexity: number;
    selectedTool: string;
    selectedModel: string;
    executionTimeMs: number;
    success: boolean;
    fallbackUsed: boolean;
}
export declare function logDecision(log: DecisionLog): void;
export interface DayStats {
    date: string;
    total_requests: number;
    claude_requests: number;
    codex_requests: number;
    avg_complexity: number;
    most_common_task: string;
}
export declare function getStatsToday(): DayStats | null;
export declare function getStatsWeek(): DayStats[];
export interface HistoryEntry {
    id: number;
    timestamp: string;
    prompt_preview: string;
    task_type: string;
    complexity: number;
    selected_tool: string;
    selected_model: string;
    execution_time_ms: number;
    success: number;
    fallback_used: number;
}
export declare function getHistory(limit: number): HistoryEntry[];
export interface ModelUsage {
    model: string;
    count: number;
}
export declare function getTodayModelUsage(): ModelUsage[];
export interface TaskTypeUsage {
    task_type: string;
    count: number;
}
export declare function getTodayTaskUsage(): TaskTypeUsage[];
export declare function closeDb(): void;
export declare function initDb(): void;
//# sourceMappingURL=index.d.ts.map