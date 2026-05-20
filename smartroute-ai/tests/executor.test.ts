import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as childProcess from 'child_process';
import { EventEmitter } from 'events';
import { Readable, Writable } from 'stream';

// Mock child_process
vi.mock('child_process', () => ({
  spawn: vi.fn(),
  execSync: vi.fn(),
}));

describe('Executor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Claude Executor', () => {
    it('constructs correct spawn command for claude', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      // Import after mocking
      const { runClaude } = await import('../src/executor/claude');

      const resultPromise = runClaude('fix the bug', 'claude-sonnet-4-6', 'claude');

      // Simulate successful completion
      mockProcess.stdout.emit('data', Buffer.from('Fixed the bug!\n'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;

      expect(childProcess.spawn).toHaveBeenCalledWith(
        'claude',
        ['-p', 'fix the bug', '--model', 'claude-sonnet-4-6', '--output-format', 'stream-json', '--verbose'],
        expect.objectContaining({
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      );
      expect(result.success).toBe(true);
    });

    it('handles non-zero exit code', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runClaude } = await import('../src/executor/claude');

      const resultPromise = runClaude('fix bug', 'claude-sonnet-4-6');

      mockProcess.stderr.emit('data', Buffer.from('Some error occurred'));
      mockProcess.emit('close', 1);

      const result = await resultPromise;
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('detects rate limiting', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runClaude } = await import('../src/executor/claude');

      const resultPromise = runClaude('fix bug', 'claude-sonnet-4-6');

      mockProcess.stderr.emit('data', Buffer.from('Error: rate limit exceeded'));
      mockProcess.emit('close', 1);

      const result = await resultPromise;
      expect(result.rateLimited).toBe(true);
    });

    it('parses stream-json output', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runClaude } = await import('../src/executor/claude');

      const resultPromise = runClaude('fix bug', 'claude-sonnet-4-6');

      const jsonLine = JSON.stringify({
        type: 'assistant',
        message: {
          content: [{ type: 'text', text: 'Here is the fix' }],
        },
      });
      mockProcess.stdout.emit('data', Buffer.from(jsonLine + '\n'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;
      expect(result.success).toBe(true);
      expect(result.output).toContain('Here is the fix');
    });
  });

  describe('Codex Executor', () => {
    it('constructs correct spawn command for codex', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runCodex } = await import('../src/executor/codex');

      const resultPromise = runCodex('explain closures', 'o4-mini', 'codex');

      mockProcess.stdout.emit('data', Buffer.from('A closure is...\n'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;

      expect(childProcess.spawn).toHaveBeenCalledWith(
        'codex',
        ['exec', '--model', 'o4-mini', '--skip-git-repo-check', 'explain closures'],
        expect.objectContaining({
          stdio: ['inherit', 'pipe', 'pipe'],
        })
      );
      expect(result.success).toBe(true);
    });

    it('captures output from codex', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runCodex } = await import('../src/executor/codex');

      const resultPromise = runCodex('explain closures', 'o4-mini');

      mockProcess.stdout.emit('data', Buffer.from('A closure captures'));
      mockProcess.stdout.emit('data', Buffer.from(' variables from outer scope'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;
      expect(result.output).toContain('A closure captures');
      expect(result.output).toContain('variables from outer scope');
    });

    it('handles codex errors', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { runCodex } = await import('../src/executor/codex');

      const resultPromise = runCodex('do something', 'o4-mini');

      mockProcess.stderr.emit('data', Buffer.from('Error: auth failed'));
      mockProcess.emit('close', 1);

      const result = await resultPromise;
      expect(result.success).toBe(false);
    });
  });

  describe('Executor Dispatcher', () => {
    it('dispatches to claude for claude decisions', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { execute } = await import('../src/executor');
      const { DEFAULT_CONFIG } = await import('../src/config/defaults');

      const resultPromise = execute(
        'fix bug',
        { tool: 'claude', model: 'claude-sonnet-4-6', reason: 'test' },
        DEFAULT_CONFIG
      );

      mockProcess.stdout.emit('data', Buffer.from('done'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;
      expect(result.success).toBe(true);
      expect(childProcess.spawn).toHaveBeenCalledWith(
        'claude',
        expect.arrayContaining(['-p', 'fix bug']),
        expect.any(Object)
      );
    });

    it('dispatches to codex for codex decisions', async () => {
      const mockProcess = createMockProcess();
      (childProcess.spawn as any).mockReturnValue(mockProcess);

      const { execute } = await import('../src/executor');
      const { DEFAULT_CONFIG } = await import('../src/config/defaults');

      const resultPromise = execute(
        'explain something',
        { tool: 'codex', model: 'o4-mini', reason: 'test' },
        DEFAULT_CONFIG
      );

      mockProcess.stdout.emit('data', Buffer.from('explanation'));
      mockProcess.emit('close', 0);

      const result = await resultPromise;
      expect(result.success).toBe(true);
      expect(childProcess.spawn).toHaveBeenCalledWith(
        'codex',
        expect.arrayContaining(['--model', 'o4-mini']),
        expect.any(Object)
      );
    });
  });
});

function createMockProcess(): any {
  const proc = new EventEmitter() as any;
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.stdin = {
    write: vi.fn(),
    end: vi.fn(),
  };
  proc.kill = vi.fn();
  proc.pid = 12345;
  return proc;
}
