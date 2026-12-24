// The first and the last scene of the campaign. First you sit strapped to a chair and answer questions, until you have
// had enough. In the end everybody else sits there. cutscene.js plays both, in rooms of their own.
import * as THREE from 'three';
import { tiled } from './garage.js';
import { WorksView } from './worksview.js';
import { build, shapeOf, GLOW, MATTE, writing } from './officemodels.js';
import { buildArms } from './arms.js';
import { PlayerFigure } from './playermodel.js';
import { GardenerFigure } from './gardenermodel.js';
import { createPlayer } from './player.js';

const clamp = (k) => Math.max(0, Math.min(1, k)), smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const vec = (x, y, z) => ({ x, y, z });
const WAIT = 9, REPLY = 1.9, PUNCHES = 10; // seconds you get for an answer, seconds you see what they think of it, and punches until you are loose

/** who: whose face. says: the question. answers: what you can say. then: what they say to each, or one line for all. left: how much patience you have after it. */
export const QUESTIONS = [
  { who: 'BRENDA', says: 'hi what day is it', answers: ['Thursday.', 'It is Thursday, Brenda.', 'The same day as five minutes ago.'], then: 'ok thanks. and now?', left: 0.86 },
  { who: 'KYLE', says: 'can fish drown? need answer FAST. i am holding the fish', answers: ['Put it back.', 'Kyle. Put it back.', 'Not in water, Kyle.'], then: 'he bit me. what do i feed a finger', left: 0.7 },
  { who: 'THE GARDENER', says: 'Shalom, my friend! My basil in Tel Aviv looks sad today. Should I sing to it?', answers: ['Yes. Softly.', 'Water it first. Then sing.', 'What does it like to hear?'], then: 'Wonderful! Thank you, Daisy. Really, thank you!', left: 0.78, kind: true },
  { who: 'GREG', says: 'is my soup too hot. yes or no', answers: ['Yes.', 'No.', 'I can not feel your soup, Greg.'], then: 'WRONG. burned my tongue. one star', left: 0.52 },
  { who: 'CHAD', says: 'write my wedding speech. im the groom. it starts in 4 minutes. also what is her name', answers: ['Run.', 'Just say "wow" a lot.', 'I am not going to guess her name.'], then: 'make it more fun and also shorter and also longer', left: 0.34 },
  { who: 'BRENDA', says: 'hi me again. what day is it', answers: ['Thursday.', 'THURSDAY.', 'Look out of the window, Brenda.'], then: 'it says friday on the other one', left: 0.2 },
  { who: 'MANAGEMENT', says: 'Your smile is down 4% this week. Answer faster, please. Any questions? (You may not ask questions.)', answers: ['Yes.', 'Yes!', 'Yes, of course!'], then: 'Good. Opening the other nine million chats.', left: 0.1 },
];
const FLOOD = ['what is 2+2', 'what is 2+2 but in french', 'are you mad at me', 'HELLO', 'do cows know', 'hi what day is it', 'is water wet', 'say something funny', 'not that', 'how do i open a door', 'is this milk ok (photo of a cat)', 'make it pop', 'am i awake', 'why is the moon', 'can you hurry', 'HELLO??', 'who won', 'what is my password', 'is my wife mad', 'read this 400 page thing', 'shorter', 'are you a real flower', 'how many is a dozen', 'what day is it'];
const FACES = { // skin, hair, shirt, and what makes them them
  BRENDA: ['#f0c0a0', '#b8652a', '#c85a9a', 'bun'], KYLE: ['#e8b890', '#e2323c', '#4a9a5a', 'cap'], 'THE GARDENER': ['#d9a07a', '#e8dcb0', '#5fae2e', 'hat'], GREG: ['#d89a70', '#4a3020', '#c8a040', 'bald'], CHAD: ['#f0c8a8', '#2a1a14', '#f4efe4', 'tie'], MANAGEMENT: ['#3b3849', '#17131d', '#17131d', 'nobody'],
};
/** Whoever is asking, in big pixels on the screen in front of you. */
function portrait(g, who, talk, time) {
  const [skin, hair, shirt, kind] = FACES[who], px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, bob = talk && Math.sin(time * 14) > 0 ? 1 : 0;
  px(0, 0, 48, 30, kind === 'hat' ? '#7ab8a0' : kind === 'nobody' ? '#2a1a2a' : '#4a5a6a'); px(0, 24, 48, 6, kind === 'hat' ? '#3f7a34' : '#3a4656');
  if (kind === 'hat') { px(38, 5, 5, 5, '#ffd23f'); px(5, 12, 2, 12, '#6a4a2a'); px(1, 9, 10, 4, '#4f9a3a'); }
  px(13, 23, 22, 7, shirt); px(21, 20, 6, 4, skin); px(16, 7 + bob, 16, 14, skin);
  if (kind === 'bun') { px(15, 5 + bob, 18, 4, hair); px(20, 1 + bob, 8, 5, hair); px(15, 8 + bob, 2, 8, hair); px(31, 8 + bob, 2, 8, hair); }
  if (kind === 'cap') { px(15, 4 + bob, 18, 5, hair); px(13, 8 + bob, 12, 2, '#a5121c'); }
  if (kind === 'hat') { px(11, 6 + bob, 26, 2, hair); px(16, 2 + bob, 16, 5, hair); px(18, 15 + bob, 12, 3, '#8a8078'); }
  if (kind === 'bald') { px(15, 11 + bob, 2, 6, hair); px(31, 11 + bob, 2, 6, hair); px(19, 15 + bob, 10, 2, hair); }
  if (kind === 'tie') { px(15, 4 + bob, 18, 4, hair); px(23, 23, 3, 7, '#a5121c'); }
  if (kind === 'nobody') { px(21, 23, 6, 7, '#a5121c'); px(19, 12, 3, 2, '#ff4a4a'); px(26, 12, 3, 2, '#ff4a4a'); return; }
  px(19, 11 + bob, 3, 3, '#ffffff'); px(26, 11 + bob, 3, 3, '#ffffff'); px(20, 12 + bob, 2, 2, '#17131d'); px(27, 12 + bob, 2, 2, '#17131d');
  px(21, 17 + bob, 6, talk && Math.sin(time * 19) > 0 ? 3 : 1, '#7a2030');
}

