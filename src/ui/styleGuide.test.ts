import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPROUT_KINDS } from '../game/workers/sprouts';

/**
 * The style guide's rule (docs-design/STYLE_GUIDE.md, K6): every rule that colours text by kind
 * covers all five kinds, so a kind added later is never left in plain white.
 */
describe('one style for every kind (K6)', () => {
  it('styles all five kinds wherever text is coloured by kind', () => {
    const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
    const rules = [...css.matchAll(/([^{}]+)\{\s*color: var\(--kind-(\w+)-text/g)];
    const groups = new Map<string, Set<string>>();
    for (const [, selector, kind] of rules) {
      const shape = selector.trim().replace(new RegExp(`\\b${kind}\\b`, 'g'), '<kind>');
      groups.set(shape, (groups.get(shape) ?? new Set()).add(kind));
    }
    expect(groups.size).toBeGreaterThan(0);
    for (const [shape, kinds] of groups) {
      expect([shape, [...kinds].sort()]).toEqual([shape, [...SPROUT_KINDS].sort()]);
    }
  });
});
