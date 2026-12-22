// The "Play with friends" plate on the Play tab: making a room, joining one and seeing who is in it.
import { COLOURS, TOGETHER } from './coop.js';
import { TEAMS } from './versus.js';
import { SEATS, tidyCode } from './net.js';

const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

export class Lobby {
  /** leave: called when the player wants out of the room. storage: localStorage or null. */
  constructor(coop, { leave, start, storage, $ }) {
    Object.assign(this, { coop, storage, $ });
    let name = '';
    try { name = storage?.getItem('oopsie-name') ?? ''; } catch { /* fine */ }
    $('myname').value = name;
    $('friends').addEventListener('click', () => this.show($('friendsplate').hidden));
    $('friendsback').addEventListener('click', () => this.show(false));
    $('hostroom').addEventListener('click', () => this.enter('host'));
    $('joinform').addEventListener('submit', (e) => { e.preventDefault(); this.enter('guest'); });
    $('roomcode').addEventListener('input', () => { $('roomcode').value = tidyCode($('roomcode').value); });
    $('startroom').addEventListener('click', start);
    $('leaveroom').addEventListener('click', leave);
    $('copylink').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(this.link); $('copylink').textContent = 'Copied!'; } catch { $('copylink').textContent = "Couldn't copy"; }
      setTimeout(() => { $('copylink').textContent = 'Copy invite link'; }, 1600);
    });
    const invited = tidyCode(new URLSearchParams(location.search).get('room') ?? '');
    if (invited) { $('roomcode').value = invited; this.show(true); }
  }
  get link() {
    const url = new URL(location.href), meet = url.searchParams.get('meet');
    url.hash = ''; url.search = '';
    url.searchParams.set('room', this.coop.code);
    if (meet) url.searchParams.set('meet', meet);
    return url.href;
  }
  show(on) { this.open(on ? 'friends' : null); }
  /** What stands on the right of the menu: 'friends', 'versus', or the map. */
  open(what) {
    for (const [id, name] of [['friendsplate', 'friends'], ['versusplate', 'versus'], ['mapplate', null]]) this.$(id).hidden = name !== what;
    for (const id of ['friends', 'versus']) this.$(id).setAttribute('aria-expanded', id === what);
  }
  enter(role) {
    const { $ } = this, code = tidyCode($('roomcode').value), name = $('myname').value.trim();
    if (role === 'guest' && code.length < 5) { this.coop.note = 'The code is 5 letters and numbers. Your friend sees it after pressing Host.'; this.fill(); return; }
    try { this.storage?.setItem('oopsie-name', name); } catch { /* fine */ }
    this.coop.open(role, name, code);
  }
  /** Call it whenever something about the room changes. */
  fill() {
    const { coop, $ } = this, inside = !!coop.role, host = coop.role === 'host';
    if (inside && $('versusplate').hidden) this.show(true);
    $('outside').hidden = inside; $('inside').hidden = !inside;
    $('friendsnote').textContent = coop.note;
    if (!inside) return;
    $('thecode').textContent = coop.code || '·····';
    $('copylink').disabled = !coop.code; $('copylink').hidden = $('codehelp').hidden = !host;
    $('people').replaceChildren(...Array.from({ length: SEATS }, (_, id) => id).filter((id) => id < TOGETHER || coop.find(id)).map((id) => {
      const m = coop.connected ? coop.find(id) : null, li = el('li', m ? '' : 'free', m ? m.name : 'Free spot');
      li.style.setProperty('--own', COLOURS[id]);
      if (m) li.append(el('small', '', [m === coop.you && 'you', id === 0 && 'host'].filter(Boolean).join(', ')));
      return li;
    }));
    const crowd = coop.everyone.length > TOGETHER;
    $('startroom').hidden = $('versusroom').hidden = !host || coop.running; $('startroom').disabled = !coop.connected || crowd; $('versusroom').disabled = !coop.connected;
    $('sideroom').hidden = host || coop.running || !coop.connected; $('sideroom').textContent = `Versus: with the ${TEAMS[coop.you.side].name}`;
    if (!coop.note) $('friendsnote').textContent = coop.running ? '' : host ? (crowd ? 'Waves takes four at most. Versus has room for all of you.' : 'Friends can also join while you play.') : 'Waiting for the host to start.';
  }
}
