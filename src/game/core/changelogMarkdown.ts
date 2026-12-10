import { CHANGELOG, ERAS, type Release } from './changelog';

/** Whether a release was a major, minor or patch release, by its number. */
export function releaseKind(version: string): 'major' | 'minor' | 'patch' {
  const [, minor, patch] = version.split('.').map(Number);
  if (patch > 0) return 'patch';
  return minor === 0 ? 'major' : 'minor';
}

const KIND = { major: 'Major', minor: 'Minor', patch: 'Patch' } as const;

function release(r: Release): string {
  const was = r.was ? `, was ${r.was}` : '';
  const head = `### ${r.version} (${r.date})\n\n_${KIND[releaseKind(r.version)]}${was}._`;
  return `${head}\n\n${r.changes.map((c) => `- ${c}`).join('\n')}\n`;
}

/** CHANGELOG.md, written from CHANGELOG: every release, newest first, grouped by major version. */
export function changelogMarkdown(): string {
  const parts = [
    '# Changelog',
    'Every release of Dandori Academy, newest first, grouped by major version. Written from `src/game/core/changelog.ts` by `npm run changelog`; do not edit by hand.',
    '## Versioning',
    [
      'Versions are **major.minor.patch**:',
      '',
      '- **Major**: the game’s core play changes, so old habits, boards or saves do not carry over.',
      '- **Minor**: something new to play, see or use: a feature, a mode, a section, a beast, a rework.',
      '- **Patch**: fixes, tuning, re-measured paces and medal times, speed and polish, with nothing new to learn.',
      '',
      'Until 3.46.2 every release went out as 0.N.0, whatever it held. All of them have been renumbered by these rules; each notes the number it was released under.',
    ].join('\n'),
  ];
  let major = -1;
  for (const r of CHANGELOG) {
    const m = Number(r.version.split('.')[0]);
    if (m !== major) {
      major = m;
      const era = ERAS[m];
      parts.push(`## ${m}.x: ${era.name}`, era.about);
    }
    parts.push(release(r).trimEnd());
  }
  return `${parts.join('\n\n')}\n`;
}
