// Draws the special equipment: what floats around you, and the rings when something goes off.
import * as THREE from 'three';
import { buildGear } from './parts.js';
import { floatSpot, petalFade } from './gadgets.js';

const BOOMS = { // colour, how it spreads, and whether it hugs the ground
  sonic: { colours: ['#ffffff', '#4f8dff', '#1c3fd0'], rings: 3 },
  chat: { colours: ['#ffffff', '#3ddc78', '#12803f'], rings: 2 },
  quake: { colours: ['#ffe9b0', '#ff7a2a', '#8a5a34'], rings: 2, flat: true },
  needles: { colours: ['#ffffff', '#e9d9a8', '#5fae2e'], rings: 1, flat: true },
  stink: { colours: ['#f0ff9a', '#9bd02a', '#7a1f4a'], rings: 2 },
  coin: { colours: ['#ffffff', '#ffd23f', '#c88a10'], rings: 1 },
  ember: { colours: ['#ffe25a', '#ff7a2a', '#a02a10'], rings: 1, flat: true },
  pop: { colours: ['#ffffff', '#ff5fa8', '#a01860'], rings: 1 },
  pumpkin: { colours: ['#ffffff', '#ffb13d', '#f07a1a'], rings: 3 },
};
/** Speech bubbles, one dot per pixel: # edge, o green, x ink. Three of somebody typing, and one with news. */
const BUBBLE = ['.###########.', '#ooooooooooo#', '#ooooooooooo#', '#ooooooooooo#', '#ooooooooooo#', '#ooooooooooo#', '#ooooooooooo#', '.####oo#####.', '....#o#......', '....##.......'];
const INK = [[[3, 4]], [[3, 4], [6, 4]], [[3, 4], [6, 4], [9, 4]], [[6, 2], [6, 3], [6, 4], [6, 6]]];
let bubbleArt = null;
const drawBubbles = () => (bubbleArt ??= INK.map((ink, n) => {
  const w = BUBBLE[0].length, h = BUBBLE.length, data = new Uint8Array(w * h * 4), news = n === 3;
  BUBBLE.forEach((row, y) => [...row].forEach((c, x) => {
    const inked = ink.some(([a, b]) => b === y && (a === x || (!news && a + 1 === x))), rgb = c === '#' ? [14, 40, 26] : inked ? (news ? [190, 20, 30] : [14, 40, 26]) : news ? [255, 255, 255] : [61, 220, 120];
    data.set([...rgb, c === '.' ? 0 : 255], ((h - 1 - y) * w + x) * 4);
  }));
  const t = new THREE.DataTexture(data, w, h); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}));
const CROWD = 5; // the biggest group chat
const POOL = 24, LAST = 0.45, COINS = 6, FLAMES = 40;
const HOME = { mood: 'home', flash: 0 };

