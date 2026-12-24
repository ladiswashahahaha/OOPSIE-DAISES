// The parts of the display that are pictures instead of words: the guns you carry and their rounds, the way
// the corners lag behind when you turn, and the poster in the menu.
import * as THREE from 'three';
import { buildEnemy, poseEnemy } from './enemymodels.js';
import { repaint } from './cosmetics.js';

const ROW = 32; // height of one gun in the sheet, in pixels
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** Cuts one gun out of the sheet, without the empty space around it. scale: screen pixels per pixel. */
export function drawGun(sheet, row, canvas, scale = 0, tint = null) {
  let x0 = sheet.width, x1 = -1, y0 = ROW, y1 = -1;
  for (let y = 0; y < ROW; y++) for (let x = 0; x < sheet.width; x++) if (sheet.data[((row * ROW + y) * sheet.width + x) * 4 + 3] > 0) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  canvas.width = Math.max(1, x1 - x0 + 1); canvas.height = Math.max(1, y1 - y0 + 1);
  if (x1 >= 0) canvas.getContext('2d').putImageData(sheet, -x0, -row * ROW - y0, x0, row * ROW + y0, canvas.width, canvas.height);
  if (tint && x1 >= 0) {
    const c = canvas.getContext('2d'), picture = c.getImageData(0, 0, canvas.width, canvas.height), { data } = picture;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) data.set(repaint(tint, data[i], data[i + 1], data[i + 2]), i);
    c.putImageData(picture, 0, 0);
  }
  if (scale) { canvas.style.width = `${canvas.width * scale}px`; canvas.style.height = `${canvas.height * scale}px`; }
}

/** Bottom right: the gun in your hands, one mark for every round in it, and the others you carry. */
export class GunPanel {
  constructor(sheet, $) {
    Object.assign(this, { sheet, $ });
    this.shown = {};
    this.slots = [];
    this.punch = el('li');
    $('guns').append(this.punch);
  }
  /** keys: what to press for each gun, and for the punch. Call it when either changes. */
  carry(guns, keys, punchKey, fist) {
    this.slots = guns.map((g, i) => {
      const li = el('li', '', keys[i]), canvas = el('canvas');
      drawGun(this.sheet, g.row ?? g.slot ?? i, canvas, 0, g.tint);
      li.append(canvas); li.dataset.gun = g.id; li.setAttribute('aria-label', g.name);
      return li;
    });
    const hand = el('canvas'); drawGun(this.sheet, fist.row, hand);
    this.punch.replaceChildren(punchKey, hand); this.punch.setAttribute('aria-label', fist.name);
    this.$('guns').replaceChildren(...this.slots, this.punch);
    this.shown = {};
  }
  /** Only touches the page when something changed. */
  show(id, value, apply) { if (this.shown[id] !== value) { this.shown[id] = value; apply(value); } }
  /** reload: how far along it is, 0 to 1, or null when you aren't reloading. */
  update(guns, gun, ammo, reload) {
    const { $ } = this, g = guns[gun], left = Math.floor(ammo), clip = $('clip');
    this.show('gun', `${gun} ${g.name}`, () => {
      drawGun(this.sheet, g.row ?? gun, $('gunpicture'), 2, g.tint);
      $('gunname').textContent = g.name;
      clip.classList.toggle('air', !!g.air);
      for (const li of this.slots) li.classList.toggle('on', li.dataset.gun === g.id);
    });
    this.show('all', g.clip, (v) => clip.style.setProperty('--all', v));
    const slow = (g.nuke || g.passive) && !left; // so slow that you want to know how far along it is
    this.show('rounds', reload !== null ? 'RELOADING' : slow ? `${Math.floor(ammo * 100)}%` : `${left}/${g.clip}`, (v) => {
      const [now, all] = v.split('/'), box = $('rounds');
      box.replaceChildren(now, ...(all ? [el('small', '', `/${all}`)] : []));
      box.className = reload !== null ? 'busy' : slow || now <= all / 4 ? 'low' : '';
      clip.classList.toggle('busy', reload !== null);
    });
    // Rounds go one by one; charges and reloads fill up smoothly.
    this.show('now', Math.round((reload ?? (g.air || g.passive ? ammo : left) / g.clip) * 200) / 200, (v) => clip.style.setProperty('--now', v));
  }
}

/** The corners of the display hang a little loose: they trail behind when you turn, fall or land. */
export class Sway {
  constructor(...parts) { this.parts = parts; this.x = this.y = 0; this.still = matchMedia('(prefers-reduced-motion: reduce)'); this.last = null; this.drawn = ''; }
  update(yaw, pitch, vy, dt) {
    const from = this.last ?? { yaw, pitch }, per = dt > 0 ? 1 / dt : 0, most = (v, m) => Math.max(-m, Math.min(m, v)), ease = 1 - Math.exp(-11 * dt);
    this.last = { yaw, pitch };
    if (this.still.matches) return;
    this.x += (most((yaw - from.yaw) * per * 5, 20) - this.x) * ease;
    this.y += (most((pitch - from.pitch) * per * -5 + vy * 0.45, 14) - this.y) * ease;
    const now = `${this.x.toFixed(1)}px ${this.y.toFixed(1)}px`;
    if (now === this.drawn) return;
    this.drawn = now;
    for (const p of this.parts) p.style.translate = now;
  }
}

/** The picture on the waves button: everything that is coming for you, black against the old red sun. */
export class Poster {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
    this.camera.position.set(0, 0.7, 10.5); this.camera.lookAt(0, 1.25, 0);
    this.scene.background = sunset();
    this.scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#12080f' });
    this.crowd = [['zoomy', -1.2, 2.6], ['shieldy', 1.5, 1.4], ['shooty', -2.7, 1], ['explody', 0.35, 2.9], ['spinny', 3.4, 0.4], ['splitty', -4.3, -0.4], ['zoomy', 2.9, 2.9], ['shooty', 0.1, -1.6], ['zoomy', -3.7, 2.6], ['explody', 4.6, 1.6]].map(([kind, x, z], i) => {
      const figure = buildEnemy(kind), walk = 2.2 + (i % 3) * 0.5;
      figure.root.position.set(x, 0, z);
      this.scene.add(figure.root);
      return { figure, x, z, e: { body: { x, y: 0, z, vx: 0, vz: walk, grounded: true }, facing: 0, flash: 0, phase: i * 1.7, act: 'chase', clock: 0 } };
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), this.scene.overrideMaterial);
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
  }
  update(dt, time) {
    for (const { figure, e, x, z } of this.crowd) { poseEnemy(figure, e, dt, time); figure.root.position.set(x, figure.root.position.y, z); }
  }
}
function sunset() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), w = c.width = 172, h = c.height = 45;
  ['#5a1230', '#7d1a30', '#a8272c', '#cf4022', '#ee6a1c', '#ffa02a'].forEach((colour, i) => { g.fillStyle = colour; g.fillRect(0, i * 5, w, h); });
  g.fillStyle = '#ffd23f';
  for (let y = -19; y <= 19; y++) { const half = Math.floor(Math.sqrt(19 * 19 - y * y)); g.fillRect(104 - half, 25 + y, half * 2, 1); }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
