// Your friends in the fight: their characters, what they shoot, and the names and health on your display.
import * as THREE from 'three';
import { PlayerFigure } from './playermodel.js';
import { Outfit } from './parts.js';
import { Arsenal } from './arsenal.js';
import { Build, ALL } from './upgrades.js';
import { START, weapon } from './guns.js';
import { raycast } from './world.js';
import { COLOURS, REVIVE } from './coop.js';
import { RideView } from './scooterview.js';
import { traceable } from './retro.js';

const NOTES = { down: 'down', out: 'back next wave', garden: 'in the Garden', late: 'joining' };
const SPOT = 45; // metres: from closer than this you can read the name of someone on the other team, if you can see them
/** What a fist looks like as it goes by, yours or a friend's. */
export function showFist(effects, kit, from, dir, to) {
  if (kit.dash) effects.slash(from, dir, kit.dash.range);
  if (kit.far && to) { effects.tracer(from, to, '#ffd23f'); effects.burst(to, ['#ff4a5a', '#ffffff', '#ffd23f'], 14, 8, 1); }
}
const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
const vec = (v) => new THREE.Vector3(v.x, v.y, v.z);
const point = (v) => { if (![v?.x, v?.y, v?.z].every(Number.isFinite)) throw new Error('not a place'); return v; };

/** A character with the scarf colour of player n. style: what they picked in the Wardrobe, if anything. */
export const teamFigure = (sheet, n, style) => { const f = new PlayerFigure(sheet); f.dress(style, COLOURS[n]); return f; };

export class Crew {
  /** game: { sheet, effects, battle, gadgets, player(), solids(), floor(), guest(), ring(at, radius, look), nuke(at, left),
   *   foes(friendly): what thrown things work on, look(id): { own, petal } for a team's colours, hostile(id) } */
  constructor(scene, game, $) {
    Object.assign(this, { scene, game, $ });
    this.seen = new Map(); // by number: { figure, outfit, label, row, fallen }
    const nothing = () => {}, real = game.gadgets, ours = () => !game.guest() && game.hostile(-1) === null; // ours: with teams, whoever threw it sees to that
    // What they shoot flies here too, but only for show: their own computer decides what it hits.
    // Flowers, jars and mushrooms are the exception: those work on everybody.
    const kit = (friendly) => new Arsenal({
      foes: () => game.foes(friendly), solids: game.solids, player: game.player, floor: game.floor, guest: game.guest,
      strike: nothing, shove: nothing, nudge: nothing, landed: nothing,
      sound: (name, at) => game.battle.game.play(name, at),
      burst: (...a) => game.effects.burst(...a), boom: (...a) => game.ring(...a), nuke: (...a) => game.nuke(...a), scorch: () => true, streak: (a, b, colour) => game.effects.tracer(vec(a), vec(b), colour),
      gadgets: { grace: 0, clear: (a, b) => real.clear(a, b), blast: nothing, ignite: nothing, chill: (e, n) => { if (ours()) real.chill(e, n); }, mark: (e, n) => { if (ours()) real.mark(e, n); } },
    });
    this.arsenal = kit(false); this.friendly = kit(true); // the second one is for your own team in versus mode
    this.arsenal.shrooms = this.friendly.shrooms = 6; this.arsenal.gnomes = this.friendly.gnomes = 9;
  }
  of(m) {
    let s = this.seen.get(m.id);
    if (s) return s;
    const { own } = this.game.look(m.id), figure = teamFigure(this.game.sheet, m.id), label = el('span', '', m.name), row = el('li');
    row.append(el('b', '', m.name), el('small'), el('i'));
    label.style.setProperty('--own', own); row.style.setProperty('--own', own); row.hidden = this.game.hostile(m.id);
    this.$('names').append(label); this.$('crew').append(row);
    this.scene.add(figure.root);
    s = { member: m, figure, ride: null, outfit: new Outfit(figure), label, row, fallen: 0, build: new Build() };
    s.guns = s.build.stats.guns;
    this.seen.set(m.id, s);
    this.dress(m);
    return s;
  }
  /** Puts on what they have grown and carry. It comes from someone else's computer, so only take what exists. */
  dress(m) {
    const s = this.seen.get(m.id);
    if (!s || !m.loadout) return;
    const build = s.build = new Build();
    for (const u of ALL) { const level = Math.floor(Object.hasOwn(m.levels, u.id) ? Number(m.levels[u.id]) : 0); if (level > 0) build.levels[u.id] = Math.min(level, u.max ?? level, 99); }
    build.loadout = START.map((id, slot) => { const theirs = m.loadout[slot]; return Object.hasOwn(weapon, theirs) && weapon[theirs].slot === slot ? theirs : id; });
    build.swap(build.loadout[0]); // works out the numbers
    s.guns = build.stats.guns;
    s.outfit.set(build.levels, build.loadout);
    const { own, petal } = this.game.look(m.id);
    s.figure.dress(m.style, own, petal);
    if (this.game.hostile(m.id)) traceable(s.figure); // for the Firefly Jar
  }
  /** The friends in the Garden, for garage.js. Whoever was there and went back to the arena is ready too. been: numbers of those seen on this visit. */
  inGarden(members, been) {
    const list = [];
    for (const m of members.values()) {
      if (m.state === 'garden') been.add(m.id); else if (!been.has(m.id)) continue;
      list.push({ id: m.id, build: this.of(m).build, style: m.style, ready: m.ready || m.state !== 'garden', ...this.game.look(m.id) });
    }
    return list.slice(0, 3); // there is no room for more
  }
  remove(m) {
    const s = this.seen.get(m.id);
    if (!s) return;
    this.scene.remove(s.figure.root); s.ride?.remove(); s.label.remove(); s.row.remove();
    this.seen.delete(m.id);
  }
  clear() { for (const id of [...this.seen.keys()]) this.remove({ id }); this.arsenal.reset(); this.friendly.reset(); }
  /** Only these are still here. */
  keep(members) { for (const id of [...this.seen.keys()]) if (!members.has(id)) this.remove({ id }); this.arsenal.reset(); this.friendly.reset(); }
  get kits() { return [this.arsenal, this.friendly]; }

