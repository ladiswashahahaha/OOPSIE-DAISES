// The menu's tabs and the list of controls in Options.
import { ACTIONS, SLOTS, defaultBinds, readBinds, assign, refusal, keyName } from './keybinds.js';

const SAVE = 'oopsie-binds';

/** Tabs that work with the mouse, and with the arrow keys once one has focus. */
export function makeTabs(onOpen) {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const open = (id) => {
    for (const t of tabs) {
      const on = t.dataset.tab === id;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(`tab-${t.dataset.tab}`).hidden = !on;
    }
    onOpen(id);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => open(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      e.preventDefault(); open(next.dataset.tab); next.focus();
    });
  });
  return { open, get current() { return tabs.find((t) => t.getAttribute('aria-selected') === 'true').dataset.tab; } };
}

/** The editable controls. onChange runs whenever a key or its name changes. */
export class Controls {
  constructor(list, note, reset, onChange) {
    Object.assign(this, { list, note, onChange });
    this.letters = {}; this.waiting = null;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch { /* storage may be blocked */ }
    this.binds = readBinds(saved?.binds);
    if (saved?.letters && typeof saved.letters === 'object') Object.assign(this.letters, saved.letters);
    // What is printed on the keys depends on the keyboard; Chrome and Edge can tell us.
    navigator.keyboard?.getLayoutMap?.().then((map) => { for (const [code, letter] of map) this.letters[code] = letter; this.show(); }).catch(() => {});

    this.slots = {};
    for (const a of ACTIONS) {
      const row = document.createElement('div'), name = document.createElement('span');
      row.className = 'bind';
      name.append(a.name);
      if (a.hint) name.append(Object.assign(document.createElement('small'), { textContent: a.hint }));
      row.append(name);
      this.slots[a.id] = Array.from({ length: SLOTS }, (_, slot) => {
        const b = document.createElement('button');
        b.addEventListener('click', () => this.listen(a.id, slot));
        row.append(b);
        return b;
      });
      list.append(row);
    }
    reset.addEventListener('click', () => { this.binds = defaultBinds(); this.done('Controls are back to normal.'); });
    this.catchInput();
    this.show();
  }
  name(code) { return keyName(code, this.letters); }
  /** The first key of an action, for showing on screen. */
  keyFor(id) { return this.name(this.binds[id].find(Boolean)); }

  show() {
    for (const a of ACTIONS) {
      const none = !this.binds[a.id].some(Boolean);
      this.slots[a.id].forEach((b, slot) => {
        const code = this.binds[a.id][slot], waiting = this.waiting?.id === a.id && this.waiting.slot === slot;
        b.textContent = waiting ? 'Press a key' : code ? this.name(code) : none && !slot ? 'Not set' : '+';
        b.className = waiting ? 'waiting' : code ? '' : none && !slot ? 'missing' : 'empty';
        b.setAttribute('aria-label', `${a.name}, ${slot ? 'second' : 'first'} key: ${waiting ? 'press a key' : code ? this.name(code) : 'not set'}`);
      });
    }
    this.onChange();
  }
  listen(id, slot) {
    this.waiting = { id, slot };
    this.note.textContent = 'Press a key or mouse button, or scroll. Esc cancels, Backspace empties it.';
    this.show();
  }
  cancel(text = '') {
    if (!this.waiting) return;
    this.waiting = null;
    this.note.textContent = text;
    this.show();
  }
  done(text) {
    this.waiting = null;
    this.note.textContent = text;
    try { localStorage.setItem(SAVE, JSON.stringify({ binds: this.binds, letters: this.letters })); } catch { /* fine */ }
    this.show();
  }
  take(code) {
    const { id, slot } = this.waiting, no = refusal(code);
    if (no) { this.note.textContent = no; return; }
    const action = (which) => ACTIONS.find((a) => a.id === which).name;
    const lost = assign(this.binds, id, slot, code);
    this.done(lost ? `${this.name(code)} is now ${action(id)}. ${action(lost)} no longer uses it.` : `${this.name(code)} is now ${action(id)}.`);
  }
  /** While waiting for a key, nothing else on the page may react to it. */
  catchInput() {
    let swallow = null; // the end of the press we just used: its keyup, or its click
    const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const on = (type, run) => addEventListener(type, run, { capture: true, passive: false });
    on('keydown', (e) => {
      swallow = null;
      if (!this.waiting) return;
      eat(e);
      if (e.repeat) return;
      swallow = 'key';
      if (e.code === 'Escape') this.cancel();
      else if (e.code === 'Backspace') { assign(this.binds, this.waiting.id, this.waiting.slot, null); this.done(''); }
      else {
        if (e.key.length === 1 && e.key.trim() && !e.altKey) this.letters[e.code] ??= e.key;
        this.take(e.code);
      }
    });
    on('keyup', (e) => { if (swallow === 'key') { eat(e); swallow = null; } });
    on('mousedown', (e) => {
      swallow = null;
      if (!this.waiting) return;
      eat(e);
      swallow = 'mouse';
      this.take(`Mouse${e.button}`);
    });
    for (const type of ['mouseup', 'click', 'auxclick', 'contextmenu']) on(type, (e) => { if (swallow === 'mouse' && (type === 'mouseup' || e.detail || type === 'contextmenu')) eat(e); });
    on('wheel', (e) => { if (this.waiting && e.deltaY) { eat(e); this.take(e.deltaY > 0 ? 'WheelDown' : 'WheelUp'); } });
    addEventListener('blur', () => this.cancel());
  }
}
