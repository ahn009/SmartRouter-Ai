"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROUTING_TABLE = void 0;
exports.getComplexityBand = getComplexityBand;
function getComplexityBand(complexity) {
    if (complexity <= 3)
        return 'low';
    if (complexity <= 6)
        return 'mid';
    return 'high';
}
// Routing matrix from the spec
const ROUTING_TABLE = {
    code_generation: {
        low: { tool: 'claude', model: 'claude-haiku-4-5' },
        mid: { tool: 'claude', model: 'claude-sonnet-4-6' },
        high: { tool: 'claude', model: 'claude-sonnet-4-6' },
    },
    debugging: {
        low: { tool: 'claude', model: 'claude-sonnet-4-6' },
        mid: { tool: 'claude', model: 'claude-sonnet-4-6' },
        high: { tool: 'claude', model: 'claude-opus-4-5' },
    },
    refactoring: {
        low: { tool: 'claude', model: 'claude-sonnet-4-6' },
        mid: { tool: 'claude', model: 'claude-opus-4-5' },
        high: { tool: 'claude', model: 'claude-opus-4-5' },
    },
    explanation: {
        low: { tool: 'claude', model: 'claude-haiku-4-5' },
        mid: { tool: 'claude', model: 'claude-sonnet-4-6' },
        high: { tool: 'codex', model: 'o4-mini' },
    },
    test_writing: {
        low: { tool: 'claude', model: 'claude-haiku-4-5' },
        mid: { tool: 'claude', model: 'claude-sonnet-4-6' },
        high: { tool: 'claude', model: 'claude-sonnet-4-6' },
    },
    documentation: {
        low: { tool: 'claude', model: 'claude-haiku-4-5' },
        mid: { tool: 'claude', model: 'claude-sonnet-4-6' },
        high: { tool: 'claude', model: 'claude-sonnet-4-6' },
    },
    code_review: {
        low: { tool: 'claude', model: 'claude-sonnet-4-6' },
        mid: { tool: 'claude', model: 'claude-opus-4-5' },
        high: { tool: 'claude', model: 'claude-opus-4-5' },
    },
    quick_answer: {
        low: { tool: 'claude', model: 'claude-haiku-4-5' },
        mid: { tool: 'claude', model: 'claude-haiku-4-5' },
        high: { tool: 'claude', model: 'claude-sonnet-4-6' },
    },
};
exports.ROUTING_TABLE = ROUTING_TABLE;
//# sourceMappingURL=routing-table.js.map