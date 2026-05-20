import * as fs from 'fs';
import * as path from 'path';
import { getDataDir } from '../config';

export interface ModelCompatibility {
  provider: string;
  model: string;
  status: 'ok' | 'rejected' | 'unknown';
  checkedAt: number;
  message?: string;
}

interface ModelState {
  models: Record<string, ModelCompatibility>;
}

const FILE = 'model-compat.json';
const TTL_MS = 24 * 60 * 60 * 1000;

function p() { return path.join(getDataDir(), FILE); }
function key(provider: string, model: string) { return `${provider}:${model}`; }

function load(): ModelState {
  try {
    if (!fs.existsSync(p())) return { models: {} };
    return JSON.parse(fs.readFileSync(p(), 'utf-8')) as ModelState;
  } catch {
    return { models: {} };
  }
}

function save(s: ModelState) { fs.writeFileSync(p(), JSON.stringify(s, null, 2), 'utf-8'); }

export function getModelCompatibility(provider: string, model: string): ModelCompatibility | null {
  const s = load();
  const v = s.models[key(provider, model)];
  if (!v) return null;
  if (Date.now() - v.checkedAt > TTL_MS) return null;
  return v;
}

export function setModelCompatibility(v: ModelCompatibility): void {
  const s = load();
  s.models[key(v.provider, v.model)] = v;
  save(s);
}