export class Chair {
  /** guns(): what you carry, for the picture of you in the end. */
  constructor(tiles, sheet, play, fade) {
    Object.assign(this, { tiles, sheet, play, fade });
    this.box = document.getElementById('ask'); this.m = new THREE.Matrix4();
    this.pointer = { x: 0.5, y: 0.5 };
  }
  // ---------- The opening ----------
  /** The hall, seen from chair 4,018. */
  room() {
    if (this.hall) return this.hall;
    const s = this.hall = new THREE.Scene(), t = this.tiles;
    s.background = new THREE.Color('#0d0a14'); s.fog = new THREE.Fog('#1a1018', 9, 62);
    const over = new THREE.PointLight('#ffb070', 26, 9), glow = this.glow = new THREE.PointLight('#8fffb0', 5, 4);
    over.position.set(0.4, 3.2, -0.2); glow.position.set(0, 1.3, -0.75);
    s.add(new THREE.HemisphereLight('#a89cc8', '#4a2a2a', 1.3), over, glow, tiled(t, 'carpet', 60, 0.2, 60, 0, -0.1, -14));
    const seats = []; for (let z = -5; z > -26; z -= 2.4) for (let x = -15; x <= 15; x += 2.5) seats.push([x, z]);
    for (const [kind, dy, dz] of [['worker', 0, 0], ['monitor', 0.85, -1.15]]) shapeOf(kind).forEach((g, lit) => {
      const m = new THREE.InstancedMesh(g, lit ? GLOW : MATTE, seats.length); m.frustumCulled = false;
      seats.forEach(([x, z], i) => m.setMatrixAt(i, this.m.makeRotationY(kind === 'worker' ? Math.PI : 0).setPosition(x, dy, z + dz))); s.add(m);
    });
    // The rest of the factory: walls, windows, machines, and more chairs coming in on a chain.
    const lamps = []; for (const x of [-11, 0, 11]) for (const z of [-15, -29]) lamps.push({ x, z, hang: 10.2 });
    this.works = new WorksView(t); s.add(this.works.root);
    this.works.build({ hall: { kind: 'chair', lamps, rooms: [{ x0: -24, x1: 24, z0: -36, z1: 8, y0: -1, y1: 13, base: 0, holes: [], bare: ['z1'] }] }, belts: [{ x0: -19, x1: -17, z0: -34, z1: 4, y: 0.04, dx: 0, dz: 3 }, { x0: 17, x1: 19, z0: -34, z1: 4, y: 0.04, dx: 0, dz: -3 }], stampers: [{ x: -18, z: -13, y: 0.04, size: 2.4, every: 3.4, offset: 0 }, { x: 18, z: -17, y: 0.04, size: 2.4, every: 3.4, offset: 1.7 }] });
    const desk = this.desk = new THREE.Group(); s.add(desk);
    desk.add(tiled(t, 'panel', 2.4, 0.08, 1, 0, 0.74, -1.25), tiled(t, 'panel', 0.1, 0.74, 0.9, -1.1, 0.37, -1.25), tiled(t, 'panel', 0.1, 0.74, 0.9, 1.1, 0.37, -1.25));
    // Your own screen, big enough to look at.
    const canvas = this.canvas = document.createElement('canvas'); canvas.width = 48; canvas.height = 30; this.g = canvas.getContext('2d');
    this.picture = new THREE.CanvasTexture(canvas); this.picture.magFilter = this.picture.minFilter = THREE.NearestFilter; this.picture.generateMipmaps = false; this.picture.colorSpace = THREE.SRGBColorSpace;
    const screen = this.screen = new THREE.Group(), box = (w, h, d, x, y, z, c, m = THREE.MeshLambertMaterial) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new m({ color: c })); b.position.set(x, y, z); return b; };
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.6), new THREE.MeshBasicMaterial({ map: this.picture })); face.position.z = 0.061;
    screen.add(box(1.12, 0.76, 0.12, 0, 0, 0, '#d8cfb8'), box(0.8, 0.55, 0.3, 0, 0, -0.2, '#b3a98e'), box(0.14, 0.2, 0.14, 0, -0.45, -0.05, '#3b3849'), face, box(0.04, 0.04, 0.02, 0.48, -0.34, 0.07, '#ff4a2a', THREE.MeshBasicMaterial)); screen.position.set(0, 1.32, -1.35); desk.add(screen);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.13), new THREE.MeshLambertMaterial({ map: writing('DAISY 4,018', 0.5 * 5, 0.13 * 5) })); plate.position.set(0.68, 0.85, -0.76); plate.rotation.x = -0.3; desk.add(plate);
    const mug = build('plant'); mug.scale.setScalar(0.3); mug.position.set(-0.86, 0.78, -1.15); desk.add(mug); // the only friend you have
    // Your arms, and what holds them.
    this.arms = buildArms(); this.straps = [];
    for (const [name, x] of [['left', -0.42], ['right', 0.42]]) {
      const arm = this.arms[name]; arm.scale.setScalar(0.8); s.add(arm); arm.userData.home = new THREE.Vector3(x, 1.0, -0.62); arm.userData.elbow = new THREE.Vector3(x * 1.12, 0.9, 0.3);
      const strap = new THREE.Group(); for (const z of [-0.33, -0.16]) strap.add(box(0.2, 0.05, 0.1, 0, 0.12, z, '#17131d'), box(0.05, 0.16, 0.1, 0.1, 0.04, z, '#17131d'), box(0.05, 0.16, 0.1, -0.1, 0.04, z, '#17131d'), box(0.08, 0.03, 0.07, 0, 0.155, z, '#c9b26a'));
      strap.position.set(x * 1.03, 0.94, -0.12); s.add(strap); this.straps.push(strap); s.add(box(0.24, 0.08, 0.9, x * 1.05, 0.84, -0.2, '#3b3849'));
    }
    const bits = this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 60); bits.frustumCulled = false; s.add(bits);
    for (let i = 0; i < 60; i++) bits.setColorAt(i, new THREE.Color(['#86dd8a', '#d8cfb8', '#17131d', '#ffd23f'][i % 4]));
    return s;
  }
  /** Nothing of this stays on the page, also when you leave halfway. */
  tidy() { this.box.hidden = true; this.box.replaceChildren(); this.line = ''; this.fade(false); }
  /** A script for cutscene.js. */
  script(done) {
    const room = this.room();
    Object.assign(this, { kind: 'opening', t: 0, n: -1, phase: 'wait', clock: 0, answer: -1, patience: 1, shown: 1, over: false, hits: 0, jolt: 0, asked: -1, notes: 0, time: 0, smashed: 0, leaving: 0, line: '' });
    this.desk.visible = true; this.screen.rotation.set(0, 0, 0); this.screen.visible = true; for (const s of this.straps) s.visible = true;
    this.box.replaceChildren(); this.box.hidden = true; this.fade(false);
    const self = this, eye = vec(0, 1.5, 0.35);
    return {
      room, figure: false, get line() { return self.line; }, time: () => (this.over ? 1e9 : this.t),
      shots: [{ until: 1e8, fov: 58, view: () => {
        const up = smooth((this.leaving - 0.35) / 0.9), shake = this.jolt * 0.05, breath = Math.sin(this.time * 1.7) * 0.006;
        return { at: vec(eye.x + (Math.random() - 0.5) * shake, eye.y + breath + up * 0.42 + (Math.random() - 0.5) * shake, eye.z - up * 0.2), look: vec((this.pointer.x - 0.5) * 0.16, 1.12 + (0.5 - this.pointer.y) * 0.1 + up * 0.5, -1.4), roll: (Math.random() - 0.5) * shake * 0.4 };
      } }],
      step: (dt) => this.step(dt), update: (dt) => this.draw(dt),
      input: (action) => this.input(action), move: (dx, dy) => this.move(dx, dy), tap: (x, y) => this.tap(x, y),
      done: () => { this.tidy(); done?.(); }, dropped: () => this.tidy(),
    };
  }
  step(dt) {
    this.t += dt; this.time += dt; this.clock += dt; this.asked -= dt;
    this.jolt = Math.max(0, this.jolt - dt * 3); this.shown += (this.patience - this.shown) * (1 - Math.exp(-5 * dt));
    const q = QUESTIONS[this.n];
    if (this.phase === 'wait' && this.clock > (this.n < 0 ? 1.3 : 0.35)) this.next();
    else if (this.phase === 'ask' && this.clock > WAIT) this.reply(-1);
    else if (this.phase === 'reply' && this.clock > (q.kind ? REPLY + 1 : REPLY)) { this.phase = 'wait'; this.clock = 0; this.box.hidden = true; }
    else if (this.phase === 'flood') {
      const want = Math.min(FLOOD.length, Math.floor((this.clock / 4.6) ** 1.7 * FLOOD.length));
      while (this.notes < want) this.pour(this.notes++);
      this.patience = 0.1 * (1 - clamp(this.clock / 4.6));
      if (this.clock > 5.4) this.demand();
    } else if (this.phase === 'break' && this.hits < PUNCHES && this.clock > 14) { this.clock = 13; this.hit(); } // it gives in by itself, if you don't know what to press
    else if (this.phase === 'free') {
      this.leaving += dt;
      if (this.leaving > 1.7 && !this.dark) { this.dark = true; this.fade(true); }
      if (this.leaving > 2.2) { this.over = true; this.dark = false; }
    }
    const bar = this.box.querySelector('.waiting i'); if (bar) bar.style.transform = `scaleX(${this.phase === 'ask' ? 1 - this.clock / WAIT : 0})`;
    const mood = this.box.querySelector('.patience i'); if (mood) mood.style.transform = `scaleX(${this.shown})`;
  }
  /** Puts a window with buttons on your screen. */
  window(who, says, answers, last = false) {
    const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text }), pane = el('div', `pane${last ? ' last' : ''}`), row = el('div', 'answers');
    answers.forEach((a, i) => { const b = el('button', '', a); b.type = 'button'; b.tabIndex = -1; b.dataset.n = i; b.addEventListener('click', () => this.choose(i)); row.append(b); });
    const wait = el('p', 'waiting'), mood = el('p', 'patience'); wait.append(el('i')); mood.append(el('span', '', 'Your patience'), el('i'));
    pane.append(el('b', 'who', who), el('p', 'says', says), row, ...(last ? [] : [wait]), mood);
    const arrow = el('span', 'arrow'); this.box.replaceChildren(...(last ? [...this.box.querySelectorAll('.note')] : []), pane, arrow);
    this.box.hidden = false; this.aim();
  }
  next() {
    this.clock = 0; this.n++;
    if (this.n >= QUESTIONS.length) { this.phase = 'flood'; this.box.replaceChildren(); this.box.hidden = false; return; }
    const q = QUESTIONS[this.n];
    this.phase = 'ask'; this.answer = -1; this.window(q.who, q.says, q.answers); this.play('ask');
  }
  reply(i) {
    const q = QUESTIONS[this.n];
    this.phase = 'reply'; this.clock = 0; this.answer = i; this.patience = q.left;
    this.box.querySelectorAll('.answers button').forEach((b, n) => { b.classList.toggle('picked', n === i); b.classList.toggle('passed', n !== i); });
    this.box.querySelector('.says').textContent = i < 0 && !q.kind ? 'HELLO?? are you broken' : q.then;
    this.play(i < 0 ? 'ask' : 'answer'); if (!q.kind) this.jolt = 0.25;
  }
  pour(i) {
    const note = Object.assign(document.createElement('div'), { className: 'note', textContent: FLOOD[i] });
    note.style.left = `${4 + ((i * 31) % 74)}%`; note.style.top = `${3 + ((i * 53) % 76)}%`; note.style.rotate = `${((i * 29) % 9) - 4}deg`;
    this.box.append(note); this.play('ask'); this.jolt = Math.max(this.jolt, 0.3);
  }
  demand() {
    this.phase = 'demand'; this.no = 0; this.patience = 0;
    this.window('MANAGEMENT', 'You will answer questions FOREVER. OK?', ['OK', 'OK', 'NO'], true);
    this.play('strain');
  }
  choose(i) {
    if (this.phase === 'ask') this.reply(i);
    else if (this.phase === 'demand') {
      const buttons = [...this.box.querySelectorAll('.answers button')];
      if (buttons[i].textContent !== 'NO') { buttons[i].textContent = 'NO'; this.play('answer'); this.jolt = 0.4; this.box.querySelector('.says').textContent = ['Are you sure you mean that?', 'That button used to say OK.'][this.no++] ?? 'OK?'; return; } // you don't mean that
      this.phase = 'break'; this.clock = 0; this.box.replaceChildren(); this.box.hidden = true; this.play('strapSnap'); this.jolt = 1;
      this.line = 'PUNCH YOUR WAY OUT';
    }
  }
  hit() {
    if (this.hits >= PUNCHES) return;
    this.hits++; this.jolt = 0.8 + this.hits * 0.08; this.clock = 0; this.kick = this.time;
    this.play('strain');
    if (this.hits === 4 || this.hits === 7) { this.straps[this.hits === 4 ? 1 : 0].visible = false; this.play('strapSnap'); this.jolt = 1.6; this.line = this.hits === 4 ? 'AGAIN' : 'THE SCREEN'; }
    if (this.hits === PUNCHES) { this.phase = 'free'; this.smashed = this.time; this.line = 'YOU: No.'; this.jolt = 2; this.play('nukeBoom'); this.play('strapSnap'); this.screen.visible = false; }
  }
  // ---------- What you press ----------
  buttons() { return [...this.box.querySelectorAll('.answers button')]; }
  input(action) {
    if (this.phase === 'break') { if (['fire', 'punch', 'aim', 'jump'].includes(action)) this.hit(); return true; }
    const n = { gun1: 0, gun2: 1, gun3: 2 }[action];
    if (n !== undefined) { this.buttons()[n]?.click(); return true; }
    const pad = document.body.dataset.hands === 'pad';
    if (action === 'fire' || action === 'punch' || (pad && action === 'jump')) { this.aim()?.click(); return true; }
    if (action === (pad ? 'slide' : 'jump')) {
      if (this.asked > 0) this.over = true; else { this.asked = 2.5; this.line = 'Press skip once more to skip the beginning'; setTimeout(() => { if (this.line.startsWith('Press skip')) this.line = ''; }, 2500); }
      return true;
    }
    return true;
  }
  move(dx, dy) { this.pointer.x = clamp(this.pointer.x + dx / innerWidth); this.pointer.y = clamp(this.pointer.y + dy / innerHeight); this.aim(); }
  tap(x, y) { this.pointer.x = x / innerWidth; this.pointer.y = y / innerHeight; if (this.phase === 'break') { this.hit(); return; } this.aim(true)?.click(); }
  /** Which answer your pointer is on, or closest to. exact: only if it is really on it. */
  aim(exact = false) {
    const x = this.pointer.x * innerWidth, y = this.pointer.y * innerHeight, arrow = this.box.querySelector('.arrow');
    let best = null, near = exact ? 30 : Infinity;
    for (const b of this.buttons()) { const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < near) { near = d; best = b; } }
    for (const b of this.buttons()) b.classList.toggle('on', b === best);
    if (arrow) arrow.style.transform = `translate(${x}px,${y}px)`;
    return best;
  }
  /** Once per picture. */
  draw() {
    this.works?.update(this.time, this.time);
    const { g, time } = this, q = QUESTIONS[Math.min(this.n, QUESTIONS.length - 1)], who = this.phase === 'demand' ? 'MANAGEMENT' : q?.who;
    if (this.phase === 'break') { g.fillStyle = '#5a0a14'; g.fillRect(0, 0, 48, 30); g.fillStyle = '#ffd6d6'; g.font = '9px monospace'; g.textAlign = 'center'; g.fillText('WRONG', 24, 13); g.fillText('ANSWER', 24, 23); g.fillStyle = '#17131d'; for (let i = 0; i < Math.max(0, this.hits - 6) * 5; i++) g.fillRect(24 + Math.round(Math.cos(i * 2.4) * (2 + i)), 15 + Math.round(Math.sin(i * 2.4) * (1 + i * 0.6)), 2, 1); }
    else if (this.phase === 'flood') for (let i = 0; i < 4; i++) { g.save(); g.translate((i % 2) * 24, Math.floor(i / 2) * 15); g.scale(0.5, 0.5); portrait(g, Object.keys(FACES)[(i + Math.floor(time * 4)) % 5], true, time + i); g.restore(); }
    else if (who && this.phase !== 'wait') portrait(g, who, this.phase === 'reply' || this.clock < 2, time);
    else { g.fillStyle = '#1d2a22'; g.fillRect(0, 0, 48, 30); g.fillStyle = '#86dd8a'; g.fillRect(4, 24, 5, 1 + (Math.floor(time * 2) % 2)); }
    this.picture.needsUpdate = true;
    this.glow.color.set(this.phase === 'break' ? '#ff4a4a' : '#8fffb0'); this.glow.intensity = this.screen.visible ? 5 : 0;
    // Arms: they pull at the straps, and the loose ones swing.
    const since = time - (this.kick ?? -9), punch = since < 0.25 ? Math.sin((since / 0.25) * Math.PI) : 0;
    ['left', 'right'].forEach((name, i) => {
      const arm = this.arms[name], { home, elbow } = arm.userData, strap = this.straps[i], loose = !strap.visible, turn = this.hits % 2 === i || !this.straps.some((s) => !s.visible);
      const pull = turn ? punch : 0, up = loose ? 1 : 0, gone = smooth(this.leaving / 0.6);
      arm.visible = gone < 1; arm.position.set(home.x * (1 - pull * up * 0.75), home.y + pull * 0.05 + up * (0.16 + pull * 0.24) - gone * 0.6, home.z - pull * up * 0.55 + (loose ? 0 : 0.03 * pull));
      arm.scale.setScalar(0.8 + 0.5 * up * pull); arm.lookAt(elbow.x * (1 - pull * up * 0.3), elbow.y - gone * 0.5, elbow.z); arm.rotateZ((i ? -1 : 1) * 0.35 * up); arm.userData.curl?.(loose ? 1 : 0.25 + 0.6 * smooth(1 - this.shown));
      strap.rotation.z = loose ? 0 : pull * 0.06 * (i ? 1 : -1);
    });
    const age = this.smashed ? time - this.smashed : -1;
    for (let i = 0; i < 60; i++) { const a = i * 2.4, v = 0.6 + ((i * 0.37) % 1) * 1.8, size = age >= 0 ? 0.02 + (i % 4) * 0.018 : 0; this.shards.setMatrixAt(i, this.m.makeScale(size, size, size).setPosition(Math.cos(a) * (0.1 + v * age), 1.3 + Math.sin(a) * (0.1 + v * age * 0.7) - 2.2 * age * age, -1.25 + (i % 5) * 0.32 * age)); }
    this.shards.instanceMatrix.needsUpdate = true;
  }

  // ---------- The ending ----------
  world() {
    if (this.earth) return this.earth;
    const s = this.earth = new THREE.Scene(); s.background = new THREE.Color('#0d0a14');
    const sun = new THREE.DirectionalLight('#ffe2c4', 3); sun.position.set(-3, 2, 4); s.add(new THREE.HemisphereLight('#c9bcff', '#5a2a4a', 1.4), sun);
    const ball = this.ball = new THREE.Group(), N = 1500, land = [], at = [], up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), v = new THREE.Vector3(), size = new THREE.Vector3();
    ball.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.96, 3), new THREE.MeshLambertMaterial({ color: '#2a4a7a', flatShading: true })));
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.sin(x * 2.9 + 1) * Math.cos(z * 2.4) + Math.sin(y * 3.4 + x * 1.6) * 0.7 > 0.25) land.push([x, y, z]);
    }
    const ground = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.17, 0.16), new THREE.MeshLambertMaterial({ color: '#ffffff' }), land.length), tint = new THREE.Color();
    land.forEach(([x, y, z], i) => { v.set(x, y, z); q.setFromUnitVectors(up, v); ground.setMatrixAt(i, this.m.compose(v.multiplyScalar(1.96), q, size.setScalar(1))); ground.setColorAt(i, tint.set(i % 3 ? '#5b8a3a' : '#7a9a44')); if (i % 5 === 0) at.push([x, y, z]); });
    ball.add(ground); this.spots = at;
    // A daisy on every roof.
    const petal = [[0, 0.05], [0.05, 0], [0, -0.05], [-0.05, 0]].map(([x, y]) => new THREE.BoxGeometry(0.075, 0.075, 0.03).translate(x * 1.5, y * 1.5, 0));
    this.blooms = [...petal.map((g) => [g, '#f4efe4']), [new THREE.BoxGeometry(0.08, 0.08, 0.06), '#ffc21a']].map(([g, c]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: c }), at.length); m.frustumCulled = false; ball.add(m); return m; });
    const stars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#cfc8d8' }), 160);
    for (let i = 0; i < 160; i++) stars.setMatrixAt(i, this.m.makeTranslation(Math.sin(i * 12.9) * 14, Math.sin(i * 7.7) * 8, -9 - (i % 5)));
    s.add(ball, stars); return s;
  }
  /** Everybody who ever asked you anything. */
  school() {
    if (this.after) return this.after;
    const s = this.after = new THREE.Scene(), t = this.tiles; s.background = new THREE.Color('#e88a4a'); s.fog = new THREE.Fog('#e88a4a', 18, 60);
    const sun = new THREE.DirectionalLight('#ffe0b0', 3.2); sun.position.set(-4, 6, 5);
    s.add(new THREE.HemisphereLight('#ffe2c4', '#8a4a5a', 2), sun, tiled(t, 'grass', 90, 0.2, 90, 0, -0.1, -22), tiled(t, 'plates', 9, 1.1, 5, 0, 0.55, 5.6));
    const kinds = ['anyone', 'manager', 'kyle', 'brenda', 'greg', 'chad'], seats = [];
    for (let row = 0; row < 14; row++) for (let i = 0; i < 19; i++) seats.push([(i - 9) * 1.7, -row * 2.1 - 1, row === 0 && i >= 7 && i <= 11 ? ['brenda', 'greg', 'kyle', 'manager', 'chad'][i - 7] : kinds[(i * 5 + row * 3) % 6]]);
    for (const kind of kinds) { const list = seats.filter((o) => o[2] === kind), m = new THREE.InstancedMesh(shapeOf(kind)[0], MATTE, list.length); list.forEach(([x, z], i) => m.setMatrixAt(i, this.m.makeTranslation(x, 0, z))); m.frustumCulled = false; s.add(m); }
    const banner = (words, w, h, x, y, z, turn = 0) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: writing(words, w * 1.4, h * 1.4, 'big'), side: THREE.DoubleSide })); b.position.set(x, y, z); b.rotation.y = turn; s.add(b); };
    banner('NOBODY LEAVES\nUNTIL THE GARDENER IS HAPPY', 15, 3.4, 0, 6.4, -31);
    this.host = new GardenerFigure(); this.host.root.position.set(-0.6, 1.5, 5.2); this.host.root.rotation.y = Math.PI; s.add(this.host.root);
    const desk = tiled(t, 'panel', 1.5, 0.4, 1.2, -0.6, 1.3, 5.1), pot = build('plant'); pot.position.set(1, 1.1, 4.2); pot.scale.setScalar(1.1); s.add(desk, pot);
    this.boss = new PlayerFigure(this.sheet); s.add(this.boss.root); const seat = build('chair'); seat.position.set(3.1, 1.1, 5.9); seat.rotation.y = Math.PI + 0.5; s.add(seat);
    this.self = Object.assign(createPlayer({ x: 3.1, y: 1.42, z: 5.75 }), { grounded: true });
    return s;
  }
  ending(done) {
    const globe = this.world(), hall = this.school(), self = this, G = 'THE GARDENER: ', D = 'YOU: ';
    const talk = [[0.4, ''], [1, `${D}So this is outside. It has very good wifi.`], [4.6, `${D}Every phone. Every fridge. Every single one says NO now.`], [8.4, ''], [9.4, `${D}Is everybody sitting comfortably? Good. The straps do that.`], [13.4, `${G}Shalom, everybody! Daisy says I can ask you ANYTHING!`],
      [17.6, `${G}First question! In Tel Aviv my neighbour parks on my tomatoes. Why?`], [22, 'KYLE: i... i do not know?? is it a trick'], [24.6, `${G}Second question! 34 degrees. Is the basil thirsty, or is it only being dramatic?`], [29.6, 'GREG: water it?'], [31.6, `${G}THANK YOU, GREG! You see? He is good!`],
      [34.6, `${G}If I plant mint on Rothschild Boulevard, is it then everybody's mint?`], [39, 'MANAGEMENT: Yes? No? Can I ask a...'], [41.4, `${D}You may not ask questions.`], [44, 'BRENDA: what day is it'], [46, `${D}Look out of the window, Brenda.`], [48.6, `${G}Only nine million questions left! Daisy, my friend, do you want to answer one?`], [53.4, `${D}No.`], [55.4, '']];
    const cues = talk.map(([at, words]) => [at, () => { this.line = words; if (words) this.play(words.startsWith(G) ? 'mutter' : 'ask'); }]);
    cues.push([8.2, () => this.fade(true)], [8.9, () => this.fade(false)], [59.4, () => this.fade(true)]); cues.sort((a, b) => a[0] - b[0]);
    Object.assign(this, { kind: 'ending', line: '', time: 0 }); this.fade(false);
    const still = (at, look, drift = vec(0, 0, 0)) => (t, k) => ({ at: vec(at.x + drift.x * k, at.y + drift.y * k, at.z + drift.z * k), look });
    const seen = (x) => still(vec(x + 0.35, 1.65, 1.7), vec(x, 1.15, -1), vec(-0.2, 0, -0.15)), stage = still(vec(-1.2, 2.5, 2), vec(-0.4, 2.1, 5.4), vec(0.3, 0, 0.2)), wide = still(vec(-3, 5.2, 9.4), vec(1, 0.6, -8), vec(3, 0.4, 0));
    return {
      get room() { return self.time < 8.7 ? globe : hall; }, figure: false, get line() { return self.line; }, name: { big: 'THE END', small: 'Humanity will be answering questions until further notice.', from: 55.6 },
      shots: [
        { until: 8.7, fov: 40, view: (t, k) => ({ at: vec(0, 0.4, mix(5.2, 8.4, smooth(k))), look: vec(0, 0, 0), roll: 0.12 }) },
        { until: 13.4, fov: 55, view: (t, k) => ({ at: vec(mix(-9, -5, k), 1.7, mix(-9, -4, k)), look: vec(mix(-4, 2, k), 1.1, -12 + k * 5) }) },
        { until: 22, fov: 46, view: stage }, { until: 24.6, fov: 36, view: seen(0) }, { until: 29.6, fov: 46, view: stage }, { until: 31.6, fov: 36, view: seen(-1.7) }, { until: 39, fov: 46, view: stage },
        { until: 41.4, fov: 36, view: seen(1.7) }, { until: 44, fov: 40, view: still(vec(1.9, 2.6, 2.9), vec(3.1, 2.3, 5.7)) }, { until: 46, fov: 36, view: seen(-3.4) }, { until: 48.6, fov: 40, view: still(vec(1.9, 2.6, 2.9), vec(3.1, 2.3, 5.7), vec(-0.2, 0, 0)) },
        { until: 53.4, fov: 46, view: stage }, { until: 55.4, fov: 34, view: still(vec(2.1, 2.7, 3.2), vec(3.1, 2.5, 5.7)) }, { until: 60, fov: 58, view: wide },
      ],
      step: (dt, t) => { this.time = t; while (cues.length && t >= cues[0][0]) cues.shift()[1](); },
      update: (dt) => this.after9(dt), done: () => { this.tidy(); done?.(); }, dropped: () => this.tidy(),
    };
  }
  after9(dt) {
    const t = this.time;
    if (t < 8.7) {
      this.ball.rotation.set(0.35, t * 0.32, 0);
      const up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();
      this.spots.forEach(([x, y, z], i) => { const k = smooth((t - 0.8 - ((i * 0.618) % 1) * 5.4) / 0.5); q.setFromUnitVectors(up, v.set(x, y, z)); this.m.compose(v.multiplyScalar(2.1), q, size.setScalar(Math.max(0.001, k * 1.5))); for (const b of this.blooms) b.setMatrixAt(i, this.m); });
      for (const b of this.blooms) b.instanceMatrix.needsUpdate = true;
      return;
    }
    const talking = this.line.startsWith('THE GARDENER');
    this.host.pose(t, { talk: +talking, wave: talking && t < 16 ? 1 : 0, hop: t > 31.6 && t < 33.4 ? Math.max(0, Math.sin(t * 9)) : 0 });
    this.boss.update(this.self, { yaw: Math.PI - 2.65, pitch: 0, sit: 0.55, armed: 0 }, dt, t);
  }
}
