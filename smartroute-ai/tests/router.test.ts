import { describe, it, expect } from 'vitest';
import { route, RoutingDecision } from '../src/router';
import { ClassificationResult } from '../src/classifier';
import { DEFAULT_CONFIG, SmartRouteConfig } from '../src/config/defaults';

function makeClassification(
  taskType: string,
  complexity: number
): ClassificationResult {
  return {
    taskType: taskType as any,
    complexity,
    confidence: 0.8,
    details: {
      scores: {} as any,
      contextSignals: {
        hasStackTrace: false,
        hasErrorMessage: false,
        filePathCount: 0,
        hasCodeBlocks: false,
        isShortPrompt: false,
      },
      complexityFactors: {
        wordCount: 10,
        fileCount: 0,
        constraintCount: 0,
        technicalDepth: 0,
        hasCodeBlocks: false,
        hasMultipleSteps: false,
      },
    },
  };
}

describe('Router', () => {
  const config = DEFAULT_CONFIG;

  describe('Routing Table', () => {
    // Code Generation
    it('routes code_generation/low to haiku', () => {
      const result = route(makeClassification('code_generation', 2), 'create a function', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-haiku-4-5');
    });

    it('routes code_generation/mid to sonnet', () => {
      const result = route(makeClassification('code_generation', 5), 'implement a service', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-sonnet-4-6');
    });

    it('routes code_generation/high to sonnet', () => {
      const result = route(makeClassification('code_generation', 8), 'build a complex system', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-sonnet-4-6');
    });

    // Debugging
    it('routes debugging/low to sonnet', () => {
      const result = route(makeClassification('debugging', 2), 'fix bug', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-sonnet-4-6');
    });

    it('routes debugging/high to opus', () => {
      const result = route(makeClassification('debugging', 8), 'complex debug issue', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-opus-4-5');
    });

    // Refactoring
    it('routes refactoring/mid to opus', () => {
      const result = route(makeClassification('refactoring', 5), 'refactor module', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-opus-4-5');
    });

    // Explanation
    it('routes explanation/high to codex/o4-mini', () => {
      const result = route(makeClassification('explanation', 8), 'explain complex topic', config);
      expect(result.tool).toBe('codex');
      expect(result.model).toBe('o4-mini');
    });

    // Quick Answer
    it('routes quick_answer/low to haiku', () => {
      const result = route(makeClassification('quick_answer', 1), 'what is REST?', config);
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-haiku-4-5');
    });
  });

  describe('User Overrides', () => {
    it('respects --prefer codex', () => {
      const result = route(
        makeClassification('code_generation', 3),
        'create a function',
        config,
        { preferTool: 'codex' }
      );
      expect(result.tool).toBe('codex');
    });

    it('respects --prefer claude', () => {
      const result = route(
        makeClassification('explanation', 8), // normally routes to codex
        'explain complex topic',
        config,
        { preferTool: 'claude' }
      );
      expect(result.tool).toBe('claude');
    });

    it('respects --model override', () => {
      const result = route(
        makeClassification('code_generation', 2),
        'create a function',
        config,
        { forceModel: 'claude-opus-4-5' }
      );
      expect(result.model).toBe('claude-opus-4-5');
      expect(result.tool).toBe('claude');
    });

    it('resolves codex model to codex tool', () => {
      const result = route(
        makeClassification('code_generation', 2),
        'create a function',
        config,
        { forceModel: 'gpt-4o' }
      );
      expect(result.model).toBe('gpt-4o');
      expect(result.tool).toBe('codex');
    });
  });

  describe('Budget Strategy', () => {
    it('fast budget uses haiku', () => {
      const result = route(
        makeClassification('debugging', 8),
        'complex debug',
        config,
        { budget: 'fast' }
      );
      expect(result.model).toBe('claude-haiku-4-5');
    });

    it('quality budget uses opus', () => {
      const result = route(
        makeClassification('quick_answer', 1),
        'simple question',
        config,
        { budget: 'quality' }
      );
      expect(result.model).toBe('claude-opus-4-5');
    });

    it('balanced budget uses routing table', () => {
      const result = route(
        makeClassification('quick_answer', 1),
        'simple question',
        config,
        { budget: 'balanced' }
      );
      expect(result.model).toBe('claude-haiku-4-5');
    });
  });

  describe('Config Overrides', () => {
    it('matches pattern overrides', () => {
      const result = route(
        makeClassification('code_generation', 2),
        'create a rust web server',
        config
      );
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-opus-4-5');
      expect(result.reason).toContain('Config override');
    });

    it('matches python test pattern', () => {
      const result = route(
        makeClassification('test_writing', 3),
        'write a python test for the parser',
        config
      );
      expect(result.tool).toBe('claude');
      expect(result.model).toBe('claude-sonnet-4-6');
    });
  });

  describe('Disabled Tools', () => {
    it('falls back when preferred tool is disabled', () => {
      const modConfig: SmartRouteConfig = {
        ...config,
        tools: {
          ...config.tools,
          codex: { ...config.tools.codex, enabled: false },
        },
      };

      const result = route(
        makeClassification('explanation', 8), // normally goes to codex
        'explain complex topic',
        modConfig
      );
      // Should fall back to claude since codex is disabled
      expect(result.tool).toBe('claude');
    });
  });
});