export class GadgetView {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const many = (id, n) => Array.from({ length: n }, () => { const g = buildGear(id); g.visible = false; this.group.add(g); return g; });
    this.bottles = many('perfume', 3); this.bees = many('bee', 3); this.petals = many('petals', 1);
    this.petals[0].userData.material.transparent = true;
    [this.chatBottle] = many('whatsapp', 1); [this.cloud] = many('cloud', 1); this.coins = many('penny', COINS);
    this.flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.7, 4).translate(0, 0.35, 0), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), FLAMES * 3);
    this.flames.frustumCulled = false; this.flames.count = 0; this.matrix = new THREE.Matrix4(); this.group.add(this.flames);
    this.bubbles = Array.from({ length: CROWD }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawBubbles()[0], alphaTest: 0.5, fog: false })); s.visible = false; scene.add(s); return s; });
    this.wire = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(CROWD * 3), 3)), new THREE.LineBasicMaterial({ color: '#3ddc78', transparent: true, depthWrite: false, fog: false }));
    this.wire.frustumCulled = false; this.wire.visible = false; scene.add(this.wire);
    const ring = new THREE.TorusGeometry(1, 0.035, 5, 28);
    this.rings = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, wait: 0, radius: 1, colours: null };
    });
    this.next = 0; this.eyes = new THREE.Vector3();
  }
  /** Rings that rush outwards. look: a name from BOOMS. */
  boom(at, radius, look) {
    const { colours, rings, flat } = BOOMS[look];
    for (let i = 0; i < rings; i++) {
      const r = this.rings[this.next]; this.next = (this.next + 1) % POOL;
      Object.assign(r, { life: LAST, wait: i * 0.07, radius: radius * (1 - i * 0.16), colours });
      r.mesh.position.set(at.x, at.y, at.z);
      if (flat) r.mesh.rotation.set(Math.PI / 2, 0, 0); else r.mesh.rotation.set(Math.PI / 2 + (i - 1) * 0.55, (i - 1) * 0.6, 0);
    }
  }
  /** has: { time, bottles: [how full], stings: [one per bee], petals: 0 to 1, mail: 0 to 1, bubbles(), ping: 1 when news just went round, cloud: 1 if there is one, tricks: see tricks.js }. at: the player's feet. pitch: how far the player looks up (or down, below 0). */
  update(dt, has, at, yaw, near = 1, pitch = 0) {
    const { time } = has;
    const put = (g, kind, n, size) => { const s = floatSpot(kind, n, time, at, yaw, near); g.position.set(s.x, s.y, s.z); g.scale.setScalar(size); };
    this.bottles.forEach((g, i) => {
      const full = has.bottles[i];
      g.visible = full !== undefined && full > 0.08;
      if (!g.visible) return;
      put(g, 'bottle', i, full >= 1 ? 0.85 : 0.3 + full * 0.35); // grows back small, then snaps to full size
      g.rotation.y = time * 1.4 + i;
      g.userData.material.userData.pulse.value = full >= 1 ? 1.2 + Math.sin(time * 5) * 0.5 : 0.2;
    });
    this.bees.forEach((g, i) => {
      g.visible = i < has.stings.length;
      if (!g.visible) return;
      put(g, 'bee', i, 0.65);
      g.rotation.set(0, yaw + Math.PI + Math.sin(time * 1.7 + i) * 0.4, Math.sin(time * 40 + i) * 0.12);
    });
    const c = this.chatBottle;
    c.visible = has.mail > 0.08;
    if (c.visible) {
      put(c, 'chat', 0, has.mail >= 1 ? 0.8 : 0.3 + has.mail * 0.3);
      c.rotation.set(0, yaw + 0.3 + Math.sin(time * 1.1) * 0.35, Math.sin(time * 2.3) * 0.08); // always shows you its label
      c.userData.material.userData.pulse.value = has.mail >= 1 ? 1.2 + Math.sin(time * 5) * 0.4 : 0.2;
    }
    this.weather(has, time, yaw, put);
    this.pocketMoney(has.tricks?.coins ?? [], has.tricks?.trail ?? [], time);
    this.gossip(has.bubbles?.() ?? [], has.ping ?? 0, time, at);
    const [p] = this.petals;
    p.visible = has.petals > 0.08;
    if (p.visible) { p.position.set(at.x, at.y + 0.35, at.z); p.rotation.set(-Math.PI / 2, 0, time * 1.6); p.scale.setScalar((has.petals >= 1 ? 5 : 1 + has.petals * 2.5) * (near < 1 ? 0.7 : 1)); p.userData.material.opacity = petalFade(pitch); }
    for (const r of this.rings) {
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      if ((r.wait -= dt) > 0) continue;
      r.life -= dt;
      const k = 1 - Math.max(0, r.life) / LAST;
      r.mesh.visible = r.life > 0;
      r.mesh.scale.setScalar(r.radius * (0.15 + 0.85 * (1 - (1 - k) ** 3)));
      r.mesh.material.color.set(r.colours[k < 0.2 ? 0 : k < 0.6 ? 1 : 2]);
      r.mesh.material.opacity = 1 - k * k;
    }
  }
  /** The cloud: over your shoulder, or raining on someone. */
  weather(has, time, yaw, put) {
    const g = this.cloud, sky = has.tricks?.sky ?? HOME;
    g.visible = !!has.cloud;
    if (!g.visible) return;
    if (sky.mood === 'home') { put(g, 'cloud', 0, 0.7); g.rotation.set(0, yaw + Math.PI + 0.3, 0); } else {
      g.position.set(sky.x, sky.y + Math.sin(time * 3) * 0.08, sky.z); g.scale.setScalar(3.4 + sky.flash * 0.7);
      g.rotation.set(0, yaw, Math.sin(time * 34) * 0.12 * sky.flash);
    }
    g.userData.material.userData.pulse.value = 1 + sky.flash * 2;
    g.userData.material.userData.flash.value = sky.flash * 0.35;
  }
  pocketMoney(coins, trail, time) {
    this.coins.forEach((g, i) => {
      const c = coins[i];
      g.visible = !!c && !(c.age > 2.1 && Math.floor(c.age * 12) % 2); // blinks before it is gone
      if (g.visible) { g.position.set(c.x, c.y, c.z); g.rotation.set(0, c.age * 11, 0.2); g.scale.setScalar(2.1); }
    });
    let n = 0;
    for (const f of trail) for (let i = 0; i < 3 && n < FLAMES * 3; i++) {
      const a = i * 2.1 + f.x * 3, r = i ? 0.65 : 0.1, tall = Math.min(1, f.left * 1.6) * (0.75 + 0.35 * Math.sin(time * 17 + i * 2 + f.z * 5));
      this.flames.setMatrixAt(n++, this.matrix.makeScale(1 + 0.2 * Math.sin(time * 11 + i), tall, 1).setPosition(f.x + Math.sin(a) * r, f.y, f.z + Math.cos(a) * r));
    }
    this.flames.count = n; this.flames.visible = n > 0;
    if (n) this.flames.instanceMatrix.needsUpdate = true;
  }
  /** The group chat: a bubble over every member, and a line from one to the next that lights up when news goes round. */
  gossip(heads, ping, time, at) {
    const art = drawBubbles(), line = this.wire.geometry.attributes.position;
    this.bubbles.forEach((s, i) => {
      const h = heads[i];
      s.visible = !!h;
      if (!h) return;
      const size = Math.max(0.75, Math.min(3, Math.hypot(h.x - at.x, h.y - at.y, h.z - at.z) * 0.055)) * (1 + ping * 0.25);
      s.position.set(h.x, h.y + size * 0.3, h.z); s.scale.set(size, size * 0.77, 1);
      s.material.map = ping > 0.3 ? art[3] : art[Math.floor(time * 3 + i) % 3];
    });
    this.wire.visible = heads.length > 1;
    if (!this.wire.visible) return;
    heads.slice(0, CROWD).forEach((h, i) => line.setXYZ(i, h.x, h.y, h.z));
    line.needsUpdate = true; this.wire.geometry.setDrawRange(0, Math.min(CROWD, heads.length));
    this.wire.material.opacity = 0.35 + ping * 0.65;
  }
  clear() { for (const r of this.rings) r.life = 0; this.update(0, { time: 0, bottles: [], stings: [], petals: 0, mail: 0 }, { x: 0, y: 0, z: 0 }, 0); }
}
