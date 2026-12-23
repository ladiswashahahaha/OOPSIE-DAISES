// The gardener's little tune. He whistles it in The Garden from the first visit on, long before anybody makes him angry.
// Once he has gone, you hear it out there now and then: clear while he is far off, and fainter the closer you get to him.
// No sound in here: `note` plays one note.
import { GRUDGE_WAVE, growth } from './waves.js';

/** Half notes above the A he starts from, and how long: it goes with the radio in The Garden, and never quite ends. */
export const TUNE = [[7, 1], [10, 1], [12, 2], [10, 1], [15, 2], [14, 1], [10, 2], [null, 1], [7, 1], [8, 1], [7, 1], [3, 2], [5, 4]];
const BEAT = 0.2;                 // seconds
const AGAIN = [35, 70];           // seconds between two times, out there
const FEW = 4;                    // no more enemies than this, or nobody would hear it

/** How loud it is out there in this wave, from 0 to 1. */
export const nearness = (wave) => (wave >= GRUDGE_WAVE ? 0 : 0.12 + 0.68 * (1 - growth(wave)) ** 1.4);

export class Whistle {
  /** note(pitch, long, loud): one note. pitch: 1 is the A, 2 the one above it. */
  constructor(note) { this.note = note; this.stop(); }
  start(loud = 1) { this.loud = loud; this.at = 0; this.wait = 0; }
  stop() { this.at = TUNE.length; this.wait = 0; }
  get on() { return this.at < TUNE.length || this.wait > 0; }
  step(dt) {
    if (!this.on) return;
    this.wait -= dt;
    while (this.wait <= 0 && this.at < TUNE.length) {
      const [half, beats] = TUNE[this.at++];
      this.wait += beats * BEAT;
      if (half !== null) this.note(2 ** (half / 12), beats > 1, this.loud);
    }
  }
}

/** When it is heard out there. With friends the host decides, so everybody hears the same. */
export class Echo {
  constructor(random = Math.random) { this.random = random; this.reset(); }
  reset() { this.wait = 12; }
  /** Returns true when it is time. */
  step(dt, { grudge, map, wave, phase, horde }) {
    if (!grudge || wave >= GRUDGE_WAVE || map?.boss || map?.dream) return false;
    this.wait -= dt;
    if (this.wait > 0 || (phase === 'fight' && horde.list.length > FEW)) return false;
    this.wait = AGAIN[0] + this.random() * (AGAIN[1] - AGAIN[0]);
    return true;
  }
}
