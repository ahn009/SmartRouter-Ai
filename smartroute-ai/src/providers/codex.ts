import { execSync, spawn } from 'child_process';
import { ExecutionResult, ProviderAdapter, ProviderCapabilities, isRateLimited } from './types';
import { getModelCompatibility, setModelCompatibility } from './model-cache';

export const codexProvider: ProviderAdapter = {
  name: 'codex',
  async detect(binary: string): Promise<ProviderCapabilities> {
    try {
      const version = execSync(`${binary} --version 2>/dev/null`, { encoding: 'utf-8' }).trim().split('\n')[0];
      return { available: true, binaryPath: binary, version, models: ['gpt-4o','gpt-4.1'], supportsNonInteractive: true };
    } catch {
      return { available: false, models: [], supportsNonInteractive: false };
    }
  },
  async execute(prompt: string, model: string, binary: string): Promise<ExecutionResult> {
    const orderedModels = [model, 'gpt-4o', 'gpt-4.1'].filter((m, i, arr) => arr.indexOf(m) === i);
    for (const chosen of orderedModels) {
      const cached = getModelCompatibility('codex', chosen);
      if (cached?.status === 'rejected') continue;
      const res = await new Promise<ExecutionResult>((resolve) => {
      const start = Date.now();
      let out = '';
      let err = '';
      let rateLimited = false;
      const child = spawn(binary, ['exec', '--model', chosen, '--skip-git-repo-check', prompt], {
        stdio: ['inherit', 'pipe', 'pipe'],
        env: { ...process.env },
      });
      child.stdout?.on('data', (c: Buffer) => { const t = c.toString(); process.stdout.write(t); out += t; });
      child.stderr?.on('data', (c: Buffer) => { const t = c.toString(); process.stderr.write(t); err += t; if (isRateLimited(t)) rateLimited = true; });
      child.on('close', (code) => resolve({ success: code === 0, executionTimeMs: Date.now() - start, output: out, error: code === 0 ? undefined : err || `Codex exited with ${code}`, rateLimited }));
    });
      if (res.success) {
        setModelCompatibility({ provider: 'codex', model: chosen, status: 'ok', checkedAt: Date.now() });
        return res;
      }
      const errLower = (res.error || '').toLowerCase();
      if (errLower.includes('model is not supported') || errLower.includes('invalid_request_error')) {
        setModelCompatibility({ provider: 'codex', model: chosen, status: 'rejected', checkedAt: Date.now(), message: res.error });
        continue;
      }
      return res;
    }
    return { success: false, executionTimeMs: 0, output: '', error: 'No compatible codex model found' };
  },
};
