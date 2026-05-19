import { ClassificationResult } from '../classifier';
import { SmartRouteConfig } from '../config/defaults';
export { RouteTarget } from './routing-table';
export interface RoutingDecision {
    tool: 'claude' | 'codex';
    model: string;
    reason: string;
}
export interface RoutingOptions {
    preferTool?: 'claude' | 'codex';
    forceModel?: string;
    budget?: 'fast' | 'balanced' | 'quality';
}
export declare function route(classification: ClassificationResult, prompt: string, config: SmartRouteConfig, options?: RoutingOptions): RoutingDecision;
//# sourceMappingURL=index.d.ts.map