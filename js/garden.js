// The Garden's menu: your character in a big window, the armory beside it and the special items
// along the bottom. You press one thing in each and confirm it. garage.js draws the 3D part.
import * as THREE from 'three';
import { Garage } from './garage.js';
import { Bolts, buildGear } from './parts.js';
import { Rack, buildGun, PIXEL } from './gunmodels.js';
import { GIFTS, SLOTS, START, weapon } from './guns.js';
import { Gardener } from './gardener.js';
import { GardenerFigure } from './gardenermodel.js';
import { GRAIN, grain } from './snap.js';
import { offer, offerWeapons, offerMods, BODY, GROWTHS, ALL } from './upgrades.js';

const AREAS = { body: 'gardenbody', weapon: 'gardenguns', equipment: 'gardenitems', swap: 'gardenswap' };
const RED = new THREE.Color('#ff2010');
const PICKS = 3; // body, weapon and equipment; swapping a weapon is up to you
// How far down the window each name sits.
const ROWS = { head: 0.1, shoulders: 0.1, torso: 0.26, back: 0.26, arms: 0.42, legs: 0.42, feet: 0.58, compost: 0.1 };
const byId = { ...Object.fromEntries(ALL.map((u) => [u.id, u])), ...weapon };
const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export class Garden {
  /** draw: draws a scene on a small canvas. leave: called when the player wants to go back. picked: called after every pick. mood: how things are with the gardener: 'fine', 'touchy' (you can still get him angry), 'gone' or 'sorry'. poked: he was pressed while touchy. broken: whether you go in and out through static instead of the shutter. company: { you: your number, mates: the friends in here, see Garage.setMates, style: what you have on, own: the colour your scarf has to be }. has(kind): is this in your Index? */
  constructor({ tiles, sheet, play, draw, leave, picked, company, mood = () => 'fine', poked, broken = () => false, has = () => false, $ }) {
    Object.assign(this, { play, draw, leave, pickedOne: picked, company, mood, poked, broken, has, $ });
    this.held = false; // everything stops: see snap.js
    this.garage = new Garage(tiles, sheet, play);
    this.needsMouse = true; // tests can go back without it
    this.been = new Set(); // friends seen on this visit
    this.marks = [0, 1, 2].map(() => { const m = el('span', 'tape ready', 'Ready!'); m.hidden = true; $('gardenbody').append(m); return m; });
    this.inside = false; // is the garage what's on screen?
    this.stage = () => {
      const scene = new THREE.Scene(), light = new THREE.DirectionalLight('#ffe2c4', 3.4), camera = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
      light.position.set(-2, 3, 3);
      scene.background = new THREE.Color('#1c1626');
      scene.add(new THREE.HemisphereLight('#c9bcff', '#ff8a60', 2.4), light);
      return { scene, camera };
    };
    // The gardener from Tel Aviv, in his corner of the window. He is drawn on top of the garage, so he stays put when the camera moves.
    this.gardener = new Gardener(() => play('mutter'), Math.random, (pitch, long, loud) => play(long ? 'whistleLong' : 'whistle', loud, pitch));
    this.corner = this.stage(); this.corner.scene.background = null; this.corner.lights = this.corner.scene.children.filter((o) => o.isLight).map((o) => [o, o.color.getStyle()]);
    this.corner.him = new GardenerFigure(); this.corner.scene.add(this.corner.him.root);
    this.corner.camera.position.set(0, 0.72, 2.9); this.corner.camera.lookAt(0, 0.5, 0);
    $('gardener').addEventListener('click', () => { this.pressGardener(); });
    // One small picture per gun.
    const turntable = () => {
      const s = this.stage();
      s.turn = new THREE.Group(); s.scene.add(s.turn);
      s.camera.position.set(-1.12, 0.13, 0); s.camera.lookAt(0, 0, 0);
      return s;
    };
    this.gunStages = START.slice(0, 3).map(turntable); this.fistStage = turntable();
    this.rack = new Rack(sheet, new THREE.Group());
    this.rack.equip(START);
    this.bolts = new Bolts(this.rack.guns);
    this.newStages = START.map(turntable); // what is on offer, by slot
    this.sheet = sheet;
    this.gearStages = {};
    this.next = 0;
    // Turning the character, and pressing a body part right on it.
    const view = $('gardenbody');
    let from = null;
    view.addEventListener('pointerdown', (e) => { if (e.target === view) { from = { x: e.clientX, moved: 0 }; view.setPointerCapture(e.pointerId); } });
    view.addEventListener('pointermove', (e) => { if (!from) return; const dx = e.clientX - from.x; from.x = e.clientX; from.moved += Math.abs(dx); if (from.moved > 4) this.garage.drag(dx); });
    view.addEventListener('pointerup', (e) => {
      if (from && from.moved <= 4) { const id = this.garage.pick(e.clientX / innerWidth, e.clientY / innerHeight); if (id) this.press(id); }
      from = null;
    });
    for (const b of $('gardentabs').children) b.addEventListener('click', () => { this.openSide(b.dataset.area); this.play('page'); });
    $('gardengo').addEventListener('click', () => { if (this.ready) this.leave(); });
    addEventListener('keydown', (e) => { if (this.inside && e.code === 'Escape') this.choose(null); });
  }
  get ready() { return this.picked === PICKS && !this.garage.job; }

  /** The shutter comes down over the fight and goes up on the garage. wave: the one you survived, or a few words about what you did instead. random, has: only if this visit needs its own. */
  async open(build, wave, { random = Math.random, has = this.has } = {}) {
    const { $ } = this;
    this.been.clear();
    this.build = build; this.random = random; this.offers = { ...offer(build, random), swap: offerWeapons(build, random, has) }; this.gift(); this.picked = 0; this.chosen = null; this.done = {};
    $('garden').hidden = false; $('gardenmain').hidden = true;
    $('gardenwave').textContent = `${typeof wave === 'string' ? wave : `Wave ${wave} survived`}. Pick a body part, a mod and an item. New weapons are optional.`;
    $('gardennote').textContent = '';
    const { you, style, own } = this.company();
    this.rack.paint(style.gun);
    this.garage.open(build.levels, build.loadout, you, style, own); this.showGuns(build.loadout, build.levels);
    this.fill();
    this.gardener.hush(); this.jump = 0; this.held = false; this.settle();
    this.fuzzy = this.broken(); this.clearFuzz();
    const visit = this.visit = {};
    await this.shutter(false);
    if (this.visit !== visit) return;
    this.inside = true; $('gardenmain').hidden = false; this.fit();
    if (!this.fuzzy) this.play('gardenOpen');
    await this.shutter(true);
    if (this.visit === visit && this.inside) this.greet(this.mood() === 'sorry' ? 'sorry' : 'hello');
  }
  /** He wants you to have his watering can. He keeps holding it out until you take it. */
  gift() {
    const { build, offers } = this, [can] = GIFTS;
    if (build.loadout.includes(can.id)) build.gifted = true;
    if (this.mood() === 'sorry' && !build.gifted) offers.swap = offers.swap.map((w, i) => (i === can.slot ? can : w));
  }
  /** Whether he is there at all, and how light it is without him. */
  settle() { const gone = this.mood() === 'gone'; this.$('gardener').hidden = gone; this.corner.him.root.visible = !gone; this.corner.him.joints.plaster.visible = this.mood() === 'sorry'; this.garage.dim(gone ? 0.3 : 1); if (gone) this.gardener.hush(); }
  greet(moment) { if (this.mood() !== 'gone') this.gardener.say(moment); }
  pressGardener() {
    const mood = this.mood();
    if (!this.inside || this.held || mood === 'gone') return;
    this.jump = 1;
    if (mood === 'touchy') { this.gardener.nag(); this.poked(); } else if (mood === 'sorry') { this.gardener.say('flinch'); this.flinch = 1; } else this.gardener.poke();
  }
  /** Drawn for a 1280 by 720 window and scaled to fit any other, so nothing ever falls off the screen. */
  fit() {
    const small = this.small = document.body.dataset.hands === 'touch' && innerHeight < 560; // a phone: everything bigger, and only one of the lists at a time
    this.$('garden').classList.toggle('small', small);
    const k = this.scale = small ? Math.min(innerHeight / 440, innerWidth / 860) : Math.max(0.4, Math.min(2.5, innerWidth / 1280, innerHeight / 720)), { style } = this.$('gardenmain');
    style.width = `${innerWidth / k}px`; style.height = `${innerHeight / k}px`; style.transform = `scale(${k})`;
  }
  /** On a phone: which of the three lists you see. */
  openSide(kind) {
    this.side = kind;
    for (const k of ['weapon', 'equipment', 'swap']) this.$(AREAS[k]).classList.toggle('open', k === kind);
    for (const b of this.$('gardentabs').children) { b.setAttribute('aria-pressed', b.dataset.area === kind); b.classList.toggle('taken', !!this.done[b.dataset.area]); }
  }
  async close(change) {
    const { visit } = this;
    await this.shutter(false);
    if (this.visit !== visit) return;
    this.inside = false; this.$('gardenmain').hidden = true;
    change();
    await this.shutter(true);
    if (!this.inside) this.$('garden').hidden = true;
  }
  /** Out at once, whatever was going on: the run is over. */
  quit() { this.visit = null; this.clearFuzz(); this.inside = false; this.$('garden').hidden = true; }
  clearFuzz() { clearInterval(this.fuzzing); this.$('fuzz').hidden = true; }
  /** Static instead: it comes up softly, and is gone again. Few pictures a second, dark and never a hard cut, because you see it a lot. */
  async fuzz(up) {
    const { visit } = this, c = this.$('fuzz'), g = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, time = up ? 260 : 200;
    if (!up) { this.clearFuzz(); grain(g, 0); c.hidden = false; this.play('static', 0.5); if (!still) this.fuzzing = setInterval(() => grain(g, 0), 1000 / GRAIN); }
    c.animate([{ opacity: +up }, { opacity: +!up }], { duration: time, fill: 'forwards' });
    await wait(time);
    if (!up) await wait(140); else if (this.visit === visit) this.clearFuzz();
  }
  async shutter(up) {
    if (this.fuzzy) return this.fuzz(up);
    const door = this.$('shutter'), quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!up) this.play('shutterDown'); else this.play('shutterUp');
    const time = quick ? 120 : up ? 620 : 300;
    const [a, b] = up ? ['translateY(0)', 'translateY(-101%)'] : ['translateY(-101%)', 'translateY(0)'];
    door.animate(quick ? [{ transform: 'none', opacity: +up }, { transform: 'none', opacity: +!up }] : [{ transform: a }, { transform: b }], { duration: time, easing: up ? 'cubic-bezier(.6,0,.3,1)' : 'cubic-bezier(.5,0,1,.8)', fill: 'forwards' });
    await wait(time);
    if (!up) await wait(110);
  }

  // ---------- What there is to press ----------
  /** Puts these guns with these mods in the armory's small pictures. */
  showGuns(loadout, levels) {
    this.rack.equip(loadout); this.bolts.set(levels);
    this.rack.guns.forEach((g, slot) => { g.model.visible = true; g.model.position.z = (-g.right * PIXEL) / 2; this.gunStages[slot].turn.clear(); this.gunStages[slot].turn.add(g.model); });
  }
  fill() {
    const { $, offers } = this;
    this.buttons = {};
    const option = (kind, u, b) => { (this.buttons[kind] ??= {})[u.id] = b; b.addEventListener('click', () => this.choose(kind, u.id)); b.addEventListener('pointerenter', () => { if (!b.disabled) this.play('hover'); }); return b; };
    const pips = (u) => { const p = el('span', 'pips'), have = this.build.level(u.id); if (u.max !== Infinity) for (let i = 0; i < u.max; i++) p.append(el('i', i < have ? 'on' : '')); p.setAttribute('aria-label', u.max === Infinity ? '' : `level ${have} of ${u.max}`); return p; };

    $('spots').replaceChildren(...BODY.filter((u) => !u.spare || offers.body.includes(u)).map((u) => {
      const b = el('button', 'spot'), mine = GROWTHS.find((g) => g.on === u.id && this.build.level(g.id)), second = this.secondOf(u.id);
      (this.buttons.body ??= {})[u.id] = b;
      b.addEventListener('click', () => this.press(u.id)); b.addEventListener('pointerenter', () => { if (!b.disabled) this.play('hover'); });
      const marks = pips(u);
      if (mine || second) marks.append(el('i', `second${mine ? ' on' : ''}${second ? ' open' : ''}`));
      b.append(el('i'), el('span', '', u.part), marks);
      if (!offers.body.includes(u) && !second) { b.disabled = true; b.classList.add('full'); }
      return b;
    }));

    Object.assign(this, { option, pips });
    this.fillMods();

    $('swaplist').replaceChildren(...offers.swap.map((w) => {
      const b = option('swap', w, el('button', 'crate')), canvas = el('canvas'), words = el('span'), s = this.newStages[w.slot];
      canvas.dataset.w = 84; canvas.dataset.h = 34;
      words.append(el('small', '', SLOTS[w.slot]), el('b', '', w.name));
      b.append(canvas, words);
      const g = buildGun(this.sheet, w.id);
      g.model.position.z = (-g.right * PIXEL) / 2; s.turn.clear(); s.turn.add(g.model); s.canvas = canvas;
      return b;
    }));

    $('itemlist').replaceChildren(...offers.equipment.map((u) => {
      const b = option('equipment', u, el('button', 'item')), canvas = el('canvas');
      canvas.dataset.w = 44; canvas.dataset.h = 40;
      const words = el('span'), name = el('b', '', u.name);
      words.append(name, el('small', '', u.text));
      b.append(canvas, words, pips(u));
      const s = this.gearStages[u.id] ??= Object.assign(this.stage(), { gear: buildGear(u.id) });
      s.scene.add(s.gear); s.camera.position.set(0, 0.13, 1.05); s.camera.lookAt(0, 0, 0);
      s.canvas = canvas;
      return b;
    }));
    this.pictures = [...this.gunStages, this.fistStage, ...offers.swap.map((w) => this.newStages[w.slot]), ...offers.equipment.map((u) => this.gearStages[u.id])];
    for (const kind of Object.keys(AREAS)) { $(AREAS[kind]).classList.remove('done'); this.explain(kind, null); }
    this.openSide('weapon');
    this.showGo();
  }
  /** The second growth on offer for a body part, if there is one. */
  secondOf(part) { return this.offers.body.find((u) => u.on === part); }
  /** Presses a body part: shows its own upgrade first, or the second growth once that is full. */
  press(part) {
    const u = this.offers.body.includes(byId[part]) ? byId[part] : this.secondOf(part);
    if (u) this.choose('body', this.partOf(this.chosen?.id) === part ? this.chosen.id : u.id);
  }
  partOf(id) { return byId[id]?.on ?? id; }
  /** The three guns you carry, each with its mods. */
  fillMods() {
    const { offers, build, done } = this;
    this.buttons.weapon = {};
    this.$('gunlist').replaceChildren(...build.loadout.slice(0, 3).map((id, gun) => {
      const row = el('div', 'gunrow'), canvas = el('canvas');
      canvas.dataset.w = 84; canvas.dataset.h = 34;
      const mods = offers.weapon.filter((m) => m.gun === gun);
      canvas.addEventListener('click', () => this.choose('weapon', mods[0].id));
      const list = el('div', 'mods');
      list.append(el('b', '', weapon[id].name), ...mods.map((m) => {
        const b = this.option('weapon', m, el('button'));
        b.append(m.name, this.pips(m));
        if (done.weapon) { b.disabled = true; b.classList.toggle('taken', m.id === done.weapon); }
        return b;
      }));
      row.append(canvas, list);
      this.gunStages[gun].canvas = canvas;
      return row;
    }), this.fistRow(build.loadout[3]));
  }
  /** What is on your fist. There are no mods for it: Thorn Fists on your arms does that. */
  fistRow(id) {
    const row = el('div', 'gunrow fistrow'), canvas = el('canvas'), words = el('div', 'mods'), { model, right } = buildGun(this.sheet, id), { fistStage: s } = this;
    canvas.dataset.w = 84; canvas.dataset.h = 34;
    words.append(el('b', '', weapon[id].name), el('small', '', 'On your fist. Stronger with better arms.'));
    row.append(canvas, words);
    model.position.z = (-right * PIXEL) / 2; s.turn.clear(); s.turn.add(model); s.canvas = canvas;
    return row;
  }
  /** Presses something, or nothing: kind null lets go of it. */
  choose(kind, id) {
    if (this.garage.job || !this.inside || this.done[kind]) return;
    const old = this.chosen;
    this.chosen = kind && !(old?.id === id) ? { kind, id } : null; // pressing it again lets go
    if (this.chosen || old) this.play(this.chosen ? 'select' : 'hover');
    for (const k of Object.keys(AREAS)) if (!this.done[k]) {
      for (const [key, b] of Object.entries(this.buttons[k])) b.setAttribute('aria-pressed', this.partOf(this.chosen?.id) === key);
      this.explain(k, this.chosen?.kind === k ? id : null);
    }
    this.garage.choose(this.chosen);
    const swap = this.chosen?.kind === 'swap', levels = this.chosen && !swap ? { ...this.build.levels, [id]: this.build.level(id) + 1 } : this.build.levels;
    this.showGuns(this.build.loadout, levels);
  }
  /** The box with the words, the numbers and the Confirm button. */
  explain(kind, id) {
    const box = this.$(AREAS[kind]).querySelector('.explain'), u = byId[id ?? this.done[kind]];
    box.classList.toggle('empty', !u);
    if (!u) { box.replaceChildren(el('p', '', { body: 'Press a part of your body.', weapon: 'Press a mod for one of your guns.', equipment: 'Press an item.', swap: 'Trade one in, or keep what you have.' }[kind])); return; }
    const facts = el('dl');
    for (const f of this.done[kind] ? this.fitted[kind] : kind === 'swap' ? this.build.compareSwap(u.id) : this.build.compare(u.id)) {
      const change = el('dd');
      change.append(`${f.now}`, el('i', '', ' \u25b8 '), el('b', '', f.next));
      facts.append(el('dt', '', f.name), change);
    }
    const parts = [...(kind === 'body' && !this.done.body ? this.either(u) : []), el('h3', '', u.name), ...(kind === 'equipment' ? [] : [el('p', '', u.text)]), facts];
    const swap = kind === 'swap', asleep = swap ? this.build.asleep(u.id) : [];
    if (asleep.length) parts.push(el('p', 'asleep', `No use here: ${asleep.join(', ')}`));
    const rival = !this.done[kind] && this.build.rival?.(u.id);
    if (rival) parts.push(el('p', 'asleep', `Replaces ${rival.name}`));
    if (this.done[kind]) parts.push(el('strong', 'installed', swap ? 'Yours' : 'Installed'));
    else { const b = el('button', 'confirm', swap ? `Replace ${weapon[this.build.loadout[u.slot]].name}` : 'Confirm'); b.addEventListener('click', () => this.confirm()); parts.push(b); }
    box.replaceChildren(...parts);
  }
  /** Two tabs, when a body part has two things it could grow. */
  either(u) {
    const part = this.partOf(u.id), both = [byId[part], this.secondOf(part)].filter((o) => this.offers.body.includes(o));
    if (both.length < 2) return [];
    const tabs = el('div', 'either');
    tabs.append(...both.map((o) => { const b = el('button', o.on ? 'second' : '', o.name); b.setAttribute('aria-pressed', o === u); b.addEventListener('click', () => { if (o !== u) this.choose('body', o.id); }); return b; }));
    return [tabs];
  }
  confirm() {
    const { chosen, garage, $ } = this;
    if (!chosen || garage.job) return;
    const { kind, id } = chosen, swap = kind === 'swap';
    (this.fitted ??= {})[kind] = swap ? this.build.compareSwap(id) : this.build.compare(id);
    this.done[kind] = id; this.chosen = null;
    if (swap) this.build.swap(id); else { this.build.take(id); this.picked++; }
    this.pickedOne();
    for (const [key, b] of Object.entries(this.buttons[kind])) { b.disabled = true; b.classList.toggle('taken', key === this.partOf(id)); }
    const marks = this.buttons[kind][this.partOf(id)];
    (byId[id].on ? marks.querySelector('.pips .second') : marks.querySelectorAll('.pips i:not(.second)')[this.build.level(id) - 1])?.classList.add('on');
    if (swap) { // a mod that does nothing on the new weapon makes room for one that does
      const { slot } = weapon[id], { offers, done } = this, old = offers.weapon.filter((m) => m.gun === slot);
      if (!done.weapon) offers.weapon = [0, 1, 2].flatMap((gun) => (gun === slot ? offerMods(this.build, gun, this.random, old) : offers.weapon.filter((m) => m.gun === gun)));
      this.fillMods();
    }
    $(AREAS[kind]).classList.add('done');
    this.explain(kind, id);
    this.openSide(kind === this.side ? ['weapon', 'equipment'].find((k) => !this.done[k]) ?? kind : this.side); // on to what is left to pick
    this.play('confirm');
    this.greet(kind);
    $('garden').classList.add('working');
    garage.install(() => { $('garden').classList.remove('working'); this.showGo(); if (this.ready) { this.play('allDone'); this.greet('ready'); $('gardengo').focus(); } });
    this.showGuns(this.build.loadout, this.build.levels);
    this.showGo();
  }
  showGo() {
    const b = this.$('gardengo'), left = PICKS - this.picked;
    b.disabled = !this.ready;
    b.textContent = this.ready ? 'Back to the fight' : left ? `${left} ${left === 1 ? 'pick' : 'picks'} left` : 'Fitting…';
  }

  // ---------- Every frame ----------
  stepGardener(dt) {
    const { gardener, corner: { camera, him }, $ } = this, box = $('gardener').getBoundingClientRect(), says = $('gardensays');
    if (him.root.visible) gardener.step(dt, true); else return void ($('gardensays').hidden = true);
    this.jump = Math.max(0, this.jump - dt * 2.6);
    this.talk = (this.talk ?? 0) + ((gardener.talking ? 1 : gardener.tune.on ? 0.35 : 0) - (this.talk ?? 0)) * (1 - Math.exp(-12 * dt));
    him.root.rotation.y = -0.38 + Math.sin(this.garage.time * 0.6) * 0.1; // half turned towards you
    // The angrier, the redder it gets around him, and he comes closer.
    this.anger = (this.anger ?? 0) + (gardener.level / 3 - (this.anger ?? 0)) * (1 - Math.exp(-6 * dt));
    const a = this.anger, t = this.garage.time;
    him.root.position.set(Math.sin(t * 47) * 0.012 * a, 0, a * 0.55); him.root.rotation.z = Math.sin(t * 39) * 0.03 * a;
    this.corner.lights.forEach(([light, colour]) => light.color.set(colour).lerp(RED, a * 0.85));
    const f = this.flinch = Math.max(0, (this.flinch ?? 0) - dt * 0.9);
    him.pose(this.garage.time, { talk: this.talk, hop: Math.sin(this.jump * Math.PI) * (1 - f), wave: this.jump > 0 && !f ? Math.sin(this.jump * Math.PI) : 0, duck: Math.min(1, f * 1.6) });
    camera.aspect = box.width / box.height;
    camera.setViewOffset(box.width, box.height, -box.left, -box.top, innerWidth, innerHeight);
    const { text } = gardener;
    if (says.textContent !== text) says.textContent = text;
    says.hidden = !text;
  }
  update(dt) {
    if (!this.inside || this.held) return;
    this.fit();
    const { garage, $, scale } = this, box = $('gardenbody').getBoundingClientRect();
    garage.aspect = innerWidth / innerHeight;
    garage.window = { x: box.left / innerWidth, y: box.top / innerHeight, w: box.width / innerWidth, h: box.height / innerHeight };
    garage.setMates(this.company().mates);
    garage.update(dt);
    this.stepGardener(dt);
    this.marks.forEach((mark, i) => {
      const m = garage.mates[i], at = m?.ready && !m.jobs.length ? garage.above(m) : null, x = at && at.x * innerWidth - box.left, y = at && at.y * innerHeight - box.top;
      const shown = !!at && x > 40 && x < box.width - 40 && y > 30 && y < box.height;
      if (shown && mark.hidden) { this.play('select'); mark.animate([{ scale: 0 }, { scale: 1.2, offset: 0.6 }, { scale: 1 }], 260); }
      mark.hidden = !shown;
      if (shown) mark.style.transform = `translate(${x / scale}px, ${y / scale}px) translate(-50%, -100%) rotate(-3deg)`;
    });
    const busy = !!garage.job, spots = Object.entries(this.buttons.body).map(([id, b]) => ({ b, ...garage.marker(id) }));
    // Names go to the side their part is on, spread out so they never sit on top of each other.
    const middle = box.left + box.width / 2, reach = Math.min(box.width * 0.275, box.height * 0.6), order = Object.keys(this.buttons.body);
    spots.forEach((s, i) => {
      const side = ['head', 'torso', 'arms', 'feet', 'compost'].includes(order[i]) ? 1 : -1, x = s.x * innerWidth, y = s.y * innerHeight;
      // With friends beside you the names move all the way out, so you can see who is standing there.
      const at = garage.mates.length ? middle + side * (box.width / 2 - 12 * scale - s.b.children[1].offsetWidth * scale) : middle + side * reach, clamp = Math.max(box.left + 6, Math.min(box.right - 6, at));
      s.b.classList.toggle('left', side < 0); s.b.classList.toggle('behind', !s.front);
      s.b.style.transform = `translate(${(clamp - box.left) / scale}px, ${(ROWS[order[i]] * box.height) / scale}px)`;
      // The thin line from the name to the part.
      const lx = x - clamp, ly = y - box.top - ROWS[order[i]] * box.height, line = s.b.firstElementChild;
      line.style.width = `${Math.hypot(lx, ly) / scale}px`; line.style.transform = `rotate(${Math.atan2(ly, lx)}rad)`;
    });
    $('spots').classList.toggle('quiet', busy || !!this.chosen);
    // Two of the small pictures each frame is plenty.
    for (let i = 0; i < 2; i++) {
      const s = this.pictures[this.next++ % this.pictures.length], t = garage.time;
      if (s.turn) s.turn.rotation.y = Math.sin(t * 0.8 + this.next) * 0.02 + Math.sin(t * 0.7) * 0.35;
      else s.gear.rotation.y = t * 1.1;
      this.draw(s.scene, s.camera, s.canvas);
    }
  }
}
