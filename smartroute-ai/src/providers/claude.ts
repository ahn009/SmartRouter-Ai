import { execSync, spawn } from 'child_process';
import { ExecutionResult, ProviderAdapter, ProviderCapabilities, isRateLimited } from './types';

function runAttempt(args: string[], parseJson: boolean, binary: string): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    let output = '';
    let errOut = '';
    let rateLimited = false;

    const child = spawn(binary, args, { stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env } });

    child.stdout?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      if (!parseJson) {
        process.stdout.write(text);
        output += text;
        return;
      }
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        try {
          const data = JSON.parse(line);
          if (data?.type === 'assistant' && data?.message?.content) {
            for (const b of data.message.content) {
              if (b.type === 'text') {
                process.stdout.write(b.text);
                output += b.text;
              }
            }
          } else if (data?.delta?.text) {
            process.stdout.write(data.delta.text);
            output += data.delta.text;
          }
        } catch {
          process.stdout.write(line + '\n');
          output += line + '\n';
        }
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      const msg = chunk.toString();
      errOut += msg;
      if (isRateLimited(msg)) rateLimited = true;
      process.stderr.write(msg);
    });

    child.on('close', (code) => resolve({
      success: code === 0,
      executionTimeMs: Date.now() - start,
      output,
      error: code === 0 ? undefined : errOut || `Claude exited with ${code}`,
      rateLimited,
    }));
  });
}

export const claudeProvider: ProviderAdapter = {
  name: 'claude',
  async detect(binary: string): Promise<ProviderCapabilities> {
    try {
      const version = execSync(`${binary} --version 2>/dev/null`, { encoding: 'utf-8' }).trim().split('\n')[0];
      return { available: true, binaryPath: binary, version, models: ['claude-haiku-4-5','claude-sonnet-4-6','claude-opus-4-5'], supportsNonInteractive: true };
    } catch {
      return { available: false, models: [], supportsNonInteractive: false };
    }
  },
  async execute(prompt: string, model: string, binary: string): Promise<ExecutionResult> {
    const first = await runAttempt(['-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose'], true, binary);
    if (first.success || first.rateLimited) return first;
    return runAttempt(['-p', prompt, '--model', model], false, binary);
  },
};
