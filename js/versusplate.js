// The versus plate on the Play tab: how many against how many, how good the bots are, and who is with whom.
import { SIZES, TEAMS, RULES } from './versus.js';
import { SKILLS } from './bots.js';

const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

export class VersusPlate {
  /** open(): show the plate. storage: localStorage or null. */
  constructor(coop, lobby, { start, storage, $ }) {
    Object.assign(this, { coop, $, storage, size: 1, skill: 'normal' });
    try { const old = JSON.parse(storage?.getItem('oopsie-versus')); if (SIZES.includes(old?.size)) this.size = old.size; if (Object.hasOwn(SKILLS, old?.skill)) this.skill = old.skill; } catch { /* fine */ }
    const keys = (box, list, name) => box.replaceChildren(...list.map(([value, text]) => { const b = el('button', '', text); b.dataset.value = value; b.addEventListener('click', () => { this[name] = value; this.save(); this.fill(); }); return b; }));
    keys($('sizes'), SIZES.map((n) => [n, `${n}v${n}`]), 'size'); keys($('skills'), Object.entries(SKILLS).map(([id, s]) => [id, s.name]), 'skill');
    $('versusrules').textContent = `Last team standing wins the round. The Garden after every ${RULES.garden} rounds. It never ends, so stop when you like.`;
    $('versus').addEventListener('click', () => { lobby.open($('versusplate').hidden ? 'versus' : coop.role ? 'friends' : null); this.fill(); });
    $('versusroom').addEventListener('click', () => { lobby.open('versus'); this.fill(); });
    $('versusback').addEventListener('click', () => lobby.open(coop.role ? 'friends' : null));
    for (const id of ['switchside', 'sideroom']) $(id).addEventListener('click', () => coop.switchSide());
    $('startversus').addEventListener('click', () => { const { versus } = coop.game; if (versus?.on) versus.finish(); else start(); });
    this.fill();
  }
  save() { try { this.storage?.setItem('oopsie-versus', JSON.stringify({ size: this.size, skill: this.skill })); } catch { /* fine */ } }
  /** With more friends in a team than that, the teams grow. */
  get full() { return Math.max(this.size, ...[0, 1].map((n) => this.coop.everyone.filter((m) => m.side === n).length)); }
  fill() {
    const { $, coop } = this, guest = coop.role === 'guest', size = this.full, on = !!coop.game.versus?.on;
    for (const b of $('sizes').children) { b.setAttribute('aria-pressed', Number(b.dataset.value) === size); b.disabled = guest || Number(b.dataset.value) < Math.max(...[0, 1].map((n) => coop.everyone.filter((m) => m.side === n).length)); }
    for (const b of $('skills').children) { b.setAttribute('aria-pressed', b.dataset.value === this.skill); b.disabled = guest; }
    $('teams').replaceChildren(...TEAMS.map((team, n) => {
      const list = el('ul'), people = coop.everyone.filter((m) => m.side === n);
      list.style.setProperty('--own', team.colour);
      list.append(el('li', 'team', team.name), ...people.map((m) => el('li', '', m === coop.you ? 'You' : m.name)), ...Array.from({ length: size - people.length }, () => el('li', 'bot', 'Bot')));
      return list;
    }));
    $('startversus').disabled = guest || (!on && (coop.running || (!!coop.role && !coop.connected)));
    $('startversus').textContent = guest ? (on ? 'The host ends it' : 'The host starts') : on ? 'End the match' : 'Start the match';
  }
}
