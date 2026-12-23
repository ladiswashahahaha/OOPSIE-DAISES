// The Wardrobe tab: a rack of everything you can wear, and your character to try it on.
// What there is and how you earn it is in cosmetics.js.
import * as THREE from 'three';
import { PlayerFigure } from './playermodel.js';
import { createPlayer } from './player.js';
import { SLOTS, howTo } from './cosmetics.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
// Where to look from, for each rack. turn: which side of the character. eye: height and distance. at: height to look at. card: the same three for the small pictures.
const VIEW = {
  hat: { turn: 0.35, eye: [1.78, 2.05], at: 1.72, card: [1.82, 1.35, 1.79] }, scarf: { turn: Math.PI - 0.55, eye: [1.55, 2.5], at: 1.22, card: [1.5, 1.6, 1.27] },
  paint: { turn: 0.4, eye: [1.3, 3.9], at: 1.05, card: [1.5, 1.75, 1.42] }, gun: { turn: -1.15, eye: [1.3, 2], at: 1.2, card: [1.35, 1.45, 1.27] },
};

const PAGE = 12; // how many fit on a small screen without scrolling

export class Wardrobe {
  /**
   * closet: from cosmetics.js. draw(scene, camera, canvas): puts a picture of a scene on a canvas, in the look of the game.
   * own(): the colour your scarf has to be, or undefined if it is up to you. changed(): you put something on.
   */
  constructor(closet, { sheet, draw, own, changed, play, $ }) {
    Object.assign(this, { closet, sheet, draw, own, changed, play, $ });
    this.slot = 'hat'; this.page = 0; this.chosen = null; this.turn = 0; this.spin = 0; this.drawn = '';
    this.racks = SLOTS.map(([slot, name]) => {
      const b = el('button');
      b.append(name, el('small'));
      b.addEventListener('click', () => { this.slot = slot; this.chosen = null; this.turn = 0; this.open(); });
      $('racks').append(b);
      return b;
    });
    this.pager = ['Previous page', 'Next page'].map((label, i) => {
      const b = el('button', '', i ? '\u25b6' : '\u25c0');
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => { this.page = (this.page + (i ? 1 : -1) + this.pages) % this.pages; this.lay(); this.fill(); });
      return b;
    });
    $('outfitpages').append(this.pager[0], el('span'), this.pager[1]);
    const picture = $('outfitpicture');
    picture.addEventListener('pointerdown', (e) => { picture.setPointerCapture(e.pointerId); this.held = true; });
    picture.addEventListener('pointermove', (e) => { if (this.held) { this.turn += e.movementX * 0.012; this.spin = 0; } });
    for (const type of ['pointerup', 'pointercancel']) picture.addEventListener(type, () => { this.held = false; });
    this.badge();
  }
  badge() {
    const n = this.closet.unseen.length;
    this.$('t-wardrobe').replaceChildren('Wardrobe', ...(n ? [el('small', '', `${n} new`)] : []));
  }
  stage() {
    if (this.scene) return;
    const light = new THREE.DirectionalLight('#ffe2c4', 3.6);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    light.position.set(-2, 3, 3);
    this.scene.background = new THREE.Color('#2a0b12');
    this.scene.add(new THREE.HemisphereLight('#c9bcff', '#ff5a30', 2.4), light);
    this.figure = new PlayerFigure(this.sheet);
    this.body = createPlayer({ x: 0, y: 0, z: 0 });
    this.scene.add(this.figure.root);
  }
  /** Takes a picture of your character with an item on. */
  shoot(item, canvas, turn, dt, time) {
    const view = VIEW[item.slot], side = view.turn, [y, far, at] = dt ? [...view.eye, view.at] : view.card;
    this.figure.dress({ ...this.closet.style, [item.slot]: item.id }, this.own());
    for (let i = dt ? 1 : 12; i > 0; i--) this.figure.update(this.body, { yaw: Math.PI + side + turn, gun: 0, armed: item.slot === 'scarf' ? 0 : 1 }, dt || 0.05, time); // a still needs a moment to strike its pose
    this.camera.position.set(0, y, far); this.camera.lookAt(0, at, 0);
    this.draw(this.scene, this.camera, canvas);
  }
  open() {
    this.stage();
    const { closet, slot } = this, list = closet.list(slot);
    if (!this.chosen) {
      this.chosen = list.find((i) => i.id === closet.style[slot]);
      this.page = Math.floor(list.indexOf(this.chosen) / PAGE);
    }
    this.lay(); this.fill();
  }
  get pages() { return Math.ceil(this.closet.list(this.slot).length / PAGE); }
  /** Puts one page of the rack on the wall. */
  lay() {
    const { slot, page, pages } = this, shown = `${slot} ${page}`;
    if (this.shown === shown) return;
    this.shown = shown; this.drawn = '';
    this.items = this.closet.list(slot).slice(page * PAGE, (page + 1) * PAGE);
    this.cards = this.items.map((item) => {
      const b = el('button'), canvas = el('canvas');
      canvas.dataset.w = 100; canvas.dataset.h = 41;
      b.append(canvas, el('b'), el('small'));
      b.addEventListener('click', () => this.pick(item));
      return b;
    });
    const empty = Array.from({ length: pages > 1 ? PAGE - this.items.length : 0 }, () => { // so that every page is as tall
      const b = this.cards[0].cloneNode(true);
      b.disabled = true; b.style.visibility = 'hidden'; b.children[1].textContent = b.children[2].textContent = '-';
      return b;
    });
    this.$('outfits').replaceChildren(...this.cards, ...empty);
    this.$('outfitpages').hidden = pages < 2;
    this.$('outfitpages').children[1].textContent = `Page ${page + 1} of ${pages}`;
  }
  /** Clicking something you have puts it on. Clicking something else only shows it. */
  pick(item) {
    this.chosen = item;
    const old = this.closet.style[item.slot];
    this.closet.look(item);
    if (this.closet.wear(item) && old !== item.id) { this.play('ready'); this.changed(); }
    this.badge(); this.fill();
  }
  fill() {
    const { closet, slot, chosen, $ } = this;
    SLOTS.forEach(([id], i) => {
      const list = closet.list(id), b = this.racks[i];
      b.setAttribute('aria-pressed', id === slot);
      b.classList.toggle('new', closet.unseen.some((item) => item.slot === id));
      b.lastElementChild.textContent = `${list.filter((item) => closet.unlocked(item)).length}/${list.length}`;
    });
    const unseen = new Set(closet.unseen.map((i) => i.key));
    const elsewhere = closet.unseen.some((item) => item.slot === slot && !this.items.some((i) => i.key === item.key));
    for (const b of this.pager) b.classList.toggle('new', elsewhere);
    this.items.forEach((item, i) => {
      const card = this.cards[i], open = closet.unlocked(item), on = closet.style[slot] === item.id, [, name, note] = card.children;
      card.classList.toggle('locked', !open); card.classList.toggle('secret', !open && !!item.secret); card.classList.toggle('on', on);
      card.setAttribute('aria-pressed', item === chosen);
      name.textContent = !open && item.secret ? '???' : item.short ?? item.name;
      const [what, goal] = item.how ?? [];
      note.textContent = on ? 'Wearing it' : open ? (unseen.has(item.key) ? 'New!' : 'Put it on') : item.secret ? 'Locked' : goal === 1 ? 'Locked' : `${Math.min(goal, closet.count(what))} / ${goal}`;
    });
    const open = closet.unlocked(chosen), hidden = !open && !!chosen.secret, [what, goal] = chosen.how ?? [];
    $('outfit').classList.toggle('secret', hidden);
    $('outfitname').textContent = hidden ? '???' : chosen.name;
    $('outfitline').textContent = hidden ? 'You will know when you get it.' : chosen.line;
    $('outfithow').textContent = howTo(chosen);
    const done = goal && !hidden ? Math.min(1, closet.count(what) / goal) : 1;
    $('outfitbar').hidden = open || hidden; $('outfitbar').firstElementChild.style.transform = `scaleX(${done})`;
    $('outfitstate').textContent = open ? 'Unlocked' : 'Not unlocked yet';
    $('outfitnote').textContent = slot === 'gun' ? 'Goes on every gun you carry.' : slot === 'scarf' ? 'With friends it takes your own colour, so everyone can tell who is who.' : 'Just for show. Your friends see it too.';
  }
  /** Every frame while the tab is open. */
  update(dt, time) {
    const state = `${this.slot} ${JSON.stringify(this.closet.style)} ${this.own()} ${innerWidth} ${innerHeight}`;
    if (state !== this.drawn) { // the small pictures stand still, and are taken a few at a time
      this.queue = [...this.items.keys()]; this.drawn = state;
    }
    for (const i of this.queue.splice(0, 2)) this.shoot(this.items[i], this.cards[i].firstElementChild, 0, 0, 1);
    this.spin = Math.min(1, this.spin + dt * 0.5);
    this.shoot(this.chosen, this.$('outfitpicture'), this.turn + Math.sin(time * 0.6) * 0.45 * (this.held ? 0 : this.spin), dt, time);
  }
}
