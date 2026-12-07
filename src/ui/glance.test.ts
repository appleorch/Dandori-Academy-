import { describe, expect, it } from 'vitest';
import { afterFirstSentence, firstSentence, weatherIcon } from './glance';

describe('the glance line (I6)', () => {
  it('keeps the first sentence only', () => {
    expect(firstSentence('Bring Emberlings. The forge is hot!')).toBe('Bring Emberlings.');
    expect(firstSentence('One line, no stop')).toBe('One line, no stop');
    expect(firstSentence('Is it far? Not very.')).toBe('Is it far?');
    expect(firstSentence('  Padded.  ')).toBe('Padded.');
  });

  it('keeps the rest for More', () => {
    expect(afterFirstSentence('Bring Emberlings. The forge is hot!')).toBe('The forge is hot!');
    expect(afterFirstSentence('Only one.')).toBe('');
  });

  it('does not stop inside a number', () => {
    expect(firstSentence('Bring 2.5 shards home. Then rest.')).toBe('Bring 2.5 shards home.');
  });

  it('finds the weather picture', () => {
    expect(weatherIcon('🌧️ Rain: the water is up.')).toBe('🌧️');
  });
});