  /** A friend fired. slot: which gun. ends: where bullets or lightning went. */
  fired(id, slot, from, dir, ends) {
    if (slot === 3) { this.punched(id, from, dir, ends); return; }
    const s = this.seen.get(id), g = s?.guns[slot], { effects, battle } = this.game, kit = this.game.hostile(id) !== false ? this.arsenal : this.friendly;
    if (!g) return;
    point(from); point(dir);
    battle.game.play(g.sound, from);
    const muzzle = vec(from).addScaledVector(vec(dir), 0.9); muzzle.y -= 0.25;
    if (g.use === 'blast') effects.airBlast(muzzle, vec(dir), g.air.range);
    else if (g.use) { if (g.use === 'rewind' || g.use === 'swap') effects.burst(from, ['#ffffff', '#ffd23f', '#ff5fb0'], 20, 7); else if (!['hook', 'dash', 'ride'].includes(g.use)) kit.use(g, from, dir); }
    else if (g.shot) {
      const { member: m } = s, thing = kit.launch({ ...g, ride: 0 }, from, dir, 1), c = () => Math.cos(m.pitch);
      thing.home = () => m.body;
      if (g.steer) thing.look = () => ({ from: { x: m.body.x, y: m.body.y + 1.6, z: m.body.z }, dir: { x: -Math.sin(m.yaw) * c(), y: Math.sin(m.pitch), z: -Math.cos(m.yaw) * c() } });
    }
    else if (g.shout) effects.airBlast(muzzle, vec(dir), g.shout.range, '#ff5a4a');
    else if (g.cone) { if (ends[0]) effects.flame(muzzle, vec(point(ends[0])), undefined, g.delay); }
    else if (g.chain) effects.lightning([muzzle, ...ends.slice(0, 8).map((p) => vec(point(p)))]);
    else for (const p of ends.slice(0, 16)) effects[g.drill ? 'rail' : 'tracer'](muzzle, vec(point(p)), g.beam);
  }

  /** A friend swings their fist. ends: where a glove on a spring went, or [] . A bomb they spit out starts at their mouth: ends is ['spit']. */
  punched(id, from, dir, ends) {
    const s = this.seen.get(id), { effects, battle } = this.game, kit = s?.build.stats.fist;
    if (!kit) return;
    point(from); point(dir);
    s.hitting = 1;
    battle.game.play(kit.sound, from);
    if (ends[0] === 'scoot') { (this.game.hostile(id) !== false ? this.arsenal : this.friendly).launch({ slot: 3, shot: 'scoot', damage: 1, shove: 1, blast: Math.max(1, Math.min(12, Number(ends[1]) || 4)) }, from, dir, 1); return; }
    if (ends[0] === 'spit' && kit.gulp) { (this.game.hostile(id) !== false ? this.arsenal : this.friendly).launch({ ...kit.gulp, shot: 'gulp' }, from, dir, 1); return; }
    showFist(effects, kit, vec(from).add(new THREE.Vector3(0, -0.35, 0)), vec(dir), ends[0] && vec(point(ends[0])));
  }

