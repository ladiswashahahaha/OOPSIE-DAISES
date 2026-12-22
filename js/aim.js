// Aiming down sights. No graphics in here; main.js moves the gun and the view, retro.js draws the scope.
// How far each weapon zooms in, and which ones have a scope, is in guns.js (zoom and scope).

export const RAISE = 0.13, RAISE_SCOPE = 0.2; // seconds to bring the gun up to your eye
const SEEN = 0.8;                              // how far up it must be before you look through the scope

export class Aim {
  constructor() { this.reset(); }
  /** Back to the hip at once. */
  reset() { this.time = 0; this.zoom = 1; this.gun = null; this.up = 0; this.share = 0; this.scoped = false; }
  /**
   * wants: the key is down and nothing is in the way. gun: its entry in guns.js. zoomOnly: the player's setting.
   * Afterwards: zoom is how much closer things look, up is how far the gun is at your eye (0 to 1), and
   * scoped is whether you look through a scope.
   */
  step(dt, wants, gun, zoomOnly = false) {
    if (this.gun !== gun.id) { this.gun = gun.id; this.time = 0; } // another gun comes up from the hip; the zoom glides over
    this.time = Math.max(0, Math.min(1, this.time + (wants ? dt : -dt) / (gun.scope ? RAISE_SCOPE : RAISE)));
    const k = this.share = this.time * this.time * (3 - 2 * this.time);
    this.up = zoomOnly && !gun.scope ? 0 : k; // a scope is no use at the hip, so it always comes up
    this.scoped = !!gun.scope && this.time >= SEEN;
    const goal = Math.log(gun.zoom) * k, now = Math.log(this.zoom);
    const next = now + (goal - now) * (1 - Math.exp(-40 * dt));
    this.zoom = Math.abs(next - goal) < 0.002 ? Math.exp(goal) : Math.exp(next);
  }
  /**
   * How much slower the mouse turns you. With a multiplier of 1, things cross the screen as fast as they do
   * from the hip, however far you zoom in; the multiplier goes on top of that.
   */
  slow(multiplier) { return (1 + (multiplier - 1) * this.share) / this.zoom; }
}
