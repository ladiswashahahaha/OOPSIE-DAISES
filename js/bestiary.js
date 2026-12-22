// The Index: a page for every enemy and boss, blacked out until you've beaten enough of them.
import * as THREE from 'three';
import { KINDS } from './enemies.js';
import { buildEnemy, poseEnemy } from './enemymodels.js';
import { BOSSES } from './battle.js';
import { ENEMY_GOAL, BOSS_GOAL } from './progress.js';

// eye and look: where the camera is and what it points at. The figures face +z.
export const ENTRIES = [
  {
    kind: 'zoomy', name: KINDS.zoomy.name, seen: 1, eye: [0.4, 1, 2.3], look: [0, 0.62, 0],
    line: 'Has places to be. All of them are your face.',
    does: 'Sprints straight at you, crouches for a split second, then pounces.',
    beat: 'Shoot it early, or sidestep the pounce. It breaks easily.',
  },
  {
    kind: 'shooty', name: KINDS.shooty.name, seen: 3, eye: [0.6, 1.5, 3.7], look: [0, 1.05, 0],
    line: 'Named by the same committee as the others.',
    does: 'Keeps its distance and fires bursts of glowing darts.',
    beat: 'The head opens and glows before a burst. Keep moving sideways and close in.',
  },
  {
    kind: 'shieldy', name: KINDS.shieldy.name, seen: 5, eye: [1.4, 1.8, 4.6], look: [0, 1.25, 0],
    line: 'Very brave, from the front.',
    does: 'Walks you down behind a shield no bullet gets through, then bashes.',
    beat: 'It turns slowly. Get behind it and shoot the green weak spot on its back.',
  },
  {
    kind: 'explody', name: KINDS.explody.name, seen: 2, eye: [0.5, 1.3, 3.6], look: [0, 0.85, 0],
    line: 'Just wants a hug. Do not accept the hug.',
    does: 'Runs up to you, lights its fuse and blows up.',
    beat: 'Pop it from afar. The blast hurts other enemies too, so do it in a crowd.',
  },
  {
    kind: 'demolisher', boss: true, seen: 10, eye: [10, 24, 62], look: [0, 14, 0],
    does: 'Slams, sweeps the platforms and lobs magma. Climb above it and it answers with a beam of lava from its head.',
    beat: 'Aim for the head. Jump over the shockwaves, and leave high ground when the warning flashes.',
  },
  {
    kind: 'devourer', boss: true, seen: 20, eye: [22, 12, 46], look: [0, 3, 8],
    does: 'Eats the platform you are standing on, charges, breathes in and spews acid. Splits in two when it gets angry.',
    beat: 'Fire the Air Blaster into its open mouth to choke it.',
  },
].map((e) => (e.boss ? { ...e, name: BOSSES[e.kind].name, line: BOSSES[e.kind].line } : e));

export const GOALS = Object.fromEntries(ENTRIES.map((e) => [e.kind, e.boss ? BOSS_GOAL : ENEMY_GOAL]));

const quiet = new Proxy({}, { get: () => () => 0 }); // a boss that only poses has nobody to talk to
/** A boss from its own arena, held in a good pose. */
function poseBoss(kind) {
  const { Fight, arena } = BOSSES[kind], map = arena(), dt = 1 / 60;
  const player = { x: 0, y: 6, z: 40, vx: 0, vy: 0, vz: 0, half: 0.4, height: 1.8 };
  const boss = new Fight(1, map, null, quiet, player);
  if (kind === 'devourer') for (let t = 0; t < 6.4; t += dt) boss.step(dt, player, player); // reared up, mouth open
  else {
    Object.assign(boss, { x: 0, z: 0, yaw: 0, up: 1, mouth: 0.25, lava: 0 });
    for (const f of boss.fists) Object.assign(f, boss.place({ x: f.side * 17, y: 9, z: 9 }));
  }
  return boss;
}

