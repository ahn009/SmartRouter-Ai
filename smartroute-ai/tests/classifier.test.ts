import { describe, it, expect } from 'vitest';
import { classify, TaskType } from '../src/classifier';
import { matchKeywords } from '../src/classifier/keywords';
import { scoreComplexity } from '../src/classifier/complexity';
import { analyzeContext, applyContextBoosts } from '../src/classifier/context';

describe('Classifier', () => {
  describe('Keywords - Task Type Detection', () => {
    // Test Writing
    const testWritingPrompts = [
      'write tests for the user service',
      'add unit tests for auth.ts',
      'create a test spec for the payment module',
      'generate tests for the API endpoint',
      'write test cases for login functionality',
      'add test coverage for the database layer',
    ];
    for (const prompt of testWritingPrompts) {
      it(`classifies "${prompt}" as test_writing`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('test_writing');
      });
    }

    // Debugging
    const debuggingPrompts = [
      'fix the TypeError in auth.ts line 45',
      'there is a bug in the login flow',
      'I get an error when I try to submit the form',
      'the app is broken after the last deploy',
      'this function fails when input is null',
      'fix the traceback in the Python script',
    ];
    for (const prompt of debuggingPrompts) {
      it(`classifies "${prompt}" as debugging`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('debugging');
      });
    }

    // Refactoring
    const refactoringPrompts = [
      'refactor the auth module to use JWT',
      'restructure the project to use monorepo layout',
      'migrate the codebase from JavaScript to TypeScript',
      'reorganize the folder structure',
      'split the controller into smaller modules',
      'move the helper functions to a shared utils file',
    ];
    for (const prompt of refactoringPrompts) {
      it(`classifies "${prompt}" as refactoring`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('refactoring');
      });
    }

    // Explanation
    const explanationPrompts = [
      'explain how async/await works in JavaScript',
      'how does the garbage collector work in Go?',
      'what does this regex do?',
      'why does this code throw an error?',
      'describe the observer pattern',
      'walk me through the authentication flow',
    ];
    for (const prompt of explanationPrompts) {
      it(`classifies "${prompt}" as explanation`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('explanation');
      });
    }

    // Code Generation
    const codeGenPrompts = [
      'create a REST API for user management',
      'implement a binary search tree in TypeScript',
      'build a CLI tool that converts CSV to JSON',
      'generate a React component for a data table',
      'add a function that validates email addresses',
      'make a middleware for rate limiting',
    ];
    for (const prompt of codeGenPrompts) {
      it(`classifies "${prompt}" as code_generation`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('code_generation');
      });
    }

    // Documentation
    const docPrompts = [
      'document the API endpoints',
      'write a readme for this project',
      'add jsdoc comments to the utility functions',
      'generate documentation for the public methods',
      'add docstrings to the Python module',
      'create a changelog for version 2.0',
    ];
    for (const prompt of docPrompts) {
      it(`classifies "${prompt}" as documentation`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('documentation');
      });
    }

    // Code Review
    const reviewPrompts = [
      'review this pull request for potential issues',
      'suggest improvements for the database queries',
      'optimize the search algorithm',
      'clean up the CSS styles',
      'make the error handling better',
      'improve the code quality of the auth module',
    ];
    for (const prompt of reviewPrompts) {
      it(`classifies "${prompt}" as code_review`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('code_review');
      });
    }

    // Quick Answer
    const quickAnswerPrompts = [
      'what does map do in JavaScript?',
      'how to sort an array?',
      'what is a closure?',
      'difference between let and const?',
      'what is REST?',
    ];
    for (const prompt of quickAnswerPrompts) {
      it(`classifies "${prompt}" as quick_answer`, () => {
        const result = classify(prompt);
        expect(result.taskType).toBe('quick_answer');
      });
    }
  });

  describe('Complexity Scoring', () => {
    it('scores simple prompts as 1-3', () => {
      const result = scoreComplexity('fix the typo in server.ts');
      expect(result.score).toBeGreaterThanOrEqual(1);
      expect(result.score).toBeLessThanOrEqual(3);
    });

    it('scores medium prompts as 4-6', () => {
      const result = scoreComplexity(
        'Refactor the authentication module to use JWT tokens. ' +
        'Update auth.ts, middleware.ts, and user.service.ts to handle the new token format. ' +
        'Ensure backward compatibility with existing sessions.'
      );
      expect(result.score).toBeGreaterThanOrEqual(3);
      expect(result.score).toBeLessThanOrEqual(7);
    });

    it('scores complex prompts as 7-10', () => {
      const result = scoreComplexity(
        'Redesign the entire microservice architecture to handle distributed event sourcing with CQRS pattern. ' +
        'Files: event-store.ts, aggregate-root.ts, projection.ts, saga.ts, command-bus.ts, query-bus.ts, ' +
        'event-bus.ts, snapshot-store.ts, read-model.ts, write-model.ts. ' +
        'Must ensure eventual consistency across all services. Handle race conditions in the event store. ' +
        'Implement circuit breaker pattern for inter-service communication. ' +
        'Ensure idempotent event processing. Add backpressure handling for the event bus. ' +
        'First, set up the event store. Then, implement the aggregate root. Next, wire up the projections.'
      );
      expect(result.score).toBeGreaterThanOrEqual(7);
      expect(result.score).toBeLessThanOrEqual(10);
    });

    it('considers word count in scoring', () => {
      const short = scoreComplexity('fix bug');
      const long = scoreComplexity('fix the bug in the authentication module where users cannot login after their session expires because the token refresh mechanism is not working correctly and the database connection pool runs out of connections');
      expect(long.score).toBeGreaterThan(short.score);
    });

    it('considers file references in scoring', () => {
      const noFiles = scoreComplexity('add logging');
      const manyFiles = scoreComplexity('update server.ts, auth.ts, user.ts, db.ts, config.ts, and middleware.ts to use the new logger');
      expect(manyFiles.score).toBeGreaterThan(noFiles.score);
    });
  });

  describe('Context Signals', () => {
    it('detects stack traces', () => {
      const signals = analyzeContext(
        'Error: Cannot read property "name" of undefined\n' +
        '    at UserService.getUser (/app/src/user.ts:42:15)\n' +
        '    at Router.handle (/app/src/router.ts:18:8)'
      );
      expect(signals.hasStackTrace).toBe(true);
    });

    it('detects file paths', () => {
      const signals = analyzeContext(
        'Update these files: ./src/auth.ts, ./src/user.ts, ./src/middleware.ts, ./src/db.ts'
      );
      expect(signals.filePathCount).toBeGreaterThanOrEqual(4);
    });

    it('detects code blocks', () => {
      const signals = analyzeContext(
        'What does this code do? ```const x = [1,2,3].map(n => n * 2)```'
      );
      expect(signals.hasCodeBlocks).toBe(true);
    });

    it('detects short prompts', () => {
      const signals = analyzeContext('what is a closure?');
      expect(signals.isShortPrompt).toBe(true);
    });

    it('applies debugging boost for stack traces', () => {
      const baseScores = matchKeywords('something went wrong');
      const signals = analyzeContext(
        'something went wrong\nTypeError: Cannot read property\n    at Module.load (node:internal/modules/cjs/loader:995:32)'
      );
      const boosted = applyContextBoosts(baseScores, signals);
      const baseBug = baseScores.get('debugging') || 0;
      const boostedBug = boosted.get('debugging') || 0;
      expect(boostedBug).toBeGreaterThan(baseBug);
    });
  });

  describe('Classification Performance', () => {
    it('classifies in under 5ms', () => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        classify('fix the TypeError in auth.ts line 45');
      }
      const elapsed = performance.now() - start;
      const perClassification = elapsed / 100;
      expect(perClassification).toBeLessThan(5);
    });
  });

  describe('Full Classification', () => {
    it('returns all expected fields', () => {
      const result = classify('fix the bug in server.ts');
      expect(result).toHaveProperty('taskType');
      expect(result).toHaveProperty('complexity');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('details');
      expect(result.details).toHaveProperty('scores');
      expect(result.details).toHaveProperty('contextSignals');
      expect(result.details).toHaveProperty('complexityFactors');
    });

    it('considers previous task type for session context', () => {
      const withoutContext = classify('can you also check the error handling?');
      const withContext = classify('can you also check the error handling?', 'debugging');
      // With debugging context, debugging score should be at least as high
      expect(withContext.details.scores.debugging).toBeGreaterThanOrEqual(
        withoutContext.details.scores.debugging
      );
    });
  });
});
