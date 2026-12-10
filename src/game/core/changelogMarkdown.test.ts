import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHANGELOG, ERAS } from './changelog';
import { changelogMarkdown, releaseKind } from './changelogMarkdown';

const FILE = new URL('../../../CHANGELOG.md', import.meta.url);

describe('CHANGELOG.md', () => {
  it('is written from the changelog (npm run changelog)', () => {
    const text = changelogMarkdown();
    if (process.env.UPDATE_CHANGELOG) writeFileSync(FILE, text);
    expect(readFileSync(FILE, 'utf8')).toBe(text);
  });

  it('numbers releases by what they hold: each major starts at .0.0 and has an era', () => {
    const majors = new Set(CHANGELOG.map((r) => Number(r.version.split('.')[0])));
    for (const m of majors) {
      expect(ERAS[m]).toBeDefined();
      const first = [...CHANGELOG].reverse().find((r) => r.version.startsWith(`${m}.`));
      expect(first?.version).toBe(m === 0 ? '0.1.0' : `${m}.0.0`);
    }
    expect(releaseKind('3.0.0')).toBe('major');
    expect(releaseKind('3.4.0')).toBe('minor');
    expect(releaseKind('3.4.1')).toBe('patch');
  });

  it('keeps a renumbered release’s old number, each used once', () => {
    const was = CHANGELOG.flatMap((r) => (r.was ? [r.was] : []));
    expect(new Set(was).size).toBe(was.length);
    for (const r of CHANGELOG) if (r.was) expect(r.was).toMatch(/^0\.\d+\.\d+$/);
  });
});
