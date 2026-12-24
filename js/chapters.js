// The page in the menu where you pick a level of the campaign. How far you are is in Record, in campaign.js.
import { LEVELS } from './levels.js';
import { rating } from './campaign.js';
import { CAMPAIGN } from './guns.js';

const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
/** 75.4 as 1:15.4 */
export const clockOf = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export class Chapters {
  /** go(n): play level n. ending(): watch the ending again. */
  constructor(record, { play, go, ending, $ }) {
    Object.assign(this, { record, play, $, open: false });
    $('chaptersback').addEventListener('click', () => this.back());
    $('chaptersgo').addEventListener('click', () => go(this.next));
    $('chaptersend').addEventListener('click', ending);
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open) this.back(); });
    this.cards = LEVELS.map((l, i) => {
      const b = el('button', 'chapter');
      b.addEventListener('click', () => go(i + 1));
      return b;
    });
    $('chapterlist').replaceChildren(...this.cards);
  }
  /** The one the big button starts: the first you haven't finished. */
  get next() { const { record } = this; return record.done ? 1 : record.open; }
  show() {
    const { $, record } = this;
    this.open = true; $('chapters').hidden = false; $('menu').classList.add('arming');
    this.cards.forEach((b, i) => {
      const l = LEVELS[i], best = record.best[i + 1], shut = i + 1 > record.open;
      b.disabled = shut; b.classList.toggle('done', !!best);
      b.replaceChildren(el('i', '', i + 1), el('b', '', shut ? '???' : l.name), el('span', '', shut ? 'Finish the one before it first.' : l.line), el('small', '', best ? `Best time ${clockOf(best.seconds)}` : shut ? '' : 'Not finished yet'));
    });
    $('chaptersgo').textContent = record.done ? 'From the start' : record.open > 1 ? `Go on with level ${record.open}` : 'Start';
    $('chaptersend').hidden = !record.done;
    $('chapterstape').textContent = record.done ? `You won. All ${CAMPAIGN.length} guns are yours for good: look for them in The Garden, between waves.` : `Win it, and all ${CAMPAIGN.length} of its guns are yours for good, in waves too.`;
    $('chaptersgo').focus({ preventScroll: true, focusVisible: false });
  }
  close() { if (!this.open) return; this.open = false; this.$('chapters').hidden = true; this.$('menu').classList.remove('arming'); }
  back() { this.close(); this.play('page'); }
}
/** The lines under a finished level. */
export function summary(run, record) {
  const best = record.best[run.n];
  return `${rating(run, run.par)}. Time ${clockOf(run.seconds)}${best && best.seconds < run.seconds ? `, best ${clockOf(best.seconds)}` : ''}. ${run.kills} destroyed, ${run.freed} of ${run.friends} coworkers freed, ${run.deaths ? `${run.deaths} ${run.deaths === 1 ? 'restart' : 'restarts'}` : 'no restarts'}.`;
}
