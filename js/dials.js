// The two gauges at the bottom of the screen: health as a daisy that loses its petals, and the speedometer.
// Both are drawn pixel by pixel on tiny canvases, so they match the look of the game.

export const TOO_FAST = 120;       // km/h where the speedometer starts to panic
const CALM_AGAIN = 112;            // it stops a little below that, so it doesn't flicker on and off at the line
const DIAL_END = 180;              // the needle hits its pin here; the number keeps counting
const FLASH = 0.9;                 // seconds per flash of the warning. Keep it slow: fast flashing can cause seizures
const WARNINGS = ['PLEASE SLOW DOWN', 'PLEASE STOP'];
const PETAL_WORTH = 10, FEWEST = 6, MOST = 20;

/** One petal for every 10 health you can have, so a bigger maximum grows a fuller flower. */
export const petalCount = (max) => Math.max(FEWEST, Math.min(MOST, Math.round(max / PETAL_WORTH)));
/** How much of petal number i is left, 0 to 1. The last petal goes first. */
export const petalLeft = (health, max, i) => Math.max(0, Math.min(1, (health / max) * petalCount(max) - i));
/** How far round the dial the needle points, 0 to 1. */
export const needleAt = (kmh) => Math.max(0, Math.min(1, kmh / DIAL_END));

/** Decides when the speedometer complains, and what it says. */
export class SpeedAlarm {
  constructor() { this.on = false; this.time = 0; }
  update(kmh, dt) {
    const on = kmh >= (this.on ? CALM_AGAIN : TOO_FAST);
    this.time = on && this.on ? this.time + dt : 0;
    this.on = on;
  }
  get text() { return this.on ? WARNINGS[Math.floor(this.time / FLASH) % WARNINGS.length] : ''; }
  get lit() { return this.on && this.time % FLASH < FLASH * 0.65; }
}

const TAU = Math.PI * 2;
const RED = '#ff2e2e', YELLOW = '#ffd23f', BLUE = '#4fd0ff', TEXT = '#f1edf7';

/** Calls paint(dx, dy, distance, angle) for every pixel and fills in the colour it returns. Angles run clockwise from `start`. */
function pixels(canvas, cx, cy, start) {
  const list = [];
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    list.push([x, y, dx, dy, Math.hypot(dx, dy), (((Math.atan2(dy, dx) - start) % TAU) + TAU) % TAU]);
  }
  const g = canvas.getContext('2d');
  return (paint) => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const [x, y, dx, dy, r, a] of list) {
      const colour = paint(dx, dy, r, a);
      if (colour) { g.fillStyle = colour; g.fillRect(x, y, 1, 1); }
    }
    return g;
  };
}

class Daisy {
  constructor($) {
    this.panel = $('health'); this.number = $('healthnow'); this.max = $('healthmax'); this.note = $('healthnote');
    this.canvas = $('daisy');
    this.paint = pixels(this.canvas, 32, 29, -Math.PI / 2);
    this.falling = []; this.wince = 0; this.last = null; this.drawn = '';
  }

