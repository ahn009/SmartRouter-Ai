import { spawn, ChildProcess } from 'child_process';

export interface ExecutionResult {
  success: boolean;
  executionTimeMs: number;
  output: string;
  error?: string;
  rateLimited?: boolean;
}

function isRateLimitMessage(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes('rate limit') ||
    m.includes('quota') ||
    m.includes('too many requests') ||
    m.includes('429') ||
    m.includes('limit reached')
  );
}

function runClaudeAttempt(
  args: string[],
  parseJsonStream: boolean,
  binary: string
): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    let output = '';
    let errorOutput = '';
    let rateLimited = false;

    let child: ChildProcess;
    try {
      child = spawn(binary, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, CLAUDE_CODE_NO_STDIN_TIMEOUT: '1' },
      });
    } catch (err: any) {
      resolve({
        success: false,
        executionTimeMs: Date.now() - startTime,
        output: '',
        error: `Failed to spawn claude: ${err.message}`,
      });
      return;
    }

    child.stdout?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();

      if (!parseJsonStream) {
        process.stdout.write(text);
        output += text;
        return;
      }

      const lines = text.split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const data = JSON.parse(line);
          if (data.type === 'assistant' && data.message) {
            for (const block of data.message.content || []) {
              if (block.type === 'text' && typeof block.text === 'string') {
                process.stdout.write(block.text);
                output += block.text;
              }
            }
          } else if (data.type === 'content_block_delta' && data.delta?.text) {
            process.stdout.write(data.delta.text);
            output += data.delta.text;
          } else if (typeof data.result === 'string') {
            process.stdout.write(data.result);
            output += data.result;
          }
        } catch {
          process.stdout.write(line + '\n');
          output += line + '\n';
        }
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      const msg = chunk.toString();
      errorOutput += msg;
      if (isRateLimitMessage(msg)) rateLimited = true;
      process.stderr.write(msg);
    });

    child.on('error', (err) => {
      resolve({
        success: false,
        executionTimeMs: Date.now() - startTime,
        output,
        error: `Claude process error: ${err.message}`,
        rateLimited,
      });
    });

    child.on('close', (code) => {
      if (output && !output.endsWith('\n')) process.stdout.write('\n');
      resolve({
        success: code === 0,
        executionTimeMs: Date.now() - startTime,
        output,
        error: code !== 0 ? errorOutput || `Claude exited with code ${code}` : undefined,
        rateLimited,
      });
    });
  });
}

export async function runClaude(prompt: string, model: string, binary = 'claude'): Promise<ExecutionResult> {
  // Attempt 1: stream-json mode (best for structured streaming)
  const streamJsonArgs = ['-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose'];
  const first = await runClaudeAttempt(streamJsonArgs, true, binary);

  if (first.success) return first;
  if (first.rateLimited) return first;

  // Compatibility fallback for Claude CLI versions that reject stream-json flags
  const err = (first.error || '').toLowerCase();
  const needsFallback =
    err.includes('output-format=stream-json requires --verbose') ||
    err.includes('unexpected argument') ||
    err.includes('warning: no stdin data received') ||
    err.includes('unknown option');

  if (!needsFallback) return first;

  const plainArgs = ['-p', prompt, '--model', model];
  return runClaudeAttempt(plainArgs, false, binary);
}
