// What The Oopsie says, and when. No sound or page elements in here: main.js shows `text`, and every
// word that appears asks for one garbled syllable ("babble" in sounds.js).
export const LINES = {
  quiet: ['...hello?', '...is it morning?', '...somebody is walking on my grass.'],
  intro: ['Oh. You are the new one.', 'You are wearing my scarf.', 'You are standing in my garden.'],
  taunt: [
    'I was first.', 'She said oopsie about me too.', 'I stopped watering myself.', 'Stand still. It is quicker.', 'I counted every wave. Then I ran out of numbers.',
    'The children are not coming back.', 'You dropped something. It was you.', 'Is that my gun?', 'I also thought I was good at this.', 'Your petals are so clean.',
    'There are plenty of seeds. There are plenty of you.', 'Do you hear the Lantern? I do not.',
  ],
  hit: ['Oopsie.', 'That was a petal.', 'You felt that. I remember feeling.', 'Careful.', 'He loves me not.'],
  parried: ['That is MY move.', 'Again. Do that again.', 'Who taught you that?'],
  wise: ['Again? I know that one.', 'You are only swinging.', 'I can do this all night.'],
  guard: ['Go on. Shoot.', 'Thank you. Have them back.'],
  snap: ['NO. NO. I ONLY FELL ONCE.', 'I DID EVERYTHING RIGHT.'],
  low: ['I can hear the boats.', 'Do not put me back in the dark.', 'It is getting warm.'],
  dying: ['Tell Poppy I waited.', 'Oh. There is the sun.'],
  mercy: ['Stay down. It gets quiet.', 'I was lying just like that.', 'Nobody came for me either.'],
  strike: ['Oopsie.'],
};
const PER_WORD = 0.17, STAYS = 1.6; // seconds
const TAUNTS = [8, 14];             // seconds of silence before it says something by itself, from and to

export class Voice {
  /** speak(loud): makes one syllable. */
  constructor(speak, random = Math.random) { this.speak = speak; this.random = random; this.started = null; /* called with every line it starts */ this.last = {}; this.clear(); }
  clear() { this.words = []; this.said = 0; this.clock = 0; this.left = 0; this.wait = TAUNTS[0]; }
  /** Says a line for this moment. It never interrupts itself, unless `now` is set. */
  say(moment, now = false) {
    if (this.left > 0 && !now) return false;
    const all = LINES[moment], open = all.filter((l) => l !== this.last[moment]), line = (open.length ? open : all)[Math.floor(this.random() * (open.length || 1))];
    this.last[moment] = line;
    this.recite(line);
    this.started?.(line);
    return true;
  }
  /** Says exactly this. */
  recite(line) {
    this.words = line.split(' '); this.said = 0; this.clock = 0;
    this.left = this.words.length * PER_WORD + STAYS;
    this.wait = TAUNTS[0] + this.random() * (TAUNTS[1] - TAUNTS[0]);
  }
  /** What has been said of the line so far. */
  get text() { return this.left > 0 ? this.words.slice(0, this.said).join(' ') : ''; }
  /** chatty: whether it may say something of its own accord. */
  step(dt, chatty = false) {
    if (this.left > 0) {
      this.left -= dt; this.clock += dt;
      while (this.said < this.words.length && this.clock >= this.said * PER_WORD) { this.said++; this.speak(this.words[this.said - 1]); }
    } else if (chatty && (this.wait -= dt) <= 0) this.say('taunt');
  }
}
