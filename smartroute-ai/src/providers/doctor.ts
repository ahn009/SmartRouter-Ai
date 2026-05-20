import { spawnSync } from 'child_process';
import { SmartRouteConfig } from '../config/defaults';
import { providerRegistry } from './index';

export interface ProviderDoctorResult {
  provider: string;
  enabled: boolean;
  installed: boolean;
  version?: string;
  nonInteractiveOk: boolean;
  authLikelyOk: boolean;
  notes: string[];
}

export async function diagnoseProviders(config: SmartRouteConfig): Promise<ProviderDoctorResult[]> {
  const results: ProviderDoctorResult[] = [];

  for (const [name, tool] of Object.entries(config.tools)) {
    const adapter = (providerRegistry as any)[name];
    const notes: string[] = [];
    let installed = false;
    let version: string | undefined;

    try {
      const which = spawnSync('bash', ['-lc', `which ${tool.binary}`], { encoding: 'utf-8' });
      installed = which.status === 0;
      if (!installed) notes.push('binary not found');
    } catch {
      installed = false;
      notes.push('which check failed');
    }

    if (installed) {
      const ver = spawnSync(tool.binary, ['--version'], { encoding: 'utf-8' });
      if (ver.status === 0) version = (ver.stdout || ver.stderr || '').trim().split('\n')[0];
      else notes.push('version command failed');
    }

    let nonInteractiveOk = false;
    let authLikelyOk = false;

    if (installed && adapter) {
      const smoke = spawnSync(tool.binary, name === 'codex' ? ['exec', '--model', tool.default_model, '--skip-git-repo-check', 'Respond with OK'] : ['-p', 'Respond with OK'], {
        encoding: 'utf-8',
        timeout: 15000,
      });
      const merged = `${smoke.stdout || ''}\n${smoke.stderr || ''}`;
      nonInteractiveOk = smoke.status === 0 || !merged.toLowerCase().includes('stdin is not a terminal');
      authLikelyOk = !merged.includes('401') && !merged.toLowerCase().includes('failed to authenticate');
      if (!nonInteractiveOk) notes.push('non-interactive execution failed');
      if (!authLikelyOk) notes.push('auth appears invalid');
    }

    results.push({ provider: name, enabled: tool.enabled, installed, version, nonInteractiveOk, authLikelyOk, notes });
  }

  return results;
}
