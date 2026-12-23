// Choosing your weapons before Practice or a boss fight from the Index: one for each slot, fists included.
// This is the page in the menu. What you can choose, and what you chose, is in picks.js.
import { SLOTS, weapon } from './guns.js';
import { drawGun } from './display.js';

const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

export class Armoury {
  /** sheet: the picture with all the guns. closed: called when the player goes back. */
  constructor(picks, { sheet, play, closed, $ }) {
    Object.assign(this, { picks, sheet, play, closed, $, plan: null });
    this.racks = SLOTS.map((name, slot) => {
      const plate = el('section', 'plate'), rack = { slot, tiles: el('div', 'tiles'), name: el('b'), text: el('p') };
      rack.tiles.setAttribute('role', 'group'); rack.tiles.setAttribute('aria-label', name);
      plate.append(el('h2', '', name), rack.tiles, rack.name, rack.text);
      return Object.assign(rack, { plate });
    });
    $('armsracks').replaceChildren(...this.racks.map((r) => r.plate));
    $('armsback').addEventListener('click', () => this.back());
    $('armsusual').addEventListener('click', () => { picks.usual(); this.changed(); });
    $('armsany').addEventListener('click', () => { picks.surprise(); this.changed(); });
    $('armsgo').addEventListener('click', () => this.plan?.start());
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open) this.back(); });
  }
  get open() { return !!this.plan; }
  /** plan: { title, boss: is it a fight, go: text on the button, start(), note } */
  show(plan) {
    const { $ } = this;
    this.plan = plan;
    $('armstitle').textContent = plan.title; $('armoury').dataset.kind = plan.boss ? 'boss' : 'practice';
    $('armoury').hidden = false; $('menu').classList.add('arming');
    this.fill(); this.note(plan.go, plan.note);
    $('armsgo').focus({ preventScroll: true, focusVisible: false });
  }
  /** What the button says, and the line next to it. */
  note(go, text = '') { this.$('armsgo').textContent = go; this.$('armsnote').textContent = text; }
  close() {
    if (!this.plan) return;
    this.plan = null; this.$('armoury').hidden = true; this.$('menu').classList.remove('arming');
  }
  back() { this.close(); this.closed(); }
  changed() { this.play('page'); this.fill(); }
  fill() {
    for (const rack of this.racks) {
      const list = this.picks.options(rack.slot), key = list.map((w) => w.id).join();
      if (rack.key !== key) {
        rack.key = key;
        rack.tiles.replaceChildren(...list.map((w) => {
          const b = el('button'), canvas = el('canvas');
          drawGun(this.sheet, w.row, canvas, 0, w.tint);
          b.append(canvas); b.dataset.id = w.id; b.setAttribute('aria-label', w.name);
          b.addEventListener('click', () => { this.picks.choose(w.id); this.changed(); });
          for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => this.tell(rack, w));
          for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => this.tell(rack));
          return b;
        }));
      }
      for (const b of rack.tiles.children) b.setAttribute('aria-pressed', b.dataset.id === this.picks.loadout[rack.slot]);
      this.tell(rack);
    }
  }
  /** Under the pictures: the one you point at, or else the one you have. */
  tell(rack, w = weapon[this.picks.loadout[rack.slot]]) { rack.name.textContent = w.name; rack.text.textContent = w.text; }
}
