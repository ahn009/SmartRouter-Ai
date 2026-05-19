export interface ToolConfig {
    enabled: boolean;
    binary: string;
    models: string[];
    default_model: string;
}
export interface RoutingOverride {
    pattern: string;
    tool: 'claude' | 'codex';
    model: string;
}
export interface SmartRouteConfig {
    tools: {
        claude: ToolConfig;
        codex: ToolConfig;
    };
    routing: {
        default_tool: 'claude' | 'codex';
        strategy: 'fast' | 'balanced' | 'quality';
        session_timeout_min: number;
    };
    overrides: RoutingOverride[];
}
export declare const DEFAULT_CONFIG: SmartRouteConfig;
//# sourceMappingURL=defaults.d.ts.map