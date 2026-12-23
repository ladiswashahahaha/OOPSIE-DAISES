// The page you see when a run of waves mode is over, and again behind "Last run" in the menu. The numbers come from ledger.js.
import { headline, shareText, clock } from './ledger.js';
import { drawGun } from './display.js';
import { weapon } from './guns.js';

const TOP = 5; // how many weapons, and how many culprits, there is room for
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export class Report {
  /** sheet: the picture with all the guns. picture(who, canvas, dt, time): draws whoever that is. again(run): starts another one like it. canAgain(run): may you? changed(): it was opened or closed. */
  constructor({ $, sheet, picture, again, canAgain, changed }) {
    Object.assign(this, { $, sheet, picture, canAgain, changed, run: null, on: false });
    $('reportagain').addEventListener('click', () => again(this.run));
    $('reportback').addEventListener('click', () => this.close());
    $('reportcopy').addEventListener('click', () => this.copy());
  }
  /** text: a line under the title. doors: more places to go from here, as [name, what it does]. */
  show(run, text = '', doors = []) {
    const { $ } = this, { killer, daily } = run;
    this.run = run; this.on = true;
    $('reportdaily').hidden = !daily; $('reportdaily').textContent = daily ? `Daily run, ${daily.name}` : '';
    $('reporttitle').textContent = headline(run);
    $('reporttext').textContent = text || `${run.kills} ${run.kills === 1 ? 'kill' : 'kills'} in ${clock(run.seconds)}.`;
    $('killer').hidden = $('lasthits').hidden = !killer;
    if (killer) {
      const boss = run.taken.some((t) => t.who === killer.who) && !!run.bosses.find((b) => b.kind === killer.who);
      $('killername').textContent = killer.name; $('killername').className = boss ? 'boss' : '';
      $('killerhow').textContent = killer.way ? capital(killer.way) : '';
      $('lasthits').replaceChildren(...killer.hits.map((h) => { const li = el('li'); li.append(el('span', '', h.ago < 0.05 ? 'End' : `-${h.ago.toFixed(1)}s`), el('span', '', h.way ? `${h.name}, ${h.way}` : h.name), el('b', '', `-${Math.max(1, Math.round(h.damage))}`)); return li; }));
    }
    const worst = Math.max(1, ...run.taken.map((t) => t.damage)), all = run.weapons.reduce((sum, w) => sum + w.damage, 0) || 1;
    $('reportguns').replaceChildren(...this.orNone(run.weapons.slice(0, TOP).map((w) => {
      const canvas = el('canvas'), g = weapon[w.id === 'parry' ? 'fist' : w.id]; // your special items get a daisy
      if (g) drawGun(this.sheet, g.row ?? 0, canvas, 0, g.tint);
      return this.bar(w.name, w.damage / run.weapons[0].damage, `${Math.round((w.damage / all) * 100)}%`, `${w.damage} damage, ${w.kills} ${w.kills === 1 ? 'kill' : 'kills'}`, canvas);
    }), 'Nothing. Not one hit.'));
    $('reportbosses').replaceChildren(...this.orNone(run.bosses.slice(-4).map((b) => {
      const li = el('li'); li.append(el('b', 'boss', b.name), el('span', '', `Wave ${b.wave}`), el('span', b.beaten ? 'won' : 'lost', b.beaten ? `Beaten in ${clock(b.seconds)}` : `Stood for ${clock(b.seconds)}`)); return li;
    }), 'You never met one.'));
    $('reporthurt').replaceChildren(...this.orNone(run.taken.slice(0, TOP).map((t) => this.bar(t.name, t.damage / worst, `${t.damage}`, capital(t.ways[0]?.way ?? ''))), 'Nobody touched you.'));
    $('reportagain').hidden = !this.canAgain(run); $('reportagain').textContent = run.fight ? 'Fight again' : 'Go again';
    $('reportkeys').querySelectorAll('.door').forEach((b) => b.remove());
    $('reportback').after(...doors.map(([name, open]) => { const b = el('button', 'door', name); b.addEventListener('click', () => { this.close(); open(); }); return b; }));
    $('reportcopy').textContent = 'Copy the numbers'; $('reportall').hidden = true;
    $('report').hidden = false; $('menu').classList.add('reading');
    this.changed();
  }
  close() {
    if (!this.on) return;
    this.on = false;
    this.$('report').hidden = true; this.$('menu').classList.remove('reading');
    this.changed();
  }
  orNone(list, text) { return list.length ? list : [el('li', 'none', text)]; }
  bar(name, share, number, title, picture = null) {
    const li = el('li', 'bar'), track = el('i'), fill = el('i');
    fill.style.width = `${Math.max(1, share * 100)}%`; track.append(fill);
    if (picture) li.append(picture);
    li.append(el('b', '', name), el('span', '', number), track, el('small', '', title));
    return li;
  }
  /** Only ever goes to your own clipboard. If the browser won't have it, the text is there to select. */
  async copy() {
    const { $ } = this, text = shareText(this.run), button = $('reportcopy');
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied!'; } catch {
      $('reportall').hidden = false; $('reportall').value = text; $('reportall').select(); button.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => { button.textContent = 'Copy the numbers'; }, 1800);
  }
  /** Every frame while it is open. */
  update(dt, time) { if (this.on && this.run.killer) this.picture(this.run.killer.who, this.$('killerpicture'), dt, time); }
}
