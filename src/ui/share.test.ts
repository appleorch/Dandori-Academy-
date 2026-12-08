import { describe, expect, it } from 'vitest';
import { parseLink } from './share';

describe('shared links (J13)', () => {
  it('reads a replay hash or a room code from the address, and nothing else', () => {
    const hash = 'a'.repeat(64);
    expect(parseLink(`?watch=${hash}`)).toEqual({ watch: hash });
    expect(parseLink('?join=K7QX2M')).toEqual({ join: 'K7QX2M' });
    expect(parseLink('?watch=not-a-hash')).toBeNull();
    expect(parseLink('?join=<script>')).toBeNull();
    expect(parseLink('')).toBeNull();
  });
});