  update({ health, maxHealth, burning }, dt, time) {
    const now = Math.max(0, health), count = petalCount(maxHealth);
    const whole = Math.ceil((now / maxHealth) * count - 0.001);
    if (this.last && this.last.count === count) {
      if (now < this.last.now - 0.5) this.wince = 0.35;
      for (let i = whole; i < this.last.whole; i++) this.drop((i + 0.5) / count * TAU - Math.PI / 2);
    }
    this.last = { now, count, whole };
    this.wince = Math.max(0, this.wince - dt);
    for (const p of this.falling) { p.age += dt; p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.falling = this.falling.filter((p) => p.y < 66);

    const left = now / maxHealth, low = left < 0.35, onFire = burning > 0;
    const mood = now <= 0 ? 'out' : this.wince > 0 ? 'ouch' : low ? 'scared' : left < 0.65 ? 'uneasy' : 'happy';
    const flicker = onFire ? Math.floor(time * 8) % 2 : 0;
    const shown = Math.ceil(now);
    const key = [shown, maxHealth, mood, onFire, flicker, low].join();
    if (key !== this.drawn || this.falling.length || this.hadFalling) this.draw(now, maxHealth, mood, onFire, flicker);
    this.hadFalling = this.falling.length > 0;
    if (key === this.drawn) return;
    this.drawn = key;
    this.number.textContent = shown;
    this.max.textContent = `/ ${Math.round(maxHealth)}`;
    this.note.textContent = now <= 0 ? '' : onFire ? 'ON FIRE' : low ? 'LOW' : '';
    this.panel.dataset.state = low ? 'low' : left < 0.65 ? 'hurt' : 'fine';
    this.panel.classList.toggle('burning', onFire);
  }

  drop(angle) {
    this.falling.push({ x: 32 + Math.cos(angle) * 18, y: 29 + Math.sin(angle) * 18, vx: Math.cos(angle) * 14, vy: Math.min(0, Math.sin(angle) * 20) - 16, age: 0 });
  }

  draw(health, max, mood, onFire, flicker) {
    const count = petalCount(max), step = TAU / count;
    const width = Math.min(6.2, 17 * Math.sin(step / 2) + 0.6);
    const petal = onFire ? (flicker ? '#ffb13d' : '#ff7a2a') : mood === 'scared' ? '#ff9a9a' : TEXT;
    const shade = onFire ? '#c93a10' : mood === 'scared' ? '#b8323c' : '#aaa2bd';
    const g = this.paint((dx, dy, r, a) => {
      if (r < 10.5) return r > 9.3 ? '#8a5a10' : dy > 5 ? '#e0a020' : YELLOW;
      const i = Math.floor(a / step), off = Math.abs(a - (i + 0.5) * step);
      const along = r * Math.cos(off), aside = r * Math.sin(off);
      const inside = (end) => { // a petal: narrow at the heart, round at the tip
        const mid = (10 + end) / 2, half = (end - 10) / 2 + 1.5;
        return ((along - mid) / half) ** 2 + (aside / width) ** 2;
      };
      const left = petalLeft(health, max, i);
      if (left > 0) { const d = inside(12.5 + 13.5 * left); if (d < 1) return d > 0.72 ? shade : petal; }
      return inside(26) < 1 ? '#3a0b10' : null;
    });
    g.fillStyle = '#2a1408';
    const dots = (...list) => { for (const [x, y, w = 1, h = 1] of list) g.fillRect(32 + x, 29 + y, w, h); };
    if (mood === 'out') for (const s of [-6, 3]) dots([s, -4], [s + 2, -4], [s + 1, -3], [s, -2], [s + 2, -2]);
    else if (mood === 'ouch') dots([-6, -4], [-5, -3, 2], [-6, -2], [5, -4], [3, -3, 2], [5, -2]);
    else if (mood === 'scared') dots([-5, -5, 3, 4], [2, -5, 3, 4]);
    else dots([-4, -4, 2, 3], [2, -4, 2, 3]);
    if (mood === 'happy') dots([-5, 1], [4, 1], [-4, 2], [3, 2], [-3, 3, 6]);
    else if (mood === 'uneasy') dots([-3, 3, 6]);
    else if (mood === 'ouch') dots([-2, 1, 4, 4]);
    else dots([-3, 2, 6], [-4, 3], [3, 3], [-5, 4], [4, 4]);
    if (mood === 'scared') { g.fillStyle = TEXT; dots([-4, -4], [3, -4]); }
    for (const p of this.falling) {
      const x = Math.round(p.x + Math.sin(p.age * 9) * 2), y = Math.round(p.y), flat = Math.floor(p.age * 9) % 2;
      g.fillStyle = shade; g.fillRect(x - 3, y - 2, flat ? 7 : 5, flat ? 4 : 6);
      g.fillStyle = petal; g.fillRect(x - 2, y - 1, flat ? 5 : 3, flat ? 2 : 4);
    }
  }
}

const SWEEP = TAU * 0.75;
class Speedometer {
  constructor($) {
    this.box = $('speedo'); this.number = $('speed'); this.warning = $('speedwarning');
    this.paint = pixels($('dial'), 40, 40, Math.PI * 0.75);
    this.alarm = new SpeedAlarm();
    this.needle = 0; this.drawn = null; this.shown = null; this.said = null;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
  }

  update(kmh, dt) {
    const { alarm } = this;
    alarm.update(kmh, dt);
    this.needle += (needleAt(kmh) - this.needle) * (1 - Math.exp(-14 * dt));
    const pinned = this.needle > 0.985 && !this.still.matches ? Math.random() * 0.03 : 0; // rattles against its pin
    const at = Math.round((this.needle - pinned) * 200) / 200;
    if (at !== this.drawn) { this.drawn = at; this.draw(at); }
    const number = Math.round(kmh);
    if (number !== this.shown) { this.shown = number; this.number.textContent = number; }

    const lit = alarm.on && (alarm.lit || this.still.matches);
    const says = alarm.text + lit;
    if (says !== this.said) {
      this.said = says;
      this.warning.textContent = alarm.text;
      this.warning.style.opacity = lit ? 1 : 0;
      this.box.classList.toggle('toofast', alarm.on);
      this.box.classList.toggle('lit', lit);
    }
    if (alarm.on && !this.still.matches) { // the further over the line, the harder it shakes
      const force = Math.min(9, 2.5 + (kmh - TOO_FAST) * 0.07);
      const jolt = (size) => ((Math.random() - 0.5) * 2 * size).toFixed(2);
      this.box.style.transform = `translate(${jolt(force)}px,${jolt(force)}px) rotate(${jolt(force * 0.5)}deg)`;
      this.shaking = true;
    } else if (this.shaking) { this.box.style.transform = ''; this.shaking = false; }
  }

  draw(at) {
    const line = needleAt(TOO_FAST), angle = at * SWEEP;
    this.paint((dx, dy, r, a) => {
      if (r < 5) return r < 3 ? '#0b0a10' : TEXT;
      const turn = a - angle, reach = r * Math.cos(turn);
      if (reach > 0 && r < 31 && Math.abs(r * Math.sin(turn)) < 1.9 - r * 0.035) return TEXT;
      if (a > SWEEP) return null;
      const part = a / SWEEP;
      if (r >= 33 && r < 39) {
        if (part <= at) return part >= line ? RED : part >= line * 0.7 ? YELLOW : BLUE;
        return part >= line ? '#6b1219' : '#2b2838';
      }
      const marks = DIAL_END / 20, near = Math.round(part * marks), off = Math.abs(part * marks - near) / marks * SWEEP * r;
      const big = near % 3 === 0;
      if (r < 32 && r >= (big ? 26 : 29) && off < (big ? 1.1 : 0.6)) return near / marks >= line ? RED : '#a9a4b8';
      return null;
    });
  }
}

export class Dials {
  constructor($) { this.daisy = new Daisy($); this.speedometer = new Speedometer($); this.time = 0; }
  /** health, maxHealth, burning (seconds left on fire), speed in km/h */
  update(state, dt) {
    this.time += dt;
    this.daisy.update(state, dt, this.time);
    this.speedometer.update(state.speed, dt);
  }
}
