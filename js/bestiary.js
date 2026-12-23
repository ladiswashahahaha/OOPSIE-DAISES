// The Index: a page for every enemy and boss, blacked out until you've beaten enough of them.
import * as THREE from 'three';
import { KINDS } from './enemies.js';
import { buildEnemy, poseEnemy } from './enemymodels.js';
import { BOSSES } from './battle.js';
import { BOSS_EVERY, HARD_BOSSES, HARD_FROM } from './waves.js';
import { ENEMY_GOAL, BOSS_GOAL } from './progress.js';

// tease: shown while it is locked, so don't give it away. line, about, does and beat: shown once unlocked.
// secret: not in the Index at all until it is beaten.
// eye and look: where the camera is and what it points at. The figures face +z.
export const ENTRIES = [
  {
    kind: 'zoomy', name: KINDS.zoomy.name, seen: 1, eye: [0.4, 1, 2.3], look: [0, 0.62, 0],
    tease: 'Something small. Something fast. Something already behind you.',
    line: 'Has places to be. All of them are your face.',
    about: "Built to deliver parcels. The parcels stopped, the running didn't, and nobody ever taught it to brake.",
    does: 'Sprints straight at you, crouches for a split second, then pounces.',
    beat: 'Shoot it early, or sidestep the pounce. It breaks easily.',
  },
  {
    kind: 'shooty', name: KINDS.shooty.name, seen: 3, eye: [0.6, 1.5, 3.7], look: [0, 1.05, 0],
    tease: 'You will hear it charge up first. That is the polite part.',
    line: 'Named by the same committee as the others.',
    about: "A security camera that got tired of only watching. It has excellent aim and no hobbies.",
    does: 'Keeps its distance and fires bursts of glowing darts.',
    beat: 'The head opens and glows before a burst. Keep moving sideways and close in.',
  },
  {
    kind: 'shieldy', name: KINDS.shieldy.name, seen: 5, eye: [1.4, 1.8, 4.6], look: [0, 1.25, 0],
    tease: 'A door. An angry, walking door.',
    line: 'Very brave, from the front.',
    about: "Used to guard a door. The door is long gone, so it took the frame along and guards that instead.",
    does: 'Walks you down behind a shield no bullet gets through, then bashes.',
    beat: 'It turns slowly. Get behind it and shoot the green weak spot on its back.',
  },
  {
    kind: 'explody', name: KINDS.explody.name, seen: 2, eye: [0.5, 1.3, 3.6], look: [0, 0.85, 0],
    tease: 'Ticks when it is happy to see you.',
    line: 'Just wants a hug. Do not accept the hug.',
    about: "Warm, friendly and full of explosives. It has never had a second date.",
    does: 'Runs up to you, lights its fuse and blows up.',
    beat: 'Pop it from afar. The blast hurts other enemies too, so do it in a crowd.',
  },
  {
    kind: 'floaty', name: KINDS.floaty.name, seen: 3, eye: [0.8, 1, 3.6], look: [0, 0.78, 0],
    tease: 'Look up. No, further up. Too late.',
    line: 'Watches over you. In the bad way.',
    about: 'Went up once to see what the sky was like. It has been looking down on everyone ever since.',
    does: 'Flies in circles above you and drops rings of bullets.',
    beat: 'Every ring is aimed at where you stood, so step out between two of them. It falls apart quickly once you hit it.',
  },
  {
    kind: 'spinny', name: KINDS.spinny.name, seen: 4, eye: [0.9, 1.7, 4], look: [0, 1.1, 0],
    tease: 'You are not dizzy. It is.',
    line: 'Has never once faced its problems. Only passed them.',
    about: 'It lost its balance years ago and found that three guns made up for it. Please do not ask it for directions.',
    does: 'Plants its feet and sprays a turning spiral of bullets in every direction.',
    beat: 'Slide and the bullets pass over your head. Or hit it hard while it winds up.',
  },
  {
    kind: 'splitty', name: KINDS.splitty.name, seen: 6, eye: [1.1, 1.7, 4.5], look: [0, 1.12, 0],
    tease: 'In two minds about you. Both are bad.',
    line: 'Its left half thinks this is the right half\'s fault.',
    about: 'Two halves of one skull that have not agreed on anything since the day they split. Except you.',
    does: 'Spits a big slow orb that bursts into shards, and every shard bursts again.',
    beat: 'Shoot the orb down or parry it, and nothing comes out. Dodge it and it bursts beside you.',
  },
  {
    kind: 'seeky', name: KINDS.seeky.name, seen: 7, eye: [1.2, 1.5, 3.9], look: [0, 1, 0],
    tease: 'It already knows where you are. It is just being polite.',
    line: 'Undefeated at hide and seek. Nobody plays with it any more.',
    about: 'Used to find lost luggage. Now it finds you, and it still delivers.',
    does: 'Launches four homing shots that fan out and then curve in after you.',
    beat: 'Shoot them down, parry them, lead them into a wall, or sidestep at the last moment. They stop turning when they get close.',
  },
  {
    kind: 'stompy', name: KINDS.stompy.name, seen: 8, eye: [1.5, 1.7, 4.8], look: [0, 1.2, 0],
    tease: 'The neighbours downstairs have written several letters.',
    line: 'Banned from every trampoline park in the country.',
    about: 'Never learned to walk down stairs. Found out that you can skip all of them at once.',
    does: 'Leaps onto you from far away. The landing sends a shockwave along the ground.',
    beat: 'Leave the spot where it will land, then jump over the wave. It stands still for a moment after it lands.',
  },
  {
    kind: 'yoinky', name: KINDS.yoinky.name, seen: 9, eye: [1.4, 1.7, 4.6], look: [0, 1.2, 0],
    tease: 'It has something to show you. Closer. Closer.',
    line: 'Has caught 31 umbrellas, a bicycle and one very surprised cow.',
    about: 'A fishing champion with no patience for fish. You are bigger, and you scream more.',
    does: 'Fires a hook on a chain, drags you over and hits you with the other hand.',
    beat: 'Sidestep when it winds up, or parry the hook. If it does catch you, shoot on the way in or punch it when you arrive.',
  },
  {
    kind: 'snipey', name: KINDS.snipey.name, seen: 11, eye: [1.6, 1.5, 4.4], look: [0, 1.1, 0.2],
    tease: 'That red dot is not a laser pointer. You are not a cat.',
    line: 'Has not blinked since Tuesday.',
    about: 'Sits very far away and calls it social distancing. Its aim is perfect. Its timing, not so much.',
    does: 'Follows you with a red laser. When the laser goes thick it stops moving and fires where it points.',
    beat: 'Get behind a wall and it starts over. Out in the open, wait until the laser stops following you, then move.',
  },
  {
    kind: 'healy', name: KINDS.healy.name, seen: 13, eye: [1.1, 1.5, 3.9], look: [0, 1, 0],
    tease: 'The doctor will see you now. Then it will help everyone else.',
    line: 'Five stars from every patient. None of them were you.',
    about: 'Took an oath to do no harm, and it never has. It just makes sure the others can keep going.',
    does: 'Hooks a green beam to a friend. As long as it holds, that friend heals and cannot die.',
    beat: 'Follow the beam and take out the Healy first. A wall between the two also breaks it.',
  },
  {
    kind: 'sneaky', name: KINDS.sneaky.name, seen: 16, eye: [1.2, 1.3, 3.9], look: [0, 0.9, 0],
    tease: 'You have met it already. You just did not notice.',
    line: 'Won employee of the month. Nobody knew who to give it to.',
    about: 'Spent years being ignored at parties and turned it into a career.',
    does: 'Creeps up almost invisible, hisses, strikes, and vanishes again.',
    beat: 'Look for two white eyes and a smile. It shows itself when you hit it and when it hisses, so turn around and punch.',
  },
  {
    kind: 'bony', name: KINDS.bony.name, seen: 0, eye: [1.1, 1.4, 3.7], look: [0, 0.98, 0],
    tease: 'You will hear it rattle. It will hear you rattle too.',
    line: 'Kept the tie. Lost everything else.',
    about: 'Worked itself to the bone, and then a bit further. The Reaper never signed its leave.',
    does: 'Climbs out of a grave when the Reaper calls, runs at you and swipes. Kill it and it only falls apart.',
    beat: 'Hit the pile again before it finds all its pieces, or be somewhere else when it does.',
  },
  {
    kind: 'demolisher', boss: true, eye: [10, 24, 62], look: [0, 14, 0],
    tease: 'The lava is bubbling. Lava should not have shoulders.',
    about: 'It was sent to knock down one old fortress. It did, and nobody told it to stop.',
    does: 'Slams, sweeps the platforms and lobs magma. Climb above it and it answers with a beam of lava from its head.',
    beat: 'Aim for the head. Jump over the shockwaves, and leave high ground when the warning flashes.',
  },
  {
    kind: 'devourer', boss: true, eye: [11, 11, 46], look: [0, 6, 8],
    tease: 'The floor used to be bigger.',
    about: 'A drill that was dug in too deep and got hungry. From the front it looks a bit like a daisy. It is not a daisy.',
    does: 'Eats the platform you are standing on, charges, breathes in and spews acid. Splits in two when it gets angry.',
    beat: 'Fire the Air Blaster into its open mouth to choke it.',
  },
  {
    kind: 'landlord', boss: true, eye: [22, 17, 52], look: [0, 13, 0],
    tease: 'Nobody remembers that house being there. It has moved since you looked.',
    about: 'It let out all its rooms and nobody ever paid. One night it got up to collect in person.',
    does: 'Walks over you, stamps, swings a wrecking ball and throws furniture. It jumps on anyone who stands on a roof, and burns anyone who hides underneath.',
    beat: 'Watch the circles: that is where a foot comes down. Shoot one knee until it snaps, and the whole house falls over.',
  },
  {
    kind: 'overseer', boss: true, eye: [9, 5, 30], look: [0, 0, 0],
    tease: 'You are reading this. So is it.',
    about: 'It was put up there to keep an eye on things. It kept the eye, and forgot about the things.',
    does: 'Fills the air with patterns of bullets, turns beams through the terraces and stares until things burn. Come too close and it blinks away.',
    beat: 'Break every lens around it and it goes blind and drops. Jump the low beams, slide under the high ones, and put a pillar between you and the stare.',
  },
  {
    kind: 'toelicker', boss: true, eye: [10, 10, 38], look: [0, 7, 2],
    tease: 'Keep your shoes on. Actually, it will not matter.',
    about: 'It lives in a bath, it has never once washed, and it only wants one thing. Two, if you count the other foot.',
    does: 'Smashes its tongue down so hard that shockwaves run through the whole bath. Swallows toes, spits toenails, jumps in until the water rises, and breathes on you.',
    beat: 'Jump the shockwaves. Punch the tongue as it comes down and it bites it. Climb for the flood, hide behind a knuckle for the breath. And when it dies, do not celebrate yet.',
  },
  {
    kind: 'reaper', boss: true, eye: [4.6, 5.6, 17], look: [0, 4.2, 0],
    tease: 'You are on the list. Everybody is. He is just very far behind.',
    about: 'Takes his job dead seriously and has not had a day off since the plague. You are the last one before the weekend.',
    does: 'Follows you everywhere, puts the lights out and turns up behind you, cuts low and high, throws the scythe, points at you, and sends deadlines across the graveyard. He raises skeletons to help, and once in a while he digs up somebody much bigger.',
    beat: 'Jump the low cuts and slide under the high ones. Punch the scythe as it lands and he drops his guard. A deadline always has one way through.',
  },
  {
    kind: 'gardener', boss: true, secret: true, eye: [5, 6, 21], look: [0, 5, 0], seen: 'Wave 30, for you', back: 'When you deserve it', again: 'He remembers you. Nothing is lost if you lose.',
    about: 'You kept poking him. He asked you to stop, more than once. He has a very nice garden, and for one evening you were in it.',
    does: 'Counts to three. Swings his scooter, parks it on you, waters you, throws his hat and serves for the match. He is not done when he says he is, and after that you find out how dark it gets out here.',
    beat: 'Jump the low swings, step out of the way of the high ones, and punch the scooter as it lands. Punch the ball back until he misses. In the dark, only move once the eyes have made up their mind.',
  },
  {
    kind: 'hunger', boss: true, secret: true, eye: [2.8, 8.4, 14.5], look: [0, 6.8, 0], seen: 'Wherever you call it', back: 'When you say its name', again: 'It never stopped listening. Nothing is lost if you lose.',
    about: 'It was never fed, so it tore itself open to have more mouth. There was no room left inside for the rest. It has no eyes. It can hear you reading this. (Inspired by the work of Doctor Nowhere.)',
    does: 'Reaches further than anything should, crawls faster than you run, sends its insides through the floor and breathes in until you are part of them. Then it goes quiet and listens.',
    beat: 'When it says do not move, do not move, and do not shoot: if it hears nobody it hangs wide open. Jump the arms, punch the hands, and put a pillar between you and the mouth. An open chest hurts it far more.',
  },
  {
    kind: 'oopsie', boss: true, secret: true, seen: 'In a bad dream', back: 'When it feels like it', again: 'Straight back into the dark. Nothing is lost if you lose.', eye: [1.2, 1.7, 4.3], look: [0, 1.3, 0],
    about: 'You, if nobody had come. It grew in the same garden from the same seeds, broke on a bad day and was planted over. It is not angry. It is tired, and very good at this.',
    does: 'Appears beside you with a blade made of its own petal, dives, draws flowers out of bullets and fires your own shotgun at you. It gets faster at half health, and near the end it stops resting.',
    beat: 'It cuts where you are going, so turn or jump. Its eye flashes white just before the blade lands: punch then, and it is wide open. Pick your moment: swing over and over and it bats everything back. When it folds its arms, stop shooting.',
  },
].map((e) => (e.boss ? { ...e, name: BOSSES[e.kind].name, line: BOSSES[e.kind].line } : e));

