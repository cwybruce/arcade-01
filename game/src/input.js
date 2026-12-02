// Keyboard + mouse input. The drone answers in the same frame: holding a key or
// moving the mouse steers it, Space / click confirms, P pauses, M mutes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D']);
const CONFIRM_KEYS = new Set([' ', 'Enter']);
const PAUSE_KEYS = new Set(['p', 'P', 'Escape']);
const MUTE_KEYS = new Set(['m', 'M']);

/**
 * Tracks what the player is doing. `direction()` is -1, 0 or 1 from the keys, or a
 * smooth steer toward the mouse target when the mouse moved most recently.
 * `takeActions()` returns the queued one-shot actions and clears them.
 */
export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  /** The x the mouse last pointed at, in logical field coordinates; null until moved. */
  let mouseTargetX = null;
  /** Which steered most recently: 'keys' or 'mouse'. */
  let lastSteer = 'keys';

  function toFieldX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * 1280;
  }

  function onKeyDown(event) {
    if (LEFT_KEYS.has(event.key) || RIGHT_KEYS.has(event.key)) {
      lastSteer = 'keys';
      mouseTargetX = null;
    }
    if (CONFIRM_KEYS.has(event.key)) actions |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(event.key)) actions |= ACTION_PAUSE;
    if (MUTE_KEYS.has(event.key)) actions |= ACTION_MUTE;
    held.add(event.key);
    if (LEFT_KEYS.has(event.key) || RIGHT_KEYS.has(event.key) || event.key === ' ') {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.key);
  }

  function onPointerMove(event) {
    mouseTargetX = toFieldX(event.clientX);
    lastSteer = 'mouse';
  }

  function onPointerDown(event) {
    mouseTargetX = toFieldX(event.clientX);
    lastSteer = 'mouse';
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** -1 left, 0 still, 1 right; mouse steering returns a signed fraction. */
    direction(droneCentreX) {
      if (lastSteer === 'mouse' && mouseTargetX !== null) {
        const delta = mouseTargetX - droneCentreX;
        if (Math.abs(delta) < 4) return 0;
        return Math.max(-1, Math.min(1, delta / 60));
      }
      let direction = 0;
      for (const key of held) {
        if (LEFT_KEYS.has(key)) direction -= 1;
        if (RIGHT_KEYS.has(key)) direction += 1;
      }
      return Math.max(-1, Math.min(1, direction));
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
