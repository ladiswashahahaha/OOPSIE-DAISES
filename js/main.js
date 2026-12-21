// Ties everything together: input, the game loop, shooting and the on-screen display.
import * as THREE from 'three';
import { generateMap } from './mapgen.js';
import { randomSeedName } from './rng.js';
import { raycast } from './world.js';
import { createPlayer, stepPlayer, pushPlayer, eyeHeight } from './player.js';
import { createBackdrop, buildArena, drawMinimap } from './scene.js';
import { GUNS, buildGunModels } from './guns.js';
import { Targets } from './targets.js';
import { Effects } from './effects.js';
import { play, wakeAudio, setVolume } from './audio.js';

const STEP = 1 / 120;
const FALL_LIMIT = -14;
const TARGET_COUNT = 16;
const $ = (id) => document.getElementById(id);

// ---------- Settings, remembered between visits ----------
const settings = { sensitivity: 1, fov: 95, volume: 0.5 };
try { Object.assign(settings, JSON.parse(localStorage.getItem('oopsie-settings'))); } catch { /* storage may be blocked */ }
for (const name of Object.keys(settings)) {
  $(name).value = settings[name];
  $(name).addEventListener('input', () => {
    settings[name] = Number($(name).value);
    applySettings();
    try { localStorage.setItem('oopsie-settings', JSON.stringify(settings)); } catch { /* fine */ }
  });
}

// ---------- Graphics ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  $('play').textContent = "Can't start";
  $('notice').textContent = '3D graphics are switched off in this browser. Try Chrome, Edge or Firefox with hardware acceleration on.';
  throw error;
}
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(95, 1, 0.08, 900);
camera.rotation.order = 'YXZ';
const backdrop = createBackdrop(scene);
const effects = new Effects(scene);
const targets = new Targets(scene, TARGET_COUNT);

// Your gun is drawn on top in its own little scene, so it never pokes into walls.
const handScene = new THREE.Scene();
const handCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
const handSun = new THREE.DirectionalLight('#fff3d6', 2.2);
handSun.position.set(1, 2, 1.5);
handScene.add(new THREE.HemisphereLight('#ffffff', '#c9a5b8', 2.2), handSun);
const hand = new THREE.Group();
const gunModels = buildGunModels();
hand.add(...gunModels);
const muzzleFlash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#fff3a0' }));
hand.add(muzzleFlash);
hand.scale.setScalar(0.62);
handScene.add(hand);

function applySettings() {
  camera.aspect = handCamera.aspect = innerWidth / innerHeight;
  // The setting is side to side on a 16:9 screen; three.js wants top to bottom.
  camera.fov = 2 * Math.atan(Math.tan((settings.fov * Math.PI) / 360) * (9 / 16)) * (180 / Math.PI);
  camera.updateProjectionMatrix();
  handCamera.updateProjectionMatrix();
  setVolume(settings.volume);
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  applySettings();
}
addEventListener('resize', resize);
resize();

// ---------- Game state ----------
let map, arena, player, previous;
let playing = false, time = 0, leftover = 0;
let yaw = 0, pitch = 0;
let health = 100, sinceHurt = 10, jamTick = 0, outTime = 0;
let popped = 0, oopsies = 0;
let gun = 0, fireWait = 0, reloadTime = 0, swapTime = 0;
let recoil = 0, stepSmooth = 0, bob = 0, tilt = 0, eye = 1.6;
const ammo = GUNS.map((g) => g.clip);
const bulbs = [];
const keys = new Set();
let firing = false, firePressed = false;

function loadMap(seed) {
  arena?.dispose();
  map = generateMap(seed);
  arena = buildArena(map);
  scene.add(arena.group);
  backdrop.sun.shadow.needsUpdate = true;
  targets.reset(map);
  while (bulbs.length) scene.remove(bulbs.pop().mesh);
  spawn();
  for (const t of targets.list) targets.grow(t, player);
  drawMinimap($('minimap'), map);
  $('seed').value = seed;
  $('mapname').textContent = seed;
  try { history.replaceState(null, '', `#${encodeURIComponent(seed)}`); } catch { /* fine */ }
}