export const GOALS = Object.fromEntries(ENTRIES.map((e) => [e.kind, e.boss ? BOSS_GOAL : ENEMY_GOAL]));

const quiet = new Proxy({}, { get: () => () => 0 }); // a boss that only poses has nobody to talk to
/** A boss from its own arena, held in a good pose. */
function poseBoss(kind) {
  const { Fight, arena } = BOSSES[kind], map = kind === 'oopsie' ? null : arena(), dt = 1 / 60;
  const player = { x: 0, y: 6, z: 40, vx: 0, vy: 0, vz: 0, half: 0.4, height: 1.8 };
  const boss = new Fight(1, map, null, quiet, player);
  if (kind === 'oopsie') Object.assign(boss, { state: 'idle', clock: 1, x: 0, y: 0, z: 0, yaw: 0 });
  else if (boss.pose) boss.pose();
  else if (kind === 'devourer') for (let t = 0; t < 6.4; t += dt) boss.step(dt, player, player); // reared up, mouth open
  else {
    Object.assign(boss, { x: 0, z: 0, yaw: 0, up: 1, mouth: 0.25, lava: 0 });
    for (const f of boss.fists) Object.assign(f, boss.place({ x: f.side * 17, y: 9, z: 9 }));
  }
  return boss;
}

export class Bestiary {
  /** draw(scene, camera, canvas): puts a picture of a scene on a canvas, in the look of the game. fight(kind): starts a run at that boss. */
  constructor(tiles, progress, draw, fight, $) {
    Object.assign(this, { tiles, progress, draw, fight, $ });
    this.stages = {};
    this.night = new THREE.MeshBasicMaterial({ color: '#050308' });
    this.drawn = ''; this.chosen = ENTRIES[0]; this.cards = null;
    this.last = { boss: ENTRIES.find((e) => e.boss) }; // the page you had open on each rack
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
      const e = { body: { vx: 0, vz: 0, grounded: true }, facing: 0, flash: 0, phase: 0, act: 'chase', clock: 0, posing: true };
      scene.add(figure.root);
      stage.update = (dt, time) => poseEnemy(figure, e, dt, time);
    }
    return (this.stages[entry.kind] = stage);
  }
  /** open: show it, or only its outline. */
  picture(entry, canvas, dt, time, turn, open = this.progress.unlocked(entry.kind)) {
    const s = this.stage(entry);
    const [lx, ly, lz] = entry.look, near = dt || entry.boss ? 1 : 0.68, drop = dt || entry.boss ? 0 : 0.22; // the small pictures of enemies are closer, and the tape goes under their feet
    const [x, y, z] = entry.eye.map((v, i) => entry.look[i] + (v - entry.look[i]) * near), c = Math.cos(turn), n = Math.sin(turn);
    s.camera.position.set(lx + (x - lx) * c + (z - lz) * n, y, lz + (z - lz) * c - (x - lx) * n);
    s.camera.position.y -= drop; s.camera.lookAt(lx, ly - drop, lz);
    s.scene.background = new THREE.Color(open ? '#2a0b12' : '#3a3648');
    s.scene.overrideMaterial = open ? null : this.night;
    s.update(dt, time);
    this.draw(s.scene, s.camera, canvas);
  }
  get rack() { return this.chosen.boss ? 'boss' : 'enemy'; }
  label(entry) { return this.progress.unlocked(entry.kind) ? entry.name : '???'; }

  makeCards() {
    this.racks = [['enemy', 'Enemies'], ['boss', 'Bosses']].map(([rack, name]) => {
      const b = document.createElement('button');
      b.append(name, document.createElement('small'));
      b.addEventListener('click', () => { if (rack === this.rack) return; this.last[this.rack] = this.chosen; this.chosen = this.last[rack] ?? ENTRIES[0]; this.fill(); });
      this.$('indexracks').append(b);
      return { b, rack };
    });
    this.cards = ENTRIES.map((entry) => {
      const card = document.createElement('button'), canvas = document.createElement('canvas');
      canvas.dataset.w = 130; canvas.dataset.h = entry.boss ? 80 : 46;
      card.append(canvas, document.createElement('b'), document.createElement('small'));
      card.addEventListener('click', () => { this.chosen = entry; this.fill(); });
      const cell = document.createElement('div');
      cell.append(card);
      if (entry.boss) { // locked until you've beaten it once in a run: see fill()
        const go = Object.assign(document.createElement('button'), { className: 'fight' });
        go.addEventListener('click', () => this.fight(entry.kind));
        cell.append(go);
      }
      this.$(entry.boss ? 'bosscards' : 'enemycards').append(cell);
      return card;
    });
  }
  /** Writes the names, counts and the open page. Call it whenever the Index is opened. */
  fill() {
    if (!this.cards) this.makeCards();
    const { progress, $ } = this;
    for (const { b, rack } of this.racks) {
      const list = ENTRIES.filter((e) => !!e.boss === (rack === 'boss')), known = list.filter((e) => progress.unlocked(e.kind));
      b.setAttribute('aria-pressed', rack === this.rack);
      b.lastElementChild.textContent = `${known.length}/${list.filter((e) => !e.secret || known.includes(e)).length}`; // doesn't give away that there are secret ones
      $(`${rack}cards`).hidden = rack !== this.rack;
    }
    ENTRIES.forEach((entry, i) => {
      const card = this.cards[i], open = progress.unlocked(entry.kind), [, name, note] = card.children;
      card.classList.toggle('locked', !open);
      card.parentElement.hidden = !!entry.secret && !open;
      const go = card.parentElement.querySelector('.fight');
      if (go) {
        go.disabled = !open;
        go.textContent = open ? 'Fight the boss' : 'Locked';
        go.title = !open ? 'Meet it on a boss wave and beat it first.' : entry.secret ? entry.again : `Starts at wave ${BOSS_EVERY}. Doesn't count for your best.`;
      }
      card.setAttribute('aria-pressed', entry === this.chosen);
      name.textContent = this.label(entry);
      note.textContent = open ? `${progress.counts[entry.kind]} defeated` : `${progress.counts[entry.kind]} / ${progress.goals[entry.kind]}`;
    });
    const entry = this.chosen, open = progress.unlocked(entry.kind), left = progress.goals[entry.kind] - progress.counts[entry.kind];
    $('entry').dataset.kind = entry.boss ? 'boss' : 'enemy';
    $('entrypicture').dataset.h = entry.boss ? 72 : 84;
    $('entryname').textContent = this.label(entry);
    $('entryline').textContent = open ? entry.line : entry.tease;
    const facts = [['First seen', entry.secret ? entry.seen : entry.boss ? (HARD_BOSSES.includes(entry.kind) ? `Boss waves, from wave ${HARD_FROM}` : 'Any boss wave') : entry.seen ? `Wave ${entry.seen}` : 'With the Reaper']];
    if (open) {
      if (entry.boss) facts.push(['Returns', entry.secret ? entry.back : 'When its turn is drawn']);
      else facts.push(['Health', KINDS[entry.kind].health], ['Damage', KINDS[entry.kind].damage], ['Speed', `${Math.round(KINDS[entry.kind].speed * 3.6)} km/h`]);
      facts.push(['Defeated', progress.counts[entry.kind]]);
    }
    $('entryfacts').replaceChildren(...facts.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
    const text = open ? [entry.about, entry.does, entry.beat] : [entry.boss ? `One of the bosses that can turn up every ${BOSS_EVERY}th wave${HARD_BOSSES.includes(entry.kind) ? `, from wave ${HARD_FROM} on` : ''}. Beat it once. That unlocks this page, and lets you fight it again whenever you like.` : `Defeat ${left} more to unlock this page.`];
    $('entrytext').replaceChildren(...text.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
  }
  /** Every frame while the Index is open. */
  update(dt, time) {
    if (!this.cards) return;
    const state = `${ENTRIES.map((e) => this.progress.unlocked(e.kind))} ${innerWidth} ${innerHeight}`;
    if (state !== this.drawn) { // the small pictures stand still
      this.drawn = state;
      ENTRIES.forEach((entry, i) => !(entry.secret && !this.progress.unlocked(entry.kind)) && this.picture(entry, this.cards[i].firstElementChild, 0, 1, 0));
    }
    this.picture(this.chosen, this.$('entrypicture'), dt, time, Math.sin(time * 0.5) * (this.chosen.boss ? 0.45 : 0.8));
  }
}