export class Bestiary {
  /** draw(scene, camera, canvas): puts a picture of a scene on a canvas, in the look of the game. */
  constructor(tiles, progress, draw, $) {
    Object.assign(this, { tiles, progress, draw, $ });
    this.stages = {};
    this.night = new THREE.MeshBasicMaterial({ color: '#050308' });
    this.drawn = ''; this.chosen = ENTRIES[0]; this.cards = null;
  }
  stage(entry) {
    if (this.stages[entry.kind]) return this.stages[entry.kind];
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 300);
    const light = new THREE.DirectionalLight('#ffe2c4', 3.4);
    light.position.set(-2, 3, 3);
    scene.add(new THREE.HemisphereLight('#c9bcff', '#ff5a30', 2.4), light);
    camera.position.set(...entry.eye);
    const stage = { scene, camera };
    if (entry.boss) {
      const view = new BOSSES[entry.kind].View(scene, this.tiles), boss = poseBoss(entry.kind);
      stage.update = (dt, time) => view.update(boss, dt, time);
    } else {
      const figure = buildEnemy(entry.kind);
      const e = { body: { vx: 0, vz: 0, grounded: true }, facing: 0, flash: 0, phase: 0, act: 'chase', clock: 0 };
      scene.add(figure.root);
      stage.update = (dt, time) => poseEnemy(figure, e, dt, time);
    }
    return (this.stages[entry.kind] = stage);
  }
  picture(entry, canvas, dt, time, turn) {
    const s = this.stage(entry), open = this.progress.unlocked(entry.kind);
    const [x, y, z] = entry.eye, [lx, ly, lz] = entry.look, c = Math.cos(turn), n = Math.sin(turn);
    s.camera.position.set(lx + (x - lx) * c + (z - lz) * n, y, lz + (z - lz) * c - (x - lx) * n);
    s.camera.lookAt(lx, ly, lz);
    s.scene.background = new THREE.Color(open ? '#2a0b12' : '#3a3648');
    s.scene.overrideMaterial = open ? null : this.night;
    s.update(dt, time);
    this.draw(s.scene, s.camera, canvas);
  }
  label(entry) { return this.progress.unlocked(entry.kind) ? entry.name : '???'; }

  makeCards() {
    this.cards = ENTRIES.map((entry) => {
      const card = document.createElement('button'), canvas = document.createElement('canvas');
      canvas.dataset.w = 130; canvas.dataset.h = 46;
      card.append(canvas, document.createElement('b'), document.createElement('small'));
      card.addEventListener('click', () => { this.chosen = entry; this.fill(); });
      this.$(entry.boss ? 'bosscards' : 'enemycards').append(card);
      return card;
    });
  }
  /** Writes the names, counts and the open page. Call it whenever the Index is opened. */
  fill() {
    if (!this.cards) this.makeCards();
    const { progress, $ } = this;
    ENTRIES.forEach((entry, i) => {
      const card = this.cards[i], open = progress.unlocked(entry.kind), [, name, note] = card.children;
      card.classList.toggle('locked', !open);
      card.setAttribute('aria-pressed', entry === this.chosen);
      name.textContent = this.label(entry);
      note.textContent = open ? `${progress.counts[entry.kind]} defeated` : `${progress.counts[entry.kind]} / ${progress.goals[entry.kind]}`;
    });
    const entry = this.chosen, open = progress.unlocked(entry.kind), left = progress.goals[entry.kind] - progress.counts[entry.kind];
    $('entry').dataset.kind = entry.boss ? 'boss' : 'enemy';
    $('entryname').textContent = this.label(entry);
    $('entryline').textContent = open ? entry.line : entry.boss ? 'Whatever it is, it is large.' : 'Probably friendly.';
    const facts = [['First seen', `Wave ${entry.seen}`]];
    if (open) {
      if (entry.boss) facts.push(['Returns', 'Every 20 waves']);
      else facts.push(['Health', KINDS[entry.kind].health], ['Damage', KINDS[entry.kind].damage], ['Speed', `${Math.round(KINDS[entry.kind].speed * 3.6)} km/h`]);
      facts.push(['Defeated', progress.counts[entry.kind]]);
    }
    $('entryfacts').replaceChildren(...facts.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
    const text = open ? [entry.does, entry.beat] : [entry.boss ? 'Defeat it once to unlock this page.' : `Defeat ${left} more to unlock this page.`];
    $('entrytext').replaceChildren(...text.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
  }
  /** Every frame while the Index is open. */
  update(dt, time) {
    if (!this.cards) return;
    const state = `${ENTRIES.map((e) => this.progress.unlocked(e.kind))} ${innerWidth} ${innerHeight}`;
    if (state !== this.drawn) { // the small pictures stand still
      this.drawn = state;
      ENTRIES.forEach((entry, i) => this.picture(entry, this.cards[i].firstElementChild, 0, 1, 0));
    }
    this.picture(this.chosen, this.$('entrypicture'), dt, time, Math.sin(time * 0.5) * (this.chosen.boss ? 0.45 : 0.8));
  }
}
