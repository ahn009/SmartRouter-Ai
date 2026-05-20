import { ProviderAdapter, ProviderCapabilities, ProviderName } from './types';
import { claudeProvider } from './claude';
import { codexProvider } from './codex';
import { makeGenericProvider } from './generic-cli';
import { SmartRouteConfig } from '../config/defaults';

export const providerRegistry: Record<ProviderName, ProviderAdapter> = {
  claude: claudeProvider,
  codex: codexProvider,
  gemini: makeGenericProvider('gemini'),
  jules: makeGenericProvider('jules'),
};

export async function probeProviders(config: SmartRouteConfig): Promise<Record<string, ProviderCapabilities>> {
  const out: Record<string, ProviderCapabilities> = {};
  for (const [name, adapter] of Object.entries(providerRegistry)) {
    const tool = (config.tools as any)[name];
    const bin = tool?.binary || name;
    out[name] = await adapter.detect(bin);
  }
  return out;
}
