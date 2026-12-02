import { PAD } from '../../game/commands/bindings';

/** Who holds which pad on the Players screen: browser pad indices, or null. */
export interface Lobby {
  /** Player 1's pad, if they came in on one; otherwise they have the keyboard, mouse or touch. */
  p1Pad: number | null;
  /** Player 2's pad: co-op is on while there is one. */
  partner: number | null;
}

export interface LobbyPress {
  index: number;
  /** Buttons that went down this frame. */
  pressed: readonly number[];
}

/**
 * One frame of the Players screen on pads. A on a pad nobody holds joins player 2 (or, with
 * player 2 already in, becomes player 1's pad); B on player 2's pad drops them; Y on player 1's
 * pad hands it to player 2, leaving player 1 the keyboard and mouse. A, B or Menu on player 1's
 * pad, or Menu on any, is done.
 */
export function lobbyStep(lobby: Lobby, presses: readonly LobbyPress[]): Lobby & { done: boolean } {
  let { p1Pad, partner } = lobby;
  let done = false;
  for (const { index, pressed } of presses) {
    const has = (button: number) => pressed.includes(button);
    if (has(PAD.menu)) done = true;
    if (index === partner) {
      if (has(PAD.b)) partner = null;
    } else if (index === p1Pad) {
      if (has(PAD.y) && partner === null) {
        partner = index;
        p1Pad = null;
      } else if (has(PAD.a) || has(PAD.b)) done = true;
    } else if (has(PAD.a)) {
      if (partner === null) partner = index;
      else if (p1Pad === null) p1Pad = index;
    }
  }
  return { p1Pad, partner, done };
}

/** A pad's name as the browser gives it, without the vendor and product codes. */
export function padLabel(id: string): string {
  const name = id
    .replace(/\(.*?\)/g, '')
    .replace(/\b(Vendor|Product):?\s*[0-9a-f]{4}\b/gi, '')
    .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (/xbox|xinput/i.test(id)) return 'Xbox Controller';
  if (/dualsense/i.test(id)) return 'DualSense';
  if (/dualshock|playstation|054c/i.test(id)) return 'PlayStation Controller';
  if (/pro controller|nintendo|057e/i.test(id)) return 'Switch Pro Controller';
  return name.length > 0 && name.length <= 32 ? name : 'Controller';
}
