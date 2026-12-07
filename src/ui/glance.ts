/**
 * Less text everywhere (I6): the shortest honest version of a paragraph, for the line that shows
 * before More is opened.
 */

/** A paragraph's first sentence, or the whole of it if it has only one. */
export function firstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/s.exec(text.trim());
  return (match ? match[0] : text).trim();
}

/** A weather line's picture: the emoji the line starts with. */
export function weatherIcon(line: string): string {
  return line.trim().split(/\s/)[0] ?? '';
}

/** What follows the first sentence: the rest of the paragraph, for More. */
export function afterFirstSentence(text: string): string {
  return text.trim().slice(firstSentence(text).length).trim();
}
