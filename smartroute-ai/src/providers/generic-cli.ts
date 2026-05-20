import { execSync, spawn } from 'child_process';
import { ExecutionResult, ProviderAdapter, ProviderCapabilities, ProviderName, isRateLimited } from './types';

export function makeGenericProvider(name: ProviderName): ProviderAdapter {
  return {
    name,
    async detect(binary: string): Promise<ProviderCapabilities> {
      try {
        const version = execSync(`${binary} --version 2>/dev/null`, { encoding: 'utf-8' }).trim().split('\n')[0];
        return { available: true, binaryPath: binary, version, models: ['default'], supportsNonInteractive: true };
      } catch {
        return { available: false, models: [], supportsNonInteractive: false };
      }
    },
    async execute(prompt: string, model: string, binary: string): Promise<ExecutionResult> {
      return new Promise((resolve) => {
        const start = Date.now();
        let out = '';
        let err = '';
        let rateLimited = false;
        const child = spawn(binary, [prompt], { stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env } });
        child.stdout?.on('data', (c: Buffer) => { const t = c.toString(); process.stdout.write(t); out += t; });
        child.stderr?.on('data', (c: Buffer) => { const t = c.toString(); process.stderr.write(t); err += t; if (isRateLimited(t)) rateLimited = true; });
        child.on('close', (code) => resolve({ success: code === 0, executionTimeMs: Date.now() - start, output: out, error: code === 0 ? undefined : err || `${name} exited with ${code}`, rateLimited }));
      });
    },
  };
}
