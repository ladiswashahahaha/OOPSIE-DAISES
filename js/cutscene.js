// Plays short scenes: a few camera shots in a row, with black bars, a name and a way to skip. No graphics in here.
// battle.js has one Cutscene as `scene`. While it plays you can't move, shoot or be hurt (main.js asks `holds`),
// and everybody watches and skips for themselves, so it never stops the world for a friend.
//
// A script is { shots, time, step, name, room, figure, skipped, done }. Only shots is needed:
//   shots:   [{ until, fov, view(t, k) }], one after the other. until: the second it ends. k runs 0 to 1 during the shot.
//            view gives { at, look, roll }: where the camera is and what it looks at.
//   time():  what second the scene is at. Without it the scene keeps its own time.
//   step(dt, t): moves whatever has to move, 120 times a second.
//   name:    { big, small, from }, shown from that second on.
//   room:    a three.js scene to film instead of the arena.
//   figure:  false to leave your own character out of the picture.
//   skipped(): you pressed skip. done(): it's over, skipped or not; comes first.
//   dropped(): it never got to its end, because something else started. Put away what you put on the page.
const SOON = 0.4; // seconds before you can skip, so a key you were already hitting doesn't do it

export class Cutscene {
  script = null; clock = 0;
  play(script) { this.clear(); this.script = script; this.clock = 0; }
  clear() { const { script } = this; this.script = null; script?.dropped?.(); }
  /** You are watching, and can't do anything else. */
  get holds() { return !!this.script; }
  get t() { return this.script?.time ? this.script.time() : this.clock; }
  get length() { return this.script.shots.at(-1).until; }
  get skippable() { return this.holds && this.clock > SOON; }
  get name() { const { name } = this.script ?? {}; return name && this.t >= name.from ? name : null; }
  get room() { return this.script?.room ?? null; }
  get figure() { return this.holds && this.script.figure !== false; }
  step(dt) {
    if (!this.script) return;
    this.clock += dt;
    if (!(this.t < this.length)) this.end(); else this.script.step?.(dt, this.t);
  }
  end() { const { script } = this; this.script = null; script.done?.(); }
  /** Returns whether there was anything to skip. */
  skip() {
    if (!this.skippable) return false;
    const { script } = this;
    this.end();
    script.skipped?.();
    return true;
  }
  /** Where the camera is, or null: { x, y, z, yaw, pitch, roll, fov }. */
  film() {
    if (!this.script) return null;
    const { shots } = this.script, t = Math.max(0, Math.min(this.length, this.t)), n = Math.max(0, shots.findIndex((s) => t <= s.until));
    const shot = shots[n], start = shots[n - 1]?.until ?? 0, { at, look, roll = 0 } = shot.view(t, (t - start) / (shot.until - start));
    const dx = look.x - at.x, dy = look.y - at.y, dz = look.z - at.z;
    return { ...at, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), roll, fov: shot.fov ?? 60 };
  }
}
