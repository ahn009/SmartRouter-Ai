import * as fs from 'fs';
import * as path from 'path';
import { getDataDir } from '../config';

export interface ProviderHealth {
  provider: string;
  healthy: boolean;
  score: number;
  message?: string;
  checkedAt: number;
}

interface HealthState {
  providers: Record<string, ProviderHealth>;
}

const HEALTH_FILE = 'provider-health.json';
const HEALTH_TTL_MS = 10 * 60 * 1000;

function healthPath(): string {
  return path.join(getDataDir(), HEALTH_FILE);
}

export function loadHealthState(): HealthState {
  try {
    const p = healthPath();
    if (!fs.existsSync(p)) return { providers: {} };
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as HealthState;
  } catch {
    return { providers: {} };
  }
}

export function saveHealthState(state: HealthState): void {
  const p = healthPath();
  fs.writeFileSync(p, JSON.stringify(state, null, 2), 'utf-8');
}

export function getProviderHealth(provider: string): ProviderHealth | null {
  const state = loadHealthState();
  const h = state.providers[provider];
  if (!h) return null;
  if (Date.now() - h.checkedAt > HEALTH_TTL_MS) return null;
  return h;
}

export function updateProviderHealth(health: ProviderHealth): void {
  const state = loadHealthState();
  state.providers[health.provider] = health;
  saveHealthState(state);
}

export function scoreFromResult(success: boolean, rateLimited?: boolean, message?: string): number {
  if (success) return 100;
  if (rateLimited) return 20;
  if (message?.toLowerCase().includes('401')) return 10;
  return 30;
}
