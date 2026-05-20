import { spawn, ChildProcess } from 'child_process';

export interface ExecutionResult {
  success: boolean;
  executionTimeMs: number;
  output: string;
  error?: string;
  rateLimited?: boolean;
}

export function runCodex(prompt: string, model: string, binary = 'codex'): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    let output = '';
    let errorOutput = '';
    let rateLimited = false;

    let child: ChildProcess;
    try {
      child = spawn(binary, [
        'exec',
        '--model', model,
        '--skip-git-repo-check',
        prompt,
      ], {
        stdio: ['inherit', 'pipe', 'pipe'],
        env: { ...process.env },
      });
    } catch (err: any) {
      resolve({
        success: false,
        executionTimeMs: Date.now() - startTime,
        output: '',
        error: `Failed to spawn codex: ${err.message}`,
      });
      return;
    }

    child.stdout?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      process.stdout.write(text);
      output += text;
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      const msg = chunk.toString();
      errorOutput += msg;

      if (
        msg.includes('rate limit') ||
        msg.includes('quota') ||
        msg.includes('too many requests') ||
        msg.includes('429') ||
        msg.includes('Rate limit') ||
        msg.includes('limit reached')
      ) {
        rateLimited = true;
      }

      process.stderr.write(msg);
    });

    child.on('error', (err) => {
      resolve({
        success: false,
        executionTimeMs: Date.now() - startTime,
        output,
        error: `Codex process error: ${err.message}`,
      });
    });

    child.on('close', (code) => {
      if (output && !output.endsWith('\n')) {
        process.stdout.write('\n');
      }
      resolve({
        success: code === 0,
        executionTimeMs: Date.now() - startTime,
        output,
        error: code !== 0 ? errorOutput || `Codex exited with code ${code}` : undefined,
        rateLimited,
      });
    });
  });
}
