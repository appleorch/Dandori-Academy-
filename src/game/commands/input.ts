import { CAPTAIN } from '../core/config';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import {
  actionsForKey,
  DEFAULT_BINDINGS,
  RESERVED_KEY,
  type Action,
  type Bindings,
} from './bindings';
import {
  nudge,
  pinchTo,
  settle,
  toggle,
  type ZoomJump,
  type ZoomLadder,
} from '../camera/zoomLadder';
import { noteDevice } from './device';
import { PadReader, type PadFrame, type PadSnapshot, type Vec } from './gamepad';
import { KindSwipe, type KindStep } from './kindSwipe';
import { CrewGesture, type CrewAsk } from './crewGesture';
import { hitWarden, WardenGesture, type WardenAction, type WardenHit } from './wardenGesture';

/** One simulation step's worth of player commands. */
export interface InputState {
  moveX: number;
  moveZ: number;
  cursorX: number;
  cursorZ: number;
  throwHeld: boolean;
  whistleHeld: boolean;
  dismiss: boolean;
  /** Send the whole squad running to the cursor. */
  rush: boolean;
  /** Switch the kind of Sproutling to throw: to the next one in the squad, the previous one, or a given kind. */
  cycleKind: boolean;
  cycleBack: boolean;
  /** A kind to throw, or 'any' for whoever stands nearest the Warden. */
  selectKind: SproutKind | 'any' | null;
}

export const NO_INPUT: InputState = {
  moveX: 0,
  moveZ: 0,
  cursorX: 0,
  cursorZ: 0,
  throwHeld: false,
  whistleHeld: false,
  dismiss: false,
  rush: false,
  cycleKind: false,
  cycleBack: false,
  selectKind: null,
};

const DEFAULT_ZOOM = 26;
/** Tall, narrow screens see little to the sides, so they start further out. */
const PORTRAIT_ZOOM = 38;
const STICK_DEADZONE = 0.2;
/** Zoom while a zoom key or button is held, as the log of the ratio per second. */
const ZOOM_KEY_RATE = 1;
/** Zoom per unit of wheel scroll, as the log of the ratio. */
const ZOOM_WHEEL_RATE = 0.0008;
/** The map's fitted zoom until the camera has measured the field and the screen. */
const DEFAULT_FIT = 150;
/** With the right stick at rest, the pad's cursor sits this far ahead of the Warden as they walk. */
const REST_AIM = 5;
/** How quickly the resting cursor swings round to where the Warden walks, per second. */
const REST_AIM_EASE = 6;

/** Actions that happen once per press and wait for the next simulation step to read them. */
const ONE_SHOTS = [
  'dismiss',
  'charge',
  'interact',
  'nextKind',
  'prevKind',
  'switchWarden',
  'splitSquad',
  'emberbrew',
  'stillwater',
  'sortSquad',
  'photo',
] as const;
type OneShot = (typeof ONE_SHOTS)[number];
const KIND_ACTIONS: readonly Action[] = ['kind1', 'kind2', 'kind3', 'kind4', 'kind5'];

/** How far the right stick must lean, held on the kind wheel, to point at a slice. */
const WHEEL_LEAN = 0.5;
/** The mouse counts as leant fully this far from the screen's middle (as a share of half). */
const POINTER_LEAN = 0.3;

/**
 * The kind wheel's slice a stick points at: one slice per kind, clockwise from straight up
 * (Emberlings at the top). Null while the stick is near the centre.
 */
export function wheelSlot(x: number, z: number): number | null {
  if (Math.hypot(x, z) < WHEEL_LEAN) return null;
  // Clockwise from straight up the screen (minus z).
  const angle = (Math.atan2(x, -z) + Math.PI * 2) % (Math.PI * 2);
  const slices = SPROUT_KINDS.length;
  return Math.round(angle / ((Math.PI * 2) / slices)) % slices;
}

