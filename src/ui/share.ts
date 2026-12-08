/**
 * Sharing (J13): a link to a board run's replay, or an invite to an online room, handed to the
 * phone's share sheet where there is one, else copied. The game reads both back when it opens
 * on such a link (`takeLink`).
 */

export type ShareOutcome = 'shared' | 'copied' | 'failed';

/** The game's own address, without any link it was opened on. */
function home(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function watchLink(hash: string): string {
  return `${home()}?watch=${encodeURIComponent(hash)}`;
}

export function joinLink(code: string): string {
  return `${home()}?join=${encodeURIComponent(code)}`;
}

/** Hands a link over: the share sheet on a phone, the clipboard elsewhere. */
export async function shareLink(url: string, title: string): Promise<ShareOutcome> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ url, title });
      return 'shared';
    }
  } catch (error) {
    // Dismissed on purpose: nothing more to do. Any other failure falls back to copying.
    if (error instanceof DOMException && error.name === 'AbortError') return 'failed';
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** What the game was opened to do, from its address. */
export type OpenedLink = { watch: string } | { join: string } | null;

/** A link's ask, if the address holds one: a run's replay hash, or a room code. */
export function parseLink(search: string): OpenedLink {
  const params = new URLSearchParams(search);
  const watch = params.get('watch');
  if (watch && /^[0-9a-f]{64}$/.test(watch)) return { watch };
  const join = params.get('join');
  if (join && /^[A-Za-z0-9]{4,8}$/.test(join)) return { join };
  return null;
}

let taken = false;

/** The link the game was opened on, once: read and taken off the address so a reload is clean. */
export function takeLink(): OpenedLink {
  if (taken || typeof window === 'undefined') return null;
  taken = true;
  const link = parseLink(window.location.search);
  if (link) window.history.replaceState(null, '', home() + window.location.hash);
  return link;
}

/** An invite opened on, kept for the battle screen to join once it is shown. */
export const pendingInvite: { code: string | null } = { code: null };
