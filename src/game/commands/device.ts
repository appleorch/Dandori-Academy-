import { create } from 'zustand';

/** What the player last touched: the HUD and the controls list show prompts for it. */
export type InputDevice = 'keyboard' | 'pad' | 'touch';

interface DeviceStore {
  device: InputDevice;
  /** Whether a gamepad is plugged in at all. */
  padConnected: boolean;
  /** The browser index of the pad last pressed, so the Players screen knows player 1's pad. */
  lastPad: number | null;
  setLastPad: (index: number) => void;
  setDevice: (device: InputDevice) => void;
  setPadConnected: (connected: boolean) => void;
}

/** Touch screens start on touch prompts (none), everything else on the keyboard's. */
function firstDevice(): InputDevice {
  try {
    return window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  } catch {
    return 'keyboard';
  }
}

export const useInputDevice = create<DeviceStore>((set, get) => ({
  device: firstDevice(),
  padConnected: false,
  lastPad: null,
  setLastPad: (lastPad) => {
    if (get().lastPad !== lastPad) set({ lastPad });
  },
  setDevice: (device) => {
    if (get().device !== device) set({ device });
  },
  setPadConnected: (padConnected) => {
    if (get().padConnected !== padConnected) set({ padConnected });
  },
}));

/** Notes the device without subscribing; cheap enough to call on every input event. */
export function noteDevice(device: InputDevice): void {
  useInputDevice.getState().setDevice(device);
}
