// What you see of the story: the page lying in the arena, the paper that slides in when you find one,
// and the Story tab in the menu. The words are in story.js.
import * as THREE from 'three';
import { PAGES } from './story.js';

const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
const paragraphs = (page) => page.text.map((t) => el('p', '', t));
const HINTS = { start: 'Start a run to find this one.', found: 'Lying in an arena somewhere. Look for the white light while you survive the waves.', boss: 'Something very big is sitting on this one.', end: 'This one comes when you have all the others.' };

/** A sheet of paper with a crayon daisy on it, 20 by 26 pixels. */
function paper() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 20; c.height = 26;
  g.fillStyle = '#f4ead0'; g.fillRect(0, 0, 20, 26);
  g.fillStyle = '#d8c9a2'; g.fillRect(0, 25, 20, 1); g.fillRect(19, 0, 1, 26);
  g.fillStyle = '#d0303a'; for (const [x, y] of [[9, 3], [9, 11], [5, 7], [13, 7], [6, 4], [12, 4], [6, 10], [12, 10]]) g.fillRect(x, y, 2, 2);
  g.fillStyle = '#e0a020'; g.fillRect(8, 6, 4, 4);
  g.fillStyle = '#5b586e'; for (const [y, w] of [[16, 14], [19, 12], [22, 8]]) g.fillRect(3, y, w, 1);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The page in the arena, under a white light that shows from far away. Blue and amber already mean something else. */
export class PageView {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.04), new THREE.MeshBasicMaterial({ map: paper(), side: THREE.DoubleSide }));
    const tall = 26, beam = new THREE.CylinderGeometry(0.32, 0.32, tall, 8, 1, true).translate(0, tall / 2 - 1.2, 0), shade = [];
    for (let i = 0; i < beam.attributes.position.count; i++) { const k = 0.4 * (1 - (beam.attributes.position.getY(i) + 1.2) / tall); shade.push(k, k, k); }
    beam.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    this.beam = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.group.add(this.sheet, this.beam);
    scene.add(this.group);
  }
  update(at, time) {
    this.group.visible = !!at;
    if (!at) return;
    this.group.position.set(at.x, at.y, at.z);
    this.sheet.position.y = Math.sin(time * 2.2) * 0.12;
    this.sheet.rotation.set(0, time * 1.3, 0.1);
    this.beam.material.opacity = 0.8 + Math.sin(time * 3) * 0.2;
  }
}

/** The paper on the in-game display. It stays long enough to read, and holds still while the game is paused. */
export class PageCard {
  constructor(box) { this.box = box; this.queue = []; this.left = 0; }
  show(pages) { this.queue.push(...pages); }
  clear() { this.queue = []; this.left = 0; this.box.hidden = true; }
  update(dt) {
    if (this.left > 0) {
      this.left -= dt;
      this.box.style.opacity = Math.min(1, Math.max(0, this.left / 0.5));
      if (this.left <= 0) this.box.hidden = true;
      return;
    }
    const page = this.queue.shift();
    if (!page) return;
    this.left = 5 + page.text.join(' ').split(/\s+/).length * 0.27;
    this.box.replaceChildren(el('small', '', page.secret ? 'A page that is not in the story' : `Page ${PAGES.indexOf(page) + 1} of ${PAGES.filter((p) => !p.secret).length}`), el('b', '', page.title), el('i', '', page.from), ...paragraphs(page));
    this.box.hidden = false; this.box.style.opacity = 1;
    this.box.animate([{ transform: 'translateX(115%) rotate(6deg)' }, { transform: 'rotate(1deg)' }], { duration: 260, easing: 'ease-out' });
  }
}

/** The Story tab: every page you have, in order. */
export class StoryTab {
  /** photo(name, canvas): takes the picture that goes with a page. */
  constructor(story, photo, $) {
    Object.assign(this, { story, photo, $ });
    this.chosen = null;
    this.rows = PAGES.map((page, i) => {
      const b = el('button');
      b.append(el('small', '', page.secret ? '?' : i + 1), el('span'));
      b.addEventListener('click', () => { this.chosen = page; this.fill(); });
      $('pagelist').append(b);
      return b;
    });
    this.badge();
  }
  badge() {
    const n = this.story.unread.length;
    this.$('t-story').replaceChildren('Story', ...(n ? [el('small', '', `${n} new`)] : []));
  }
  /** Opening the tab starts at the first page you haven't read. */
  open() { this.chosen = this.story.unread[0] ?? this.chosen ?? PAGES[0]; this.fill(); }
  fill() {
    const { story, chosen, $ } = this, have = story.has(chosen.id);
    story.open(chosen.id);
    this.badge();
    $('pagecount').textContent = `${story.count.have} of ${story.count.all} pages found`;
    PAGES.forEach((page, i) => {
      const b = this.rows[i], open = story.has(page.id);
      b.hidden = !!page.secret && !open;
      b.lastElementChild.textContent = open ? page.title : '???';
      b.classList.toggle('locked', !open); b.classList.toggle('new', open && !story.read.has(page.id));
      b.setAttribute('aria-pressed', page === chosen);
    });
    $('page').classList.toggle('locked', !have);
    $('pagephoto').hidden = !have;
    $('pagetitle').textContent = have ? chosen.title : '???';
    $('pagefrom').textContent = have ? chosen.from : '';
    $('pagetext').replaceChildren(...(have ? paragraphs(chosen) : [el('p', '', HINTS[chosen.how])]));
    if (have) this.photo(chosen.photo, $('pagephoto'));
  }
}