/** Which way a kind's slice lies from the wheel's middle, as the stick would point at it. */
export function wheelDirection(slot: number): { x: number; z: number } {
  const angle = (slot * Math.PI * 2) / SPROUT_KINDS.length;
  return { x: Math.sin(angle), z: -Math.cos(angle) };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Keys the browser must not act on while they steer the game (scrolling, focus moves). */
function shouldSwallow(code: string): boolean {
  return code !== RESERVED_KEY && !/^F\d{1,2}$/.test(code);
}

/** How long a press on the map is held, still, to drop a plan pin instead of walking (L5). */
export const MAP_HOLD_MS = 450;

/**
 * Collects keyboard, mouse, gamepad and touch state and turns it into InputState, through the
 * player's bindings (see bindings.ts).
 *
 * Touch on the play field throws at the touched point and two fingers pinch to zoom. The
 * on-screen joystick and buttons (see TouchControls) drive the public stick, whistle and aim
 * fields directly. Gamepads are read once a frame by `pollPads`.
 */
export class InputController {
  /** Pointer position in normalised device coordinates. */
  pointerX = 0;
  pointerY = 0;
  /**
   * The zoom, from close in to the whole field (see zoomLadder): play zoom, and past its end
   * the map view. Zooming out far enough is the way to the map; zooming back in leaves it.
   */
  readonly ladder: ZoomLadder = { map: false, zoom: DEFAULT_ZOOM, mapZoom: 0, push: 0 };
  /** The map's zoom when fitted to the whole field on this screen: kept up by the camera. */
  fit = DEFAULT_FIT;
  /** The play zoom: the camera's distance from the Warden. */
  get zoom(): number {
    return this.ladder.zoom;
  }
  set zoom(value: number) {
    this.ladder.zoom = value;
  }
  /** Multiplier on wheel zoom, from the player's settings. */
  zoomSpeed = 1;
  /** Virtual joystick position, each axis from -1 to 1. */
  stickX = 0;
  stickZ = 0;
  /** True while the on-screen whistle button is held. */
  whistleButton = false;
  /**
   * Cursor position relative to the captain, set while the whistle button is being dragged
   * or while a gamepad is aiming. Null means the cursor follows the pointer instead.
   */
  aimOffset: { x: number; z: number } | null = null;
  /** True while the on-screen fast-forward button is on (a tap turns it on and off). */
  fastButton = false;
  /**
   * Whether anything needs the player (see fastForward.ts), set by the game loop each frame.
   * While something does, fast-forward is off, and a latched one lets go.
   */
  get fastAllowed(): boolean {
    return this.fastOpen;
  }
  set fastAllowed(open: boolean) {
    this.fastOpen = open;
    if (!open) {
      this.fastButton = false;
      this.fastLatched = false;
    }
  }
  private fastOpen = true;
  /**
   * Where your Warden and the story's other Warden stand on screen, in normalised device
   * coordinates, kept up by the game loop (null when not shown). A touch that starts on one of
   * them is a Warden gesture, not a throw (see wardenGesture.ts).
   */
  wardenAt: { x: number; y: number } | null = null;
  otherAt: { x: number; y: number } | null = null;
  /** The clock for touch gestures, in milliseconds. Replaced in tests. */
  now: () => number = () => performance.now();
  private readonly gesture = new WardenGesture();
  private readonly kindButton = new KindSwipe();
  /**
   * The map view (the tactical view), reached by zooming out past play zoom's end: the camera
   * pulls out over the field and moves on its own. The Warden's controls rest; movement pans
   * the map, a drag pans it, a pinch or the wheel zooms it (in past its near end, back to play),
   * and a tap or click sends the Warden walking there by themself (see `walkTo`).
   */
  get tactical(): boolean {
    return this.ladder.map;
  }
  /** Where the map view looks. Set by the camera. */
  mapPan: { x: number; z: number } | null = null;
  /** How far out the map view is (0: not yet fitted to the field). Kept in range by the camera. */
  get mapZoom(): number {
    return this.ladder.mapZoom;
  }
  set mapZoom(value: number) {
    this.ladder.mapZoom = value;
  }
  /**
   * Where the Warden is walking by themself, from a tap on the map; null when they are not.
   * Any push of the movement controls outside the map takes over again.
   */
  walkTo: { x: number; z: number } | null = null;
  /** A drag on the map not yet turned into panning, in screen pixels. */
  private mapDrag = { x: 0, y: 0 };
  /** A tap on the map, waiting for the game loop to find the ground under the pointer. */
  private mapTapped = false;
  /** A press held still on the map (or a right click there): a plan pin to drop (L5). */
  private mapHeld = false;
  /** The player's bindings, from the settings. */
  bindings: Bindings = DEFAULT_BINDINGS;
  /** Press once to start whistling or fast-forwarding and again to stop, instead of holding. */
  whistleToggle = false;
  fastToggle = false;
  /** Snap a stick's aim onto the nearest job in a small cone (see aimAssist.ts). */
  aimAssist = true;
  /**
   * Whether the day is running: presses made while it is paused, briefing or over are dropped
   * and keys are left to the menus. Set by the game loop each frame.
   */
  live = false;
  private readonly keys = new Set<string>();
  /** A finger on the play field, which throws. */
  private touchDown = false;
  private readonly queued = new Set<OneShot>();
  /** A double press or a still hold on the throw: a crew sent in one go (L1). */
  private readonly crew = new CrewGesture();
  private selectQueued: SproutKind | 'any' | null = null;
  private whistleLatched = false;
  private fastLatched = false;
  private readonly pad = new PadReader();
  private padFrame: PadFrame | null = null;
  /** The kind wheel: whether it is held open, and the slice pointed at. */
  private wheelOpen = false;
  private wheelPick: number | null = null;
  /** The pad's cursor, relative to the Warden, while the pad has the aim. */
  private padAim: Vec = { x: 0, z: -REST_AIM };
  private padHasAim = false;

  /** Fast-forward: held, toggled, or the on-screen button. */
  get fast(): boolean {
    if (!this.fastAllowed) return false;
    return this.fastButton || (this.fastToggle ? this.fastLatched : this.held('fastForward'));
  }

  /** Look at idle Sproutlings while held. */
  get peek(): boolean {
    return this.held('peek');
  }

  /** Whether a gamepad stick is steering the cursor (so aim assist applies). */
  get padOwnsAim(): boolean {
    return this.padHasAim;
  }

  /** Whether an action's key, mouse button or pad button is down right now. */
  held(action: Action): boolean {
    for (const code of this.bindings.keys[action]) {
      if (code !== null && this.keys.has(code)) return true;
    }
    return this.padFrame?.held.has(action) ?? false;
  }

  /** The on-screen counterpart of the camera key. */
  queuePhoto(): void {
    this.queued.add('photo');
  }

  /** The on-screen counterpart of the interact key: knock, go down or come back up. */
  queueInteract(): void {
    this.queued.add('interact');
  }

  /** True once per press of a story action (switch Warden, split, a spray). */
  take(
    action: 'switchWarden' | 'splitSquad' | 'emberbrew' | 'stillwater' | 'sortSquad' | 'photo',
  ): boolean {
    const queued = this.queued.has(action);
    this.queued.delete(action);
    return queued;
  }

  /** True once per press of the interact key. */
  takeInteract(): boolean {
    const queued = this.queued.has('interact');
    this.queued.delete('interact');
    return queued;
  }

  /** A controller with a starting zoom that suits the screen's shape. */
  static forScreen(width: number, height: number): InputController {
    const input = new InputController();
    if (height > width) input.zoom = PORTRAIT_ZOOM;
    return input;
  }

  queueRush(): void {
    this.queued.add('charge');
  }

  /** Chooses a kind of Sproutling to throw (a HUD chip). */
  queueSelect(kind: SproutKind | 'any'): void {
    this.selectQueued = kind;
  }

  /** Switches to the next kind of Sproutling in the squad (the on-screen button). */
  queueCycle(): void {
    this.queued.add('nextKind');
  }

  /**
   * The touch Kind button (see kindSwipe.ts): a tap or a swipe up steps to the next kind, a
   * swipe down to the one before, and a hold opens the kind wheel, chosen from on lifting.
   */
  kindDown(x: number, y: number): void {
    this.kindButton.down(x, y, this.now());
  }
  kindMove(x: number, y: number): void {
    this.kindStep(this.kindButton.move(x, y));
  }
  kindUp(): void {
    this.kindStep(this.kindButton.up());
  }
  private kindStep(step: KindStep | null): void {
    if (step && this.live) this.queued.add(step === 'next' ? 'nextKind' : 'prevKind');
  }

  queueDismiss(): void {
    this.queued.add('dismiss');
  }

  /** Lets go of every on-screen control, for when they disappear mid-press. */
  releaseTouchControls(): void {
    this.stickX = 0;
    this.stickZ = 0;
    this.whistleButton = false;
    this.fastButton = false;
    this.kindButton.cancel();
    if (!this.padHasAim) this.aimOffset = null;
  }

  /** Drops every press waiting for a step and every latched toggle: the day stopped. */
  clearPresses(): void {
    this.queued.clear();
    this.selectQueued = null;
    this.whistleLatched = false;
    this.fastLatched = false;
  }

  /** Lets go of everything held, as when the window loses focus. */
  releaseAll(): void {
    this.keys.clear();
    this.touchDown = false;
    this.gesture.cancel();
    this.crew.cancel();
    this.clearPresses();
  }

  /** What the throw press asked of a crew this frame (L1), if anything. Read once a frame. */
  takeCrew(): CrewAsk | null {
    if (!this.live || this.tactical) {
      this.crew.cancel();
      return null;
    }
    const held = this.held('throw') || this.touchDown;
    return this.crew.update(held, this.pointerX, this.pointerY, this.now());
  }

  /** What a press of an action does at once: queue it for the next step, or flip a toggle. */
  press(action: Action): void {
    if (!this.live) return;
    if ((ONE_SHOTS as readonly Action[]).includes(action)) this.queued.add(action as OneShot);
    const kind = KIND_ACTIONS.indexOf(action);
    if (kind >= 0) this.selectQueued = SPROUT_KINDS[kind];
    if (action === 'kindAny') this.selectQueued = 'any';
    if (action === 'tactical') this.toggleMap();
    if (action === 'whistle' && this.whistleToggle) this.whistleLatched = !this.whistleLatched;
    if (action === 'fastForward' && this.fastToggle) this.fastLatched = !this.fastLatched;
  }

  /**
   * Opens or closes the map view at once (the pad's shortcut); it opens fitted to the whole
   * field, round the Warden, and closes to play zoom's furthest.
   */
  toggleMap(): void {
    this.jumped(toggle(this.ladder, this.fit));
  }

  /** After a jump to the map or back: the map starts afresh, and nothing carries across. */
  private jumped(jump: ZoomJump): void {
    if (jump === null) return;
    this.mapPan = null;
    this.mapDrag = { x: 0, y: 0 };
    this.mapTapped = false;
    this.mapHeld = false;
    this.touchDown = false;
    this.gesture.cancel();
  }

  /** Zooms by a factor (above 1 is out), from the wheel, keys or pad, jumping at the ends. */
  private zoomBy(factor: number): void {
    this.jumped(nudge(this.ladder, this.fit, factor));
  }

  /** The movement controls as they are held now, each axis from -1 to 1: they pan the map. */
  panAxis(): { x: number; z: number } {
    const stick = Math.hypot(this.stickX, this.stickZ) > STICK_DEADZONE ? 1 : 0;
    const pad = this.padFrame?.move ?? { x: 0, z: 0 };
    const x = (this.held('moveRight') ? 1 : 0) - (this.held('moveLeft') ? 1 : 0);
    const z = (this.held('moveDown') ? 1 : 0) - (this.held('moveUp') ? 1 : 0);
    return {
      x: clamp(x + this.stickX * stick + pad.x, -1, 1),
      z: clamp(z + this.stickZ * stick + pad.z, -1, 1),
    };
  }

  /** The drag on the map since last asked, in screen pixels. */
  takeDrag(): { x: number; y: number } {
    const drag = this.mapDrag;
    this.mapDrag = { x: 0, y: 0 };
    return drag;
  }

  /** True once per tap or click on the map. */
  takeTap(): boolean {
    const tapped = this.mapTapped;
    this.mapTapped = false;
    return tapped;
  }

  /** True once per press held on the map, or right click there: a plan pin (L5). */
  takeHold(): boolean {
    const held = this.mapHeld;
    this.mapHeld = false;
    return held;
  }

  private pressCode(code: string): void {
    for (const action of actionsForKey(this.bindings, code)) this.press(action);
  }

  /**
   * Reads the gamepads for this frame: their presses, the left stick's movement and the right
   * stick's aim. With the right stick at rest the cursor swings ahead of the walking Warden.
   */
  pollPads(pads: readonly PadSnapshot[], dt: number): void {
    const frame = this.pad.read(pads, this.bindings);
    this.padFrame = frame;
    // Letting go of the wheel chooses whatever it points at. (The keyboard's wheel, if held,
    // is looked after in `update`.)
    const wheel = frame.held.has('kindWheel');
    const keyWheel = this.keyWheelHeld() || this.kindButton.lean !== null;
    if (!keyWheel) {
      if (!wheel && this.wheelOpen && this.wheelPick !== null) {
        this.selectQueued = SPROUT_KINDS[this.wheelPick];
      }
      if (wheel && !this.wheelOpen) this.wheelPick = null;
      this.wheelOpen = wheel;
    }
    if (!frame.active) return;
    noteDevice('pad');
    for (const action of frame.pressed) this.press(action);
    if (wheel) {
      // While the wheel is open the right stick points at a kind instead of aiming.
      const slot = wheelSlot(frame.aim.x, frame.aim.z);
      if (slot !== null) this.wheelPick = slot;
      return;
    }
    const reach = CAPTAIN.cursorRange;
    const aiming = frame.aim.x !== 0 || frame.aim.z !== 0;
    const walking = frame.move.x !== 0 || frame.move.z !== 0;
    if (aiming) {
      this.padAim = { x: frame.aim.x * reach, z: frame.aim.z * reach };
      this.padHasAim = true;
    } else if (walking) {
      const length = Math.hypot(frame.move.x, frame.move.z);
      const ease = Math.min(1, dt * REST_AIM_EASE);
      const tx = (frame.move.x / length) * REST_AIM;
      const tz = (frame.move.z / length) * REST_AIM;
      if (!this.padHasAim) this.padAim = { x: tx, z: tz };
      this.padAim = {
        x: this.padAim.x + (tx - this.padAim.x) * ease,
        z: this.padAim.z + (tz - this.padAim.z) * ease,
      };
      this.padHasAim = true;
    }
    if (this.padHasAim) this.aimOffset = { ...this.padAim };
  }

  private keyWheelHeld(): boolean {
    return this.bindings.keys.kindWheel.some((code) => code !== null && this.keys.has(code));
  }

  /** The kind wheel as it stands: open or not, and the slice pointed at. */
  wheel(): { open: boolean; pick: number | null } {
    return { open: this.wheelOpen, pick: this.wheelPick };
  }

  /** Per-frame upkeep that is not tied to simulation steps: zooming with held keys or buttons. */
  update(dt: number): void {
    this.gesture.tick(this.now());
    this.kindButton.tick(this.now());
    // The kind wheel on the keyboard: the mouse's lean from the screen's middle points. Held
    // open from the touch Kind button, the finger's lean from where it pressed.
    const touchLean = this.kindButton.lean;
    if (this.keyWheelHeld() || touchLean) {
      if (!this.wheelOpen) this.wheelPick = null;
      this.wheelOpen = true;
      const slot = touchLean
        ? wheelSlot(touchLean.x, touchLean.y)
        : wheelSlot(this.pointerX / POINTER_LEAN, -this.pointerY / POINTER_LEAN);
      if (slot !== null) this.wheelPick = slot;
    } else if (this.wheelOpen && !(this.padFrame?.held.has('kindWheel') ?? false)) {
      if (this.wheelPick !== null) this.selectQueued = SPROUT_KINDS[this.wheelPick];
      this.wheelOpen = false;
      this.wheelPick = null;
    }
    settle(this.ladder, dt);
    const zoom = (this.held('zoomOut') ? 1 : 0) - (this.held('zoomIn') ? 1 : 0);
    if (zoom !== 0 && this.live) this.zoomBy(Math.exp(zoom * ZOOM_KEY_RATE * dt * this.zoomSpeed));
  }

  /** Starts listening. Returns a function that removes every listener. */
  attach(element: HTMLElement): () => void {
    const touches = new Map<number, { x: number; y: number }>();
    let pinching = false;
    let pinchDistance = 1;
    let pinchZoom = this.zoom;
    /** On the map: where the press began and whether it has moved far enough to be a drag. */
    const press = { x: 0, y: 0, lastX: 0, lastY: 0, down: false, dragged: false, at: 0 };
    const DRAG_START = 12;
    const mapPress = (event: PointerEvent): void => {
      press.x = press.lastX = event.clientX;
      press.y = press.lastY = event.clientY;
      press.down = true;
      press.dragged = false;
      press.at = this.now();
    };
    const mapMove = (event: PointerEvent): void => {
      if (!press.down) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_START)
        press.dragged = true;
      if (press.dragged) {
        this.mapDrag.x += event.clientX - press.lastX;
        this.mapDrag.y += event.clientY - press.lastY;
      }
      press.lastX = event.clientX;
      press.lastY = event.clientY;
    };
    const mapRelease = (): void => {
      if (press.down && !press.dragged && this.tactical && this.live) {
        // Held still a moment: a pin for the day's plan (L5) rather than a walk.
        if (this.now() - press.at >= MAP_HOLD_MS) this.mapHeld = true;
        else this.mapTapped = true;
      }
      press.down = false;
    };
    /** Which Warden, if either, is under a touch (on screen, in pixels). */
    const wardenUnder = (event: PointerEvent): WardenHit => {
      const rect = element.getBoundingClientRect();
      const px = (at: { x: number; y: number } | null) =>
        at && { x: ((at.x + 1) / 2) * rect.width, y: ((1 - at.y) / 2) * rect.height };
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      return hitWarden(point, px(this.wardenAt), px(this.otherAt));
    };
    const gestured = (action: WardenAction | null): void => {
      if (action && this.live) this.queued.add(action);
    };
    const touchSpread = (): number => {
      const [a, b] = [...touches.values()];
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      noteDevice('keyboard');
      this.keys.add(event.code);
      // Paused, briefing or over: the keys belong to the menus.
      if (!this.live) return;
      const bound = actionsForKey(this.bindings, event.code).length > 0;
      if (bound && shouldSwallow(event.code)) event.preventDefault();
      if (!event.repeat) this.pressCode(event.code);
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      this.keys.delete(event.code);
    };
    const aimAt = (event: PointerEvent): void => {
      const rect = element.getBoundingClientRect();
      this.pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };
    /** The mouse takes the aim back from a gamepad once it actually moves. */
    const mouseAims = (): void => {
      noteDevice('keyboard');
      if (this.padHasAim) {
        this.padHasAim = false;
        this.aimOffset = null;
      }
    };
    const onPointerMove = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch') {
        if (event.movementX !== 0 || event.movementY !== 0) mouseAims();
        aimAt(event);
        if (this.tactical) mapMove(event);
        return;
      }
      const touch = touches.get(event.pointerId);
      if (!touch) return;
      touch.x = event.clientX;
      touch.y = event.clientY;
      if (touches.size === 1) this.gesture.move(event.clientX, event.clientY);
      if (touches.size >= 2) {
        // Pinching out past play zoom's end jumps to the map; in past the map's, back to play.
        // After a jump the pinch carries on from the new view, so it never flicks straight back.
        const jump = pinchTo(this.ladder, this.fit, (pinchZoom * pinchDistance) / touchSpread());
        if (jump !== null) {
          this.jumped(jump);
          pinchDistance = touchSpread();
          pinchZoom = this.tactical ? this.mapZoom : this.zoom;
        }
      } else if (!pinching) {
        aimAt(event);
        if (this.tactical) mapMove(event);
      }
    };
    const onPointerDown = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') {
        noteDevice('touch');
        element.setPointerCapture(event.pointerId);
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 1) {
          aimAt(event);
          // On the map a finger drags the view or taps a place to walk to; it never throws.
          if (this.tactical) mapPress(event);
          else {
            // On a Warden it is a Warden gesture (whistle, dismiss, switch, split); else a throw.
            const hit = this.live ? wardenUnder(event) : null;
            gestured(this.gesture.down(hit, event.clientX, event.clientY, this.now()));
            this.touchDown = !this.gesture.active;
          }
        } else if (touches.size === 2) {
          // A second finger turns the gesture into a pinch and stops the throwing.
          this.touchDown = false;
          this.gesture.cancel();
          pinching = true;
          press.down = false;
          pinchDistance = touchSpread();
          pinchZoom = this.tactical ? this.mapZoom || this.fit : this.zoom;
        }
        return;
      }
      mouseAims();
      aimAt(event);
      if (this.tactical && event.button === 0) mapPress(event);
      // A right click on the map drops a plan pin (L5); it does not whistle there.
      if (this.tactical && event.button === 2) {
        if (this.live) this.mapHeld = true;
        return;
      }
      const code = `Mouse${event.button}`;
      // The middle button would otherwise start the browser's autoscroll.
      if (event.button === 1) event.preventDefault();
      this.pressCode(code);
      this.keys.add(code);
    };
    const onPointerUp = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') {
        if (!touches.delete(event.pointerId)) return;
        this.touchDown = false;
        if (this.gesture.active) {
          const lifted = event.type === 'pointercancel' ? null : wardenUnder(event);
          gestured(this.gesture.up(lifted, this.now()));
        }
        if (touches.size === 0 && !pinching) mapRelease();
        if (touches.size === 0) pinching = false;
        return;
      }
      if (event.button === 0) mapRelease();
      this.keys.delete(`Mouse${event.button}`);
    };
    const onWheel = (event: WheelEvent): void => {
      this.zoomBy(Math.exp(event.deltaY * ZOOM_WHEEL_RATE * this.zoomSpeed));
    };
    const onContextMenu = (event: Event): void => event.preventDefault();
    const onBlur = (): void => {
      this.releaseAll();
      touches.clear();
      pinching = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onBlur);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('wheel', onWheel, { passive: true });
    element.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('contextmenu', onContextMenu);
      this.releaseAll();
    };
  }

  /** Builds the commands for one step. One-shot presses are consumed by the first step that reads them. */
  sample(cursorX: number, cursorZ: number): InputState {
    const right = this.held('moveRight') ? 1 : 0;
    const left = this.held('moveLeft') ? 1 : 0;
    const down = this.held('moveDown') ? 1 : 0;
    const up = this.held('moveUp') ? 1 : 0;
    const stick = Math.hypot(this.stickX, this.stickZ) > STICK_DEADZONE ? 1 : 0;
    // Pad buttons bound to movement are counted in `held`; the pad's stick adds here.
    const padMove = this.padFrame?.move ?? { x: 0, z: 0 };
    const take = (action: OneShot): boolean => {
      const queued = this.queued.has(action);
      this.queued.delete(action);
      return queued;
    };
    const selectKind = this.selectQueued;
    this.selectQueued = null;
    // On the map the Warden's own controls rest: movement pans the view instead, and they
    // walk only where a tap sent them (the game loop steers them there).
    if (this.tactical) {
      take('dismiss');
      take('charge');
      return {
        ...NO_INPUT,
        cursorX,
        cursorZ,
        cycleKind: take('nextKind'),
        cycleBack: take('prevKind'),
        selectKind,
      };
    }
    const moveX = clamp(right - left + this.stickX * stick + padMove.x, -1, 1);
    const moveZ = clamp(down - up + this.stickZ * stick + padMove.z, -1, 1);
    // Taking the controls back stops a walk sent from the map.
    if (moveX !== 0 || moveZ !== 0) this.walkTo = null;
    return {
      moveX,
      moveZ,
      cursorX,
      cursorZ,
      throwHeld: this.held('throw') || this.touchDown,
      whistleHeld:
        (this.whistleToggle ? this.whistleLatched : this.held('whistle')) ||
        this.whistleButton ||
        this.gesture.whistling,
      dismiss: take('dismiss'),
      rush: take('charge'),
      cycleKind: take('nextKind'),
      cycleBack: take('prevKind'),
      selectKind,
    };
  }
}
