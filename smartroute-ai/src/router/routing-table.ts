import { TaskType } from '../classifier';

export interface RouteTarget {
  tool: 'claude' | 'codex';
  model: string;
}

type ComplexityBand = 'low' | 'mid' | 'high';

function getComplexityBand(complexity: number): ComplexityBand {
  if (complexity <= 3) return 'low';
  if (complexity <= 6) return 'mid';
  return 'high';
}

// Routing matrix from the spec
const ROUTING_TABLE: Record<TaskType, Record<ComplexityBand, RouteTarget>> = {
  code_generation: {
    low:  { tool: 'claude', model: 'claude-haiku-4-5' },
    mid:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    high: { tool: 'claude', model: 'claude-sonnet-4-6' },
  },
  debugging: {
    low:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    mid:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    high: { tool: 'claude', model: 'claude-opus-4-5' },
  },
  refactoring: {
    low:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    mid:  { tool: 'claude', model: 'claude-opus-4-5' },
    high: { tool: 'claude', model: 'claude-opus-4-5' },
  },
  explanation: {
    low:  { tool: 'claude', model: 'claude-haiku-4-5' },
    mid:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    high: { tool: 'codex',  model: 'o4-mini' },
  },
  test_writing: {
    low:  { tool: 'claude', model: 'claude-haiku-4-5' },
    mid:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    high: { tool: 'claude', model: 'claude-sonnet-4-6' },
  },
  documentation: {
    low:  { tool: 'claude', model: 'claude-haiku-4-5' },
    mid:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    high: { tool: 'claude', model: 'claude-sonnet-4-6' },
  },
  code_review: {
    low:  { tool: 'claude', model: 'claude-sonnet-4-6' },
    mid:  { tool: 'claude', model: 'claude-opus-4-5' },
    high: { tool: 'claude', model: 'claude-opus-4-5' },
  },
  quick_answer: {
    low:  { tool: 'claude', model: 'claude-haiku-4-5' },
    mid:  { tool: 'claude', model: 'claude-haiku-4-5' },
    high: { tool: 'claude', model: 'claude-sonnet-4-6' },
  },
};

export { ROUTING_TABLE, getComplexityBand };
