import { spawn } from 'child_process';

export type ProviderName = 'claude' | 'codex' | 'gemini' | 'jules';

export interface ExecutionResult {
  success: boolean;
  executionTimeMs: number;
  output: string;
  error?: string;
  rateLimited?: boolean;
}

export interface ProviderCapabilities {
  available: boolean;
  binaryPath?: string;
  version?: string;
  models: string[];
  supportsNonInteractive: boolean;
}

export interface ProviderAdapter {
  name: ProviderName;
  detect(binary: string): Promise<ProviderCapabilities>;
  execute(prompt: string, model: string, binary: string): Promise<ExecutionResult>;
}

export function detectBinary(binary: string): { available: boolean; binaryPath?: string; version?: string } {
  try {
    const which = spawn('bash', ['-lc', `which ${binary}`], { stdio: ['ignore', 'pipe', 'ignore'] });
    return { available: true, binaryPath: binary, version: undefined };
  } catch {
    return { available: false };
  }
}

export function isRateLimited(msg: string): boolean {
  const m = msg.toLowerCase();
  return m.includes('rate limit') || m.includes('quota') || m.includes('429') || m.includes('limit reached');
}