  /** Before drawing. members: from coop.js. camera: for putting the names in the right place. */
  update(dt, time, members, camera) {
    for (const m of members.values()) {
      const s = this.of(m), here = !!m.now && (m.state === 'up' || m.state === 'down');
      s.figure.root.visible = here;
      s.fallen = m.state === 'down' || this.game.battle.dream.phase === 'mercy' ? Math.min(1, s.fallen + dt * 2.2) : 0;
      if (here) s.figure.update(m.body, { ...(this.game.battle.boss?.state === 'sunset' && this.game.battle.boss.sits ? { sit: 1, armed: 0 } : {}), riding: !!m.ride && !s.fallen, yaw: m.yaw, pitch: s.fallen ? 0 : m.pitch, gun: m.gun, down: s.fallen ** 2, punch: s.hitting = Math.max(0, (s.hitting ?? 0) - dt * 3) }, dt, time);
      if (here && m.ride && !s.ride) s.ride = new RideView(this.scene, s.figure);
      s.ride?.update(dt, time, m.body, here && !s.fallen ? m.ride : null, m.ride?.[5], s.hitting > 0);
      if (here && m.hook) { s.vine = (s.vine ?? 0) - dt; if (s.vine <= 0) { s.vine = 0.05; const [x, y, z] = m.hook; this.game.effects.tracer(new THREE.Vector3(m.body.x, m.body.y + 1.2, m.body.z), new THREE.Vector3(x, y, z), '#5fae2e'); } }
      this.name(m, s, here, camera);
      const full = Math.max(0, Math.min(1, m.state === 'down' ? m.bleed / REVIVE.bleed : m.state === 'up' ? m.health / m.maxHealth : 0)), state = `${m.name}|${m.state}|${full.toFixed(2)}`;
      if (s.state === state) continue;
      s.state = state;
      s.row.dataset.state = m.state;
      s.row.children[1].textContent = m.state === 'up' ? Math.ceil(m.health) : m.state === 'out' && this.game.versus() ? 'out' : NOTES[m.state];
      s.row.children[2].style.transform = `scaleX(${full})`;
    }
  }
  /** Their name over their head. If they need help it stays on the edge of the screen. */
  name(m, s, here, camera) {
    const { label } = s, down = m.state === 'down', at = this.at ??= new THREE.Vector3();
    label.hidden = !here;
    if (!here) return;
    at.set(m.body.x, m.body.y + (down ? 1.1 : 2.25), m.body.z);
    const far = at.distanceTo(camera.position);
    at.applyMatrix4(camera.matrixWorldInverse);
    const behind = at.z > 0;
    at.applyMatrix4(camera.projectionMatrix);
    let { x, y } = at;
    if (behind) { x = -Math.sign(x || 1) * 0.9; y = -0.5; }
    if (down) { x = Math.max(-0.9, Math.min(0.9, x)); y = Math.max(-0.6, Math.min(0.8, y)); } else if (behind || Math.abs(x) > 1.1 || Math.abs(y) > 1.1 || (this.game.hostile(m.id) && !this.spotted(m, s, far, camera))) { label.hidden = true; return; }
    const text = !down ? m.name : m.revive > 0 ? `${m.name} ${Math.round(m.revive * 100)}%` : `Help ${m.name}! ${Math.ceil(far)} m`;
    if (label.textContent !== text) label.textContent = text;
    label.classList.toggle('down', down);
    label.style.transform = `translate(${((x + 1) / 2) * innerWidth}px,${((1 - y) / 2) * innerHeight}px) translate(-50%,-100%)`;
  }
  /** Can you see them from here? Looks a few times a second. */
  spotted(m, s, far, { position: eye }) {
    if ((s.lookWait = (s.lookWait ?? 0) - 1) > 0) return s.spotted;
    s.lookWait = 8;
    const x = m.body.x - eye.x, y = m.body.y + 1.3 - eye.y, z = m.body.z - eye.z, d = Math.hypot(x, y, z) || 1;
    return (s.spotted = far < SPOT && !raycast(this.game.solids(), eye, { x: x / d, y: y / d, z: z / d }, d));
  }
  /** Where to watch a friend from once you're out: over their shoulder, the way you look. */
  watch(m, yaw, pitch, camera) {
    const chest = { x: m.body.x, y: m.body.y + 1.6, z: m.body.z }, c = Math.cos(pitch), back = { x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c };
    const room = Math.max(0.6, (raycast(this.game.solids(), chest, back, 5)?.t ?? 5) - 0.3);
    camera.position.set(chest.x + back.x * room, chest.y + back.y * room, chest.z + back.z * room);
    camera.rotation.set(pitch, yaw, 0);
  }
}
