"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_CONFIG = void 0;
exports.DEFAULT_CONFIG = {
    tools: {
        claude: {
            enabled: true,
            binary: 'claude',
            models: ['claude-haiku-4-5', 'claude-sonnet-4-6', 'claude-opus-4-5'],
            default_model: 'claude-sonnet-4-6',
        },
        codex: {
            enabled: true,
            binary: 'codex',
            models: ['o4-mini', 'gpt-4o', 'gpt-4.1'],
            default_model: 'o4-mini',
        },
    },
    routing: {
        default_tool: 'claude',
        strategy: 'balanced',
        session_timeout_min: 5,
    },
    overrides: [
        { pattern: 'rust', tool: 'claude', model: 'claude-opus-4-5' },
        { pattern: 'python test', tool: 'claude', model: 'claude-sonnet-4-6' },
    ],
};
//# sourceMappingURL=defaults.js.map