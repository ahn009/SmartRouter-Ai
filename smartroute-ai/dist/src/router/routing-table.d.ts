import { TaskType } from '../classifier';
export interface RouteTarget {
    tool: 'claude' | 'codex';
    model: string;
}
type ComplexityBand = 'low' | 'mid' | 'high';
declare function getComplexityBand(complexity: number): ComplexityBand;
declare const ROUTING_TABLE: Record<TaskType, Record<ComplexityBand, RouteTarget>>;
export { ROUTING_TABLE, getComplexityBand };
//# sourceMappingURL=routing-table.d.ts.map