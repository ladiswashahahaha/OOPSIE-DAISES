// Which key does what, and changing it. No page elements in here; menu.js draws the list.
// A key is a KeyboardEvent.code ("KeyW"), a mouse button ("Mouse0") or the wheel ("WheelUp").
export const ACTIONS = [
  { id: 'forward', name: 'Run forward', keys: ['KeyW', 'ArrowUp'] },
  { id: 'back', name: 'Run back', keys: ['KeyS', 'ArrowDown'] },
  { id: 'left', name: 'Run left', keys: ['KeyA', 'ArrowLeft'] },
  { id: 'right', name: 'Run right', keys: ['KeyD', 'ArrowRight'] },
  { id: 'jump', name: 'Jump', hint: 'Hold it to gain speed', keys: ['Space', null] },
  { id: 'slide', name: 'Slide', hint: 'A burst of speed', keys: ['ShiftLeft', 'KeyC'] },
  { id: 'fire', name: 'Fire', keys: ['Mouse0', null] },
  { id: 'aim', name: 'Aim', hint: 'Hold to zoom in', keys: ['Mouse2', null] },
  { id: 'punch', name: 'Punch / parry', hint: 'Sends shots back', keys: ['KeyF', null] },
  { id: 'reload', name: 'Reload', keys: ['KeyR', null] },
  { id: 'gun1', name: 'Primary weapon', keys: ['Digit1', null] },
  { id: 'gun2', name: 'Secondary weapon', keys: ['Digit2', null] },
  { id: 'gun3', name: 'Gadget', keys: ['Digit3', null] },
  { id: 'nextgun', name: 'Next gun', keys: ['WheelDown', null] },
  { id: 'lastgun', name: 'Previous gun', keys: ['WheelUp', null] },
  { id: 'newmap', name: 'New map', hint: 'Practice only', keys: ['KeyN', null] },
];
export const SLOTS = 2; // keys per action

export const defaultBinds = () => Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.keys]]));

/** Why a key can't be used, or null if it can. */
export function refusal(code) {
  if (!code) return "The browser didn't say which key that was. Try another one.";
  if (/^(Control|Meta|OS)/.test(code)) return 'Ctrl and Cmd are shortcuts in the browser: Ctrl with W would close the game. Pick another key.';
  if (/^F\d+$/.test(code)) return 'The browser keeps the F keys for itself. Pick another key.';
  if (code === 'Escape') return 'Esc always opens the menu. Pick another key.';
  return null;
}

/** Saved binds, with anything missing or broken put back to normal. */
export function readBinds(saved) {
  const binds = defaultBinds(), used = new Set(), missing = [];
  for (const { id } of ACTIONS) {
    if (!Array.isArray(saved?.[id])) { missing.push(id); continue; }
    binds[id] = Array.from({ length: SLOTS }, (_, i) => {
      const code = saved[id][i];
      if (typeof code !== 'string' || refusal(code) || used.has(code)) return null;
      used.add(code);
      return code;
    });
  }
  // An action added in a later version must not take a key the player already uses.
  for (const id of missing) binds[id] = binds[id].map((code) => (used.has(code) ? null : code));
  return binds;
}

/** Puts a key (or null, to empty it) in a slot. Returns the action that lost the key, if any. */
export function assign(binds, id, slot, code) {
  let lost = null;
  if (code) for (const other of Object.keys(binds)) {
    const at = binds[other].indexOf(code);
    if (at < 0) continue;
    binds[other][at] = other === id ? binds[id][slot] : null; // within one action, the two trade places
    if (other !== id) lost = other;
  }
  binds[id][slot] = code;
  return lost;
}

export const actionFor = (binds, code) => Object.keys(binds).find((id) => binds[id].includes(code)) ?? null;

const NAMES = {
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', WheelUp: 'Wheel up', WheelDown: 'Wheel down',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', AltLeft: 'Alt', AltRight: 'Right Alt',
  CapsLock: 'Caps Lock', Space: 'Space', NumpadEnter: 'Num Enter',
};
/** letters: what is printed on the keys of this keyboard, by code, where that is known. */
export function keyName(code, letters = {}) {
  if (!code) return 'None';
  if (NAMES[code]) return NAMES[code];
  if (letters[code]) return letters[code].toUpperCase();
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/^Mouse(\d+)$/, (_, n) => `Mouse ${Number(n) + 1}`);
}
