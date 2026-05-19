import { TaskType } from '../classifier';
export interface Session {
    id: string;
    tool: 'claude' | 'codex';
    model: string;
    taskType: TaskType;
    lastActivity: number;
    createdAt: number;
    promptCount: number;
}
export declare function getActiveSession(timeoutMinutes: number): Session | null;
export declare function shouldKeepSession(session: Session, newTaskType: TaskType, timeoutMinutes: number): boolean;
export declare function createSession(tool: 'claude' | 'codex', model: string, taskType: TaskType): Session;
export declare function updateSession(session: Session, taskType?: TaskType): Session;
export declare function cleanupSession(): void;
export declare function cleanupExpiredSessions(timeoutMinutes: number): void;
//# sourceMappingURL=index.d.ts.map