import { RoutingDecision } from '../router';
import { SmartRouteConfig } from '../config/defaults';
import { ExecutionResult } from '../executor';
export declare function shouldSkipTool(tool: 'claude' | 'codex'): boolean;
export declare function executeWithFallback(prompt: string, decision: RoutingDecision, config: SmartRouteConfig): Promise<ExecutionResult & {
    fallbackUsed: boolean;
    finalDecision: RoutingDecision;
}>;
export declare function resetFallbackState(): void;
//# sourceMappingURL=index.d.ts.map