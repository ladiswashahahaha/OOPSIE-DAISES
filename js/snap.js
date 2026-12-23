// The gardener has had enough: everything stops, the light goes, and all that is left of him looks at you.
// Then a blink of static, and he is gone. The picture is drawn by hand, very small, so it fits the rest of the game.
const W = 320, H = 180;
/** Seconds: how long everything just stands still, when the eyes open, the first word, how long each takes, and when the static comes and goes. */
export const SNAP = { still: 0.9, eyes: 1.9, words: 3.6, each: 0.27, noise: 6, over: 6.36 };
/** When he has beaten you there is nothing left to say. Ten seconds of it, without a sound. */
export const LOST = { still: 0, eyes: 0.9, words: Infinity, each: 1, noise: 10.9, over: 11.26 };
/** You thought you had won. Static first, then the eyes, and hardly time to read it. Then you are back in there: grudge.js knows how long this takes. */
export const TWIST = { first: 0.36, still: 0, eyes: 0.5, words: 0.95, each: 0.34, noise: 2.5, over: 2.86, loud: true };
export const SAYS = { twist: 'ITS NOT OVER', yours: 'you know what you did', theirs: 'one of you knows what they did' };
export const GRAIN = 9; // pictures of static a second. Few and never bright, so it isn't a flash

/** What he has said of it after this many seconds. */
export const spoken = (line, t, plan = SNAP) => (t < plan.words ? '' : line.split(' ').slice(0, Math.max(0, Math.floor((t - plan.words) / plan.each) + 1)).join(' '));

/** One of his eyes, dot by dot. r: how big. open: 0 to 1. dot(u, v, colour): u to the side, v down, from the middle. what: 'all', or only the 'ball' or the 'iris', for eyes that can look around. */
export function drawEye(r, open, dot, what = 'all') {
  for (let v = -Math.ceil(r); v <= r; v++) for (let u = -Math.ceil(r * 1.25); u <= r * 1.25; u++) {
    const lid = r * 0.92 * open * (1 - (u / (r * 1.25)) ** 2) ** 0.6, iris = Math.hypot(u, v), dark = iris < r * 0.58; // round, with a point at either end
    if (Math.abs(v) > lid || Number.isNaN(lid)) continue;
    const grey = Math.round(74 + 150 * Math.max(0, 1 - iris / (r * 1.45)) - (v < -lid + 2 ? 60 : 0));
    if (what === 'ball' || !dark) { if (what !== 'iris') dot(u, v, `rgb(${grey},${grey - 4},${grey - 6})`); } else dot(u, v, iris < r * 0.34 ? '#000' : iris > r * 0.5 ? '#0c0a0d' : '#1d1a20');
  }
}

export class Snap {
  /** play: makes a sound by name. done: he is gone. */
  constructor($, { play, done }) { Object.assign(this, { play, done, box: $('snap'), on: false, time: 0 }); this.g = this.box.firstElementChild.getContext('2d'); }
  /** yours: was it your click? */
  start(yours) { this.run(SNAP, SAYS[yours ? 'yours' : 'theirs'], this.done); }
  /** It isn't over. */
  twist() { this.run(TWIST, SAYS.twist, () => {}); this.step(0); }
  /** then: after the static. */
  lose(then = () => {}) { this.run(LOST, '', then); this.step(0); }
  run(plan, line, then) {
    Object.assign(this, { plan, line, then, on: true, time: 0, did: 0, drawn: -1 }); this.box.classList.toggle('loud', !!plan.loud);
    this.box.hidden = false; this.box.style.background = 'transparent'; this.g.clearRect(0, 0, W, H); this.box.lastElementChild.textContent = '';
  }
  step(dt) {
    if (!this.on) return;
    const t = (this.time += dt), { g, plan } = this, words = this.line && t < plan.noise ? spoken(this.line, t, plan) : '', p = this.box.lastElementChild;
    if (p.textContent !== words) { p.textContent = words; if (words) this.play(plan.loud ? 'roarLow' : 'mutterLow'); }
    if (t > plan.over) { this.on = false; this.box.hidden = true; this.then(); return; }
    if (t < plan.still) return;
    if (this.did === 0) { this.did = 1; if (this.line) this.play(plan.first ? 'static' : 'lightsout'); }
    this.box.style.background = '#000';
    if (t > plan.noise || t < plan.first) {
      if (this.did === 1 && t > plan.noise) { this.did = 2; this.play('static'); }
      const n = Math.floor(t * GRAIN);
      if (n !== this.drawn) { this.drawn = n; this.grain(); }
      return;
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (t > plan.eyes) this.look(t - plan.eyes);
  }
  /** Two wide eyes in the dark. They don't blink. They come a little closer. */
  look(t) {
    const { g } = this, open = Math.min(1, t / 0.16), near = 1 + Math.min(1, t / 4) * 0.35, r = 11 * near, wide = 33 * near, y = 76;
    const shiver = t > 1.7 ? Math.round(Math.sin(t * 61)) : 0;
    for (const side of [-1, 1]) {
      const x = Math.round(160 + side * wide) + shiver;
      drawEye(r, open, (u, v, colour) => { g.fillStyle = colour; g.fillRect(x + u, y + v, 1, 1); });
      if (open === 1) { g.fillStyle = '#e8e6ea'; g.fillRect(x - Math.round(r * 0.2), y - Math.round(r * 0.22), 2, 2); }
    }
  }
  grain() { grain(this.g); }
}
/** One picture of static. Dark and without contrast, so it never flashes. bands: with stripes through it. */
export function grain(g, bands = 0.12) {
  const picture = g.createImageData(W, H), d = new Uint32Array(picture.data.buffer);
  for (let y = 0; y < H; y++) { const band = Math.random() < bands ? 34 : 0; for (let x = 0; x < W; x += 2) { const v = Math.floor(Math.random() * 96) + band; d[y * W + x] = d[y * W + x + 1] = 0xff000000 | (v << 16) | (v << 8) | v; } }
  g.putImageData(picture, 0, 0);
}