function spawn() {
  const at = map.spawns[Math.floor(Math.random() * map.spawns.length)];
  player = createPlayer(at);
  previous = { x: player.x, y: player.y, z: player.z };
  yaw = at.yaw; pitch = 0;
  health = 100; outTime = 0; stepSmooth = 0;
}

function knockOut(text) {
  if (outTime > 0) return;
  oopsies++;
  outTime = 1.1;
  play('oopsie');
  const banner = $('banner');
  banner.textContent = text;
  banner.animate([{ opacity: 0, transform: 'rotate(-3deg) scale(.5)' }, { opacity: 1, transform: 'rotate(-3deg) scale(1.1)', offset: 0.2 }, { opacity: 1, transform: 'rotate(-3deg) scale(1)', offset: 0.8 }, { opacity: 0, transform: 'rotate(-3deg) scale(1)' }], 1300);
}

// ---------- Input ----------
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyR', 'KeyN', 'Digit1', 'Digit2', 'Digit3']);
addEventListener('keydown', (e) => {
  if (!playing || !GAME_KEYS.has(e.code) || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyN') loadMap(randomSeedName());
  if (e.code.startsWith('Digit')) swapGun(Number(e.code.slice(5)) - 1);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousedown', (e) => { if (playing && e.button === 0) firing = firePressed = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
addEventListener('mousemove', (e) => {
  // Browsers occasionally report one enormous jump, which would spin you around.
  if (!playing || Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
  yaw -= e.movementX * 0.0022 * settings.sensitivity;
  pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * 0.0022 * settings.sensitivity));
});
addEventListener('wheel', (e) => { if (playing && e.deltaY) swapGun((gun + Math.sign(e.deltaY) + GUNS.length) % GUNS.length); }, { passive: true });
addEventListener('blur', () => { keys.clear(); firing = false; });
addEventListener('contextmenu', (e) => { if (playing) e.preventDefault(); });

function setPlaying(on) {
  playing = on;
  keys.clear();
  firing = firePressed = false;
  $('menu').hidden = on;
  $('hud').hidden = !on;
  $('play').textContent = 'Play';
  if (on) { $('notice').textContent = ''; document.activeElement?.blur(); }
}
async function lockMouse() {
  wakeAudio();
  try {
    if (!document.body.requestPointerLock) throw new Error('unsupported');
    await document.body.requestPointerLock();
  } catch {
    // Browsers refuse for about a second after Esc.
    $('notice').textContent = "The browser wouldn't hand over the mouse. Wait a second and press Play again. You need a computer with a mouse or trackpad.";
  }
}
$('play').addEventListener('click', lockMouse);
document.addEventListener('pointerlockchange', () => setPlaying(document.pointerLockElement === document.body));
$('newmap').addEventListener('click', () => loadMap(randomSeedName()));
$('seedform').addEventListener('submit', (e) => { e.preventDefault(); loadMap($('seed').value.trim() || randomSeedName()); });

// ---------- Guns ----------
function swapGun(index) {
  if (index === gun || !GUNS[index]) return;
  gun = index; reloadTime = 0; swapTime = 0.22; fireWait = Math.max(fireWait, 0.22);
  play('reload');
}
function reload() {
  if (reloadTime > 0 || ammo[gun] === GUNS[gun].clip) return;
  reloadTime = GUNS[gun].reload;
  play('reload');
}
const aim = new THREE.Vector3(), from = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

function muzzlePoint() {
  return from.clone().addScaledVector(right, 0.22).addScaledVector(up, -0.17).addScaledVector(aim, 0.7);
}

function updateGun(dt) {
  const g = GUNS[gun];
  fireWait -= dt;
  swapTime = Math.max(0, swapTime - dt);
  if (reloadTime > 0) {
    reloadTime -= dt;
    if (reloadTime <= 0) { reloadTime = 0; ammo[gun] = g.clip; play('ready'); }
  }
  const wants = g.auto ? firing || firePressed : firePressed;
  if (wants && fireWait <= 0 && reloadTime <= 0) {
    if (ammo[gun] > 0) fire(g); else reload();
    firePressed = false;
  }
  // A click just before the gun is ready still counts; an older one doesn't.
  if (fireWait > 0.15 || reloadTime > 0) firePressed = false;
  if (ammo[gun] === 0 && fireWait <= 0) reload();
}

function fire(g) {
  ammo[gun]--;
  fireWait = g.delay;
  play(g.sound);
  camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(right, up, aim);
  aim.negate();
  from.copy(camera.position);
  if (g.projectile) launchBulb(g.projectile);
  else {
    const hits = new Map();
    for (let i = 0; i < g.pellets; i++) {
      const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * g.spread;
      const dir = aim.clone().addScaledVector(right, Math.cos(angle) * r).addScaledVector(up, Math.sin(angle) * r).normalize();
      const wall = raycast(map.solids, from, dir, 200);
      const hit = targets.hit(from, dir, wall?.t ?? 200);
      const end = from.clone().addScaledVector(dir, hit?.t ?? wall?.t ?? 200);
      effects.tracer(muzzlePoint(), end);
      if (hit) {
        const sum = hits.get(hit.target) ?? { damage: 0, crit: false, at: end };
        sum.damage += g.damage * (hit.crit ? 1.5 : 1); sum.crit ||= hit.crit;
        hits.set(hit.target, sum);
      } else if (wall) effects.burst(end, ['#ffffff', '#ffe07a'], 3, 3, 0.6);
    }
    for (const [target, sum] of hits) hurtTarget(target, sum.damage, sum.crit, sum.at);
  }
  if (g.push) pushPlayer(player, -aim.x * g.push, Math.max(0, -aim.y * g.push * 1.4), -aim.z * g.push);
  recoil = Math.min(1.6, recoil + (g.auto ? 0.35 : 1));
  pitch = Math.min(1.55, pitch + g.kick);
  yaw += (Math.random() - 0.5) * g.kick * 0.6;
  muzzleFlash.visible = true;
  muzzleFlash.scale.setScalar(g.auto ? 1 : 1.9);
  muzzleFlash.rotation.z = Math.random() * 6;
  flashTime = 0.045;
}
let flashTime = 0;

function hurtTarget(target, damage, crit, at) {
  const centre = targets.centre(target);
  const died = targets.damage(target, damage);
  play(died ? 'pop' : crit ? 'crit' : 'hit');
  effects.burst(at, ['#ffffff', '#ffc928'], 5, 4);
  if (died) { popped++; effects.burst(centre, ['#ffffff', '#ffffff', '#ffc928', '#3fa34d', '#e2743b'], 34, 8, 1.7); }
  $('hitmark').animate([{ opacity: 1, transform: `scale(${died ? 1.7 : 1})` }, { opacity: 0, transform: 'scale(.8)' }], died ? 280 : 150);
  showNumber(Math.round(damage), crit, at);
}

function showNumber(amount, crit, at) {
  const v = new THREE.Vector3(at.x, at.y, at.z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('span');
  el.textContent = amount;
  if (crit) el.className = 'crit';
  $('numbers').append(el);
  const x = ((v.x + 1) / 2) * innerWidth + 14 + Math.random() * 24, y = ((1 - v.y) / 2) * innerHeight - 20;
  el.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + 12}px,${y - 55}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => el.remove();
}

const bulbGeometry = new THREE.SphereGeometry(0.2, 14, 10), bulbMaterial = new THREE.MeshLambertMaterial({ color: '#ff6b9d', emissive: '#ff6b9d', emissiveIntensity: 0.4 });
function launchBulb(spec) {
  const mesh = new THREE.Mesh(bulbGeometry, bulbMaterial);
  // Start at your eye so it flies exactly where you aim, even up against a wall.
  mesh.position.copy(from);
  mesh.visible = false;
  scene.add(mesh);
  bulbs.push({ mesh, spec, velocity: aim.clone().multiplyScalar(spec.speed), age: 0 });
}
function updateBulbs(dt) {
  for (let i = bulbs.length - 1; i >= 0; i--) {
    const b = bulbs[i];
    b.age += dt;
    b.velocity.y -= b.spec.gravity * dt;
    const dir = b.velocity.clone().normalize(), dist = b.velocity.length() * dt;
    const at = b.mesh.position;
    const wall = raycast(map.solids, at, dir, dist);
    const hit = targets.hit(at, dir, wall?.t ?? dist);
    const t = hit?.t ?? wall?.t;
    if (t === undefined && b.age < 6) {
      at.addScaledVector(dir, dist);
      b.mesh.visible = b.age > 0.04;
      continue;
    }
    if (t !== undefined) { at.addScaledVector(dir, Math.max(0, t - 0.05)); explode(at, b.spec, hit?.target); }
    scene.remove(b.mesh);
    bulbs.splice(i, 1);
  }
}
function explode(at, spec, direct) {
  effects.blast(at, spec.radius);
  play('boom');
  const strength = (point) => {
    const d = Math.hypot(point.x - at.x, point.y - at.y, point.z - at.z);
    if (d > spec.radius) return 0;
    const toward = { x: (point.x - at.x) / (d || 1), y: (point.y - at.y) / (d || 1), z: (point.z - at.z) / (d || 1) };
    if (d > 0.3 && raycast(map.solids, at, toward, d - 0.1)) return 0; // behind a wall
    return 1 - 0.65 * (d / spec.radius);
  };
  for (const t of targets.list) {
    if (!t.alive) continue;
    const s = t === direct ? 1 : strength(targets.centre(t));
    if (s) hurtTarget(t, spec.damage * s, t === direct, targets.centre(t));
  }
  // Bulb jumping: your own blast throws you but doesn't hurt.
  const middle = { x: player.x, y: player.y + player.height * 0.6, z: player.z };
  const s = strength(middle);
  if (s) {
    const dx = middle.x - at.x, dy = middle.y - at.y, dz = middle.z - at.z, l = Math.hypot(dx, dy, dz) || 1;
    pushPlayer(player, (dx / l) * spec.push * s, Math.max(0.35, dy / l) * spec.push * s, (dz / l) * spec.push * s);
  }
}

// ---------- Main loop ----------
function readInput() {
  const down = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  return {
    forward: down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
    right: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    jump: keys.has('Space'),
    slide: !!down('ShiftLeft', 'ShiftRight', 'KeyC'),
    yaw,
  };
}

function simulate(dt) {
  if (outTime > 0) {
    outTime -= dt;
    if (outTime <= 0) spawn();
    return;
  }
  previous.x = player.x; previous.y = player.y; previous.z = player.z;
  stepPlayer(player, readInput(), dt, map);
  for (const e of player.events) {
    play(e);
    if (e === 'pad') effects.burst(player, ['#7dffea', '#ffffff', '#b18cff'], 16, 6);
    if (e === 'landHard') { stepSmooth -= 0.35; effects.burst(player, ['#ffffff', '#d9f7c5'], 10, 4); }
  }
  player.events.length = 0;
  stepSmooth -= player.stepUp; player.stepUp = 0;

  sinceHurt += dt;
  jamTick -= dt;
  if (player.grounded && player.support?.hazard && jamTick <= 0) {
    jamTick = 0.4; sinceHurt = 0; health -= 15;
    play('burn');
    effects.burst(player, ['#ff3355', '#ff8fa3'], 12, 5);
    $('hurt').animate([{ opacity: 0.9 }, { opacity: 0 }], 380);
  }
  if (sinceHurt > 3) health = Math.min(100, health + 15 * dt);
  if (health <= 0) knockOut('JAMMED!');
  else if (player.y < FALL_LIMIT) knockOut('OOPSIE!');
}

function placeCamera(dt) {
  const k = leftover / STEP;
  const speed = Math.hypot(player.vx, player.vz);
  const ease = (rate) => 1 - Math.exp(-rate * dt);
  eye += (eyeHeight(player) - eye) * ease(16);
  stepSmooth -= stepSmooth * ease(14);
  const running = player.grounded && !player.sliding ? Math.min(1, speed / 9) : 0;
  bob += dt * speed * 1.15 * running;
  const input = readInput();
  tilt += ((player.sliding ? 0.05 : 0) - input.right * 0.014 - tilt) * ease(10);
  camera.position.set(
    previous.x + (player.x - previous.x) * k,
    previous.y + (player.y - previous.y) * k + eye + stepSmooth + Math.abs(Math.sin(bob)) * 0.045 * running,
    previous.z + (player.z - previous.z) * k,
  );
  camera.rotation.set(pitch, yaw, tilt);
  backdrop.sky.position.copy(camera.position);

  // Gun sway, recoil, reload and swap.
  recoil -= recoil * ease(13);
  const g = GUNS[gun];
  const reloading = reloadTime > 0 ? Math.sin(Math.PI * (1 - reloadTime / g.reload)) : 0;
  hand.position.set(0.2 + Math.cos(bob) * 0.008 * running, -0.17 + Math.abs(Math.sin(bob)) * 0.01 * running - reloading * 0.16 - swapTime * 1.4 + Math.max(-0.03, Math.min(0.03, -player.vy * 0.0025)), -0.5 + recoil * 0.07);
  hand.rotation.set(recoil * 0.13 - reloading * 0.9, 0.06, (player.sliding ? 0.35 : 0) + reloading * 0.4);
  gunModels.forEach((m, i) => { m.visible = i === gun; });
  flashTime -= dt;
  muzzleFlash.visible = flashTime > 0;
  muzzleFlash.position.set(0, 0.02, -gunModels[gun].userData.muzzle);
}

const shown = {};
function show(id, value, apply) { if (shown[id] !== value) { shown[id] = value; apply(value); } }
$('guns').append(...GUNS.map((g, i) => { const li = document.createElement('li'); li.textContent = `${i + 1}  ${g.name}`; return li; }));
function updateHud() {
  const speed = Math.hypot(player.vx, player.vz);
  show('popped', popped, (v) => { $('popped').textContent = v; });
  show('oopsies', oopsies, (v) => { $('oopsies').textContent = v; });
  show('health', Math.max(0, Math.ceil(health)), (v) => {
    $('health').firstElementChild.style.transform = `scaleX(${v / 100})`;
    $('health').lastElementChild.textContent = v;
    $('health').classList.toggle('low', v < 35);
  });
  show('speed', Math.round(speed * 3.6), (v) => { $('speed').textContent = `${v} km/h`; });
  show('ammo', reloadTime > 0 ? 'Reloading' : `${ammo[gun]}/${GUNS[gun].clip}`, (v) => {
    const [now, clip] = v.split('/');
    $('ammo').replaceChildren(clip ? now : Object.assign(document.createElement('small'), { textContent: now }), clip ? Object.assign(document.createElement('small'), { textContent: ` / ${clip}` }) : '');
  });
  show('gun', gun, (v) => [...$('guns').children].forEach((li, i) => li.classList.toggle('on', i === v)));
  show('gap', Math.round(4 + GUNS[gun].spread * 260 + recoil * 7), (v) => $('crosshair').style.setProperty('--gap', `${v}px`));
  show('lines', Math.round(Math.max(0, Math.min(1, (speed - 12) / 10)) * 20) / 40, (v) => { $('speedlines').style.opacity = v; });
}

function advance(dt) {
  time += dt;
  if (playing) {
    leftover += dt;
    while (leftover >= STEP) { simulate(STEP); leftover -= STEP; }
    placeCamera(dt);
    if (outTime <= 0) updateGun(dt);
    updateBulbs(dt);
    targets.update(dt, time, player);
    updateHud();
  } else { // slow fly-around behind the menu
    camera.position.set(Math.sin(time * 0.08) * 72, 40, Math.cos(time * 0.08) * 72);
    camera.lookAt(0, 0, 0);
    backdrop.sky.position.copy(camera.position);
    targets.update(dt, time, camera.position);
  }
  effects.update(dt);
  arena.update(time);
}
function render() {
  renderer.clear();
  renderer.render(scene, camera);
  if (playing && outTime <= 0) { renderer.clearDepth(); renderer.render(handScene, handCamera); }
}

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  advance(dt);
  render();
});

let seed = '';
try { seed = decodeURIComponent(location.hash.slice(1)).slice(0, 40); } catch { /* bad link, use a random map */ }
loadMap(seed || randomSeedName());
addEventListener('hashchange', () => { let s = ''; try { s = decodeURIComponent(location.hash.slice(1)).slice(0, 40); } catch { /* ignore */ } if (s && s !== map.seed) loadMap(s); });
$('play').disabled = false;
$('play').textContent = 'Play';

// Handy in the browser console while testing.
window.oopsie = {
  get state() { return { map, player, yaw, pitch, health, popped, oopsies, gun, ammo: [...ammo], playing, targets: targets.list }; },
  look(y, p) { yaw = y; pitch = p; },
  place(x, y, z) { Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false }); Object.assign(previous, { x, y, z }); },
  stopLoop() { renderer.setAnimationLoop(null); },
  advance, render,
};
