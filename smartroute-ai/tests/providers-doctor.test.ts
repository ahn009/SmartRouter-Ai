import { describe, it, expect } from 'vitest';
import { diagnoseProviders } from '../src/providers/doctor';
import { DEFAULT_CONFIG } from '../src/config/defaults';

describe('Provider Doctor', () => {
  it('returns diagnostics entries for configured providers', async () => {
    const results = await diagnoseProviders(DEFAULT_CONFIG);
    const names = results.map(r => r.provider);
    expect(names).toContain('claude');
    expect(names).toContain('codex');
    expect(names).toContain('gemini');
    expect(names).toContain('jules');
  });

  it('provides required fields', async () => {
    const results = await diagnoseProviders(DEFAULT_CONFIG);
    for (const r of results) {
      expect(typeof r.enabled).toBe('boolean');
      expect(typeof r.installed).toBe('boolean');
      expect(typeof r.nonInteractiveOk).toBe('boolean');
      expect(typeof r.authLikelyOk).toBe('boolean');
      expect(Array.isArray(r.notes)).toBe(true);
    }
  });
});
