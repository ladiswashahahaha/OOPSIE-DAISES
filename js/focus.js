// Walking through the menus with a controller: which button is next in a direction, pressing it, and typing codes.
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** The best box to go to from another one, or -1. Boxes are { left, right, top, bottom }. What is straight ahead wins from what is closer but off to the side. */
export function nextBox(from, boxes, way) {
  const flat = way === 'left' || way === 'right', back = way === 'left' || way === 'up';
  const [near, far, a, b] = flat ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'];
  let best = -1, least = Infinity;
  boxes.forEach((box, i) => {
    const middle = (o) => (o[near] + o[far]) / 2, ahead = back ? middle(from) - middle(box) : middle(box) - middle(from);
    const gap = Math.max(0, back ? from[near] - box[far] : box[near] - from[far]);
    const overlap = Math.min(from[b], box[b]) - Math.max(from[a], box[a]), aside = overlap > 0 ? 0 : -overlap;
    if (ahead < 2 || (overlap <= 0 && gap <= 0 && ahead < aside)) return;
    const off = Math.abs((from[a] + from[b]) / 2 - (box[a] + box[b]) / 2), cost = gap + (overlap > 0 ? 0 : 20 + aside * 3) + off * 0.3 + ahead * 0.1;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

export class Focus {
  /** root(): the part of the page you can walk through right now. first(items): where to begin. */
  constructor(root, first) { Object.assign(this, { root, first, box: null, place: null }); }
  get items() {
    return [...this.root().querySelectorAll('button, input')].filter((e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  }
  get at() { const e = document.activeElement; return e && e !== document.body && this.root().contains(e) && !e.disabled && e.getClientRects().length ? e : null; }
  boxOf(e) { return (e.classList.contains('spot') ? e.querySelector('span') : e).getBoundingClientRect(); }
  go(e) {
    if (!e) return;
    e.focus({ preventScroll: true, focusVisible: true });
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.box = this.boxOf(e); this.place = this.root();
  }
  /** Makes sure something has the focus. If what had it is gone, that is whatever is closest to where it was. */
  settle() {
    if (this.at) return this.at;
    const { items } = this;
    if (!items.length) return null;
    let next = null;
    if (this.box && this.place === this.root()) {
      const middle = (b) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2], [x, y] = middle(this.box), away = (e) => { const [u, v] = middle(this.boxOf(e)); return Math.hypot(u - x, v - y); };
      next = items.reduce((a, b) => (away(b) < away(a) ? b : a));
    }
    this.go(next ?? this.first(items) ?? items[0]);
    return this.at;
  }
  move(way) {
    const had = this.at, now = this.settle();
    if (!now || !had) return; // the first push only shows where you are
    if (now.type === 'range' && (way === 'left' || way === 'right')) {
      const step = Number(now.step), jump = Math.max(step, Math.round((now.max - now.min) / 24 / step) * step);
      now.value = Number(now.value) + (way === 'left' ? -jump : jump);
      now.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const others = this.items.filter((e) => e !== now), next = nextBox(this.boxOf(now), others.map((e) => this.boxOf(e)), way);
    if (next >= 0) this.go(others[next]);
  }
}

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm-'];
/** Letters to pick with a controller, for room codes, names and map codes. */
export class Keypad {
  constructor(play) {
    this.play = play; this.input = null;
    this.box = el('div'); this.box.id = 'keypad'; this.box.hidden = true;
    const plate = el('div', 'plate'), key = (text, run, className = '') => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', run); return b; };
    this.text = el('output'); this.name = el('h2');
    const rows = ROWS.map((row) => { const line = el('div'); line.append(...[...row].map((c) => key(c.toUpperCase(), () => this.type(c)))); return line; });
    const last = el('div'); last.append(key('Space', () => this.type(' ')), key('Delete', () => this.set(this.input.value.slice(0, -1))), key('Empty', () => this.set('')), key('Done', () => this.done(), 'go'));
    plate.append(this.name, this.text, ...rows, last); this.box.append(plate); document.body.append(this.box);
  }
  get open() { return !!this.input; }
  show(input) { this.input = input; this.name.textContent = input.getAttribute('aria-label') ?? input.closest('label')?.firstChild.textContent.trim() ?? ''; this.box.hidden = false; this.text.textContent = input.value; }
  set(value) { this.input.value = value.slice(0, this.input.maxLength > 0 ? this.input.maxLength : 40); this.input.dispatchEvent(new Event('input', { bubbles: true })); this.text.textContent = this.input.value; this.play('page'); }
  type(c) { this.set(this.input.value + c); }
  close() { const { input } = this; this.input = null; this.box.hidden = true; input?.focus({ preventScroll: true }); }
  /** Finished: sends the form it belongs to, if any. */
  done() { const { input } = this; this.close(); input.form?.requestSubmit(); }
}
