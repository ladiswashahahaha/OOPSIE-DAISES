// Playing on a phone or tablet. The left thumb walks: a stick appears wherever it lands. The right thumb looks around by
// dragging anywhere, also on the buttons, so you can hold fire and keep aiming. main.js decides what a button does.
import { drawGun } from './display.js';
import { thumb } from './pad.js';

const BUTTONS = [ // id: what it does, as in keybinds.js. The places are in style.css.
  { id: 'fire', name: 'Fire' }, { id: 'jump', name: 'Jump' }, { id: 'slide', name: 'Slide' }, { id: 'aim', name: 'Aim', toggle: true }, { id: 'punch', name: 'Punch' }, { id: 'reload', name: 'Reload' },
  { id: 'gun1', name: 'Primary weapon' }, { id: 'gun2', name: 'Secondary weapon' }, { id: 'gun3', name: 'Gadget' },
];
const LEFT = 0.42; // this much of the screen belongs to the left thumb
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

export class Touch {
  /** press(id), release(id): a button. look(dx, dy): a drag, in pixels. pause(): the button in the corner. tap(x, y): a finger beside the buttons; returns whether that was for something else. sheet: the picture with all the guns. */
  constructor(box, { press, release, look, pause, sheet, tap }) {
    Object.assign(this, { box, press, release, look, sheet, tap });
    this.stick = { x: 0, y: 0 }; this.thumbs = new Map(); this.shown = {}; this.toggled = new Set();
    this.ring = el('div'); this.ring.id = 'thumbstick'; this.ring.append(el('i'));
    this.buttons = Object.fromEntries(BUTTONS.map((b) => { const e = el('button', '', /^gun/.test(b.id) ? '' : b.name); e.dataset.do = b.id; e.type = 'button'; e.tabIndex = -1; e.setAttribute('aria-label', b.name); return [b.id, e]; }));
    const stop = el('button', '', 'II'); stop.dataset.do = 'pause'; stop.type = 'button'; stop.tabIndex = -1; stop.setAttribute('aria-label', 'Pause');
    this.skip = el('button', '', 'Skip'); this.skip.dataset.do = 'jump'; this.skip.id = 'touchskip'; this.skip.type = 'button'; this.skip.tabIndex = -1;
    box.append(this.ring, ...Object.values(this.buttons), stop, this.skip);
    box.addEventListener('touchstart', (e) => { if (e.target !== stop) e.preventDefault(); }, { passive: false }); // no zooming, no going back a page
    stop.addEventListener('click', pause); // once the finger is gone, or the same tap would land on the menu
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    box.addEventListener('pointerdown', (e) => {
      const id = e.target.dataset?.do;
      if (id === 'pause') return;
      e.preventDefault();
      if (!id && this.tap?.(e.clientX, e.clientY)) return;
      try { box.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ }
      const t = { id, x: e.clientX, y: e.clientY };
      if (!id && e.clientX < innerWidth * LEFT && ![...this.thumbs.values()].some((o) => o.walks)) { Object.assign(t, { walks: true, ox: t.x, oy: t.y }); this.showStick(t); }
      this.thumbs.set(e.pointerId, t);
      if (!id) return;
      const toggle = id === 'aim';
      if (toggle && this.toggled.has(id)) { this.toggled.delete(id); this.release(id); } else { if (toggle) this.toggled.add(id); this.press(id); }
      e.target.classList.toggle('held', !toggle || this.toggled.has(id));
    });
    box.addEventListener('pointermove', (e) => {
      const t = this.thumbs.get(e.pointerId);
      if (!t) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y;
      t.x = e.clientX; t.y = e.clientY;
      if (!t.walks) { this.look(dx, dy); return; }
      this.stick = thumb(t.x - t.ox, t.y - t.oy, this.reach);
      const far = Math.hypot(t.x - t.ox, t.y - t.oy), k = far > this.reach * 1.35 ? 1 - (this.reach * 1.35) / far : 0; // the stick comes along, so turning back is always quick
      t.ox += (t.x - t.ox) * k; t.oy += (t.y - t.oy) * k;
      this.showStick(t);
    });
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, (e) => this.lift(e.pointerId));
  }
  get reach() { return Math.max(36, Math.min(64, innerHeight * 0.13)); }
  lift(pointer) {
    const t = this.thumbs.get(pointer);
    if (!t) return;
    this.thumbs.delete(pointer);
    if (t.walks) { this.stick = { x: 0, y: 0 }; this.showStick(null); }
    if (t.id && t.id !== 'aim' && ![...this.thumbs.values()].some((o) => o.id === t.id)) { this.release(t.id); this.buttons[t.id].classList.remove('held'); }
  }
  showStick(t) {
    const { ring, stick, reach } = this;
    ring.classList.toggle('on', !!t);
    ring.style.translate = t ? `${t.ox}px ${t.oy}px` : ''; ring.firstElementChild.style.translate = `${stick.x * reach}px ${stick.y * reach}px`;
  }
  /** Lets go of everything, for when the game stops for a moment. */
  drop() {
    for (const id of [...this.thumbs.keys()]) this.lift(id);
    this.toggled.clear(); for (const b of Object.values(this.buttons)) b.classList.remove('held');
  }
  show(id, value, apply) { if (this.shown[id] !== value) { this.shown[id] = value; apply(value); } }
  /** guns: what you carry. gun: which one is in your hands. use: what the punch button does right now, if not punching. scene, skip: a scene plays, and you can skip it. idle: there is nothing you can do. */
  update({ guns, gun, own, use, scene, skip, riding }) {
    guns.forEach((g, i) => { const b = this.buttons[`gun${i + 1}`]; this.show(b.dataset.do, `${g.id} ${g.row}`, () => { const c = el('canvas'); drawGun(this.sheet, g.row ?? i, c, 0, g.tint); b.replaceChildren(c); }); });
    this.show('own', own?.join() ?? '', () => { for (const i of [0, 1]) this.buttons[`gun${i + 1}`].hidden = !!own && !own[i]; }); // the campaign starts with nothing
    this.show('gun', gun, () => guns.forEach((_, i) => this.buttons[`gun${i + 1}`].classList.toggle('on', i === gun)));
    this.show('use', use || 'Punch', (v) => { this.buttons.punch.textContent = v; this.buttons.punch.classList.toggle('use', !!use); });
    this.show('riding', !!riding, (v) => { this.buttons.slide.textContent = v ? 'Trick' : 'Slide'; });
    this.show('scene', !!scene, (v) => { this.box.classList.toggle('scene', v); if (v) this.drop(); });
    this.show('skip', !!skip, (v) => { this.skip.hidden = !v; });
  }
}
