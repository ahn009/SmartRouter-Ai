import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import YAML from 'yaml';
import { SmartRouteConfig, DEFAULT_CONFIG } from './defaults';

export function getDataDir(): string {
  return path.join(os.homedir(), '.smartroute');
}

export function getConfigPath(): string {
  return path.join(getDataDir(), 'config.yaml');
}

export function getSessionsDir(): string {
  return path.join(getDataDir(), 'sessions');
}

export function getDbPath(): string {
  return path.join(getDataDir(), 'analytics.db');
}

function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const result = { ...target };
  for (const key of Object.keys(source) as (keyof T)[]) {
    const sourceVal = source[key];
    const targetVal = target[key];
    if (
      sourceVal &&
      typeof sourceVal === 'object' &&
      !Array.isArray(sourceVal) &&
      targetVal &&
      typeof targetVal === 'object' &&
      !Array.isArray(targetVal)
    ) {
      (result as any)[key] = deepMerge(
        targetVal as Record<string, any>,
        sourceVal as Record<string, any>
      );
    } else if (sourceVal !== undefined) {
      (result as any)[key] = sourceVal;
    }
  }
  return result;
}

function ensureDataDir(): void {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const sessionsDir = getSessionsDir();
  if (!fs.existsSync(sessionsDir)) {
    fs.mkdirSync(sessionsDir, { recursive: true });
  }
}

function writeDefaultConfig(): void {
  const configPath = getConfigPath();
  const yamlStr = YAML.stringify(DEFAULT_CONFIG);
  fs.writeFileSync(configPath, yamlStr, 'utf-8');
}

function validateConfig(config: any): config is Partial<SmartRouteConfig> {
  if (typeof config !== 'object' || config === null) return false;
  if (config.tools) {
    if (typeof config.tools !== 'object') return false;
    for (const tool of Object.keys(config.tools)) {
      if (config.tools[tool]) {
        const t = config.tools[tool];
        if (t.enabled !== undefined && typeof t.enabled !== 'boolean') return false;
        if (t.binary !== undefined && typeof t.binary !== 'string') return false;
        if (t.models !== undefined && !Array.isArray(t.models)) return false;
        if (t.default_model !== undefined && typeof t.default_model !== 'string') return false;
      }
    }
  }
  if (config.routing) {
    if (typeof config.routing !== 'object') return false;
    if (config.routing.default_tool && !['claude', 'codex'].includes(config.routing.default_tool)) {
      return false;
    }
    if (config.routing.strategy && !['fast', 'balanced', 'quality'].includes(config.routing.strategy)) {
      return false;
    }
  }
  return true;
}

let cachedConfig: SmartRouteConfig | null = null;

export function loadConfig(forceReload = false): SmartRouteConfig {
  if (cachedConfig && !forceReload) return cachedConfig;

  ensureDataDir();

  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    writeDefaultConfig();
    cachedConfig = { ...DEFAULT_CONFIG };
    return cachedConfig;
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = YAML.parse(raw);

    if (!validateConfig(parsed)) {
      console.warn('[smartroute] Invalid config file, using defaults');
      cachedConfig = { ...DEFAULT_CONFIG };
      return cachedConfig;
    }

    cachedConfig = deepMerge(DEFAULT_CONFIG, parsed as Partial<SmartRouteConfig>);
    return cachedConfig;
  } catch {
    console.warn('[smartroute] Failed to parse config file, using defaults');
    cachedConfig = { ...DEFAULT_CONFIG };
    return cachedConfig;
  }
}

export function resetConfigCache(): void {
  cachedConfig = null;
}

export { SmartRouteConfig, DEFAULT_CONFIG } from './defaults';
