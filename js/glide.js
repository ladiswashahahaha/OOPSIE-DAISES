// Takes the snap out of a pose. A figure is posed from what it is doing, so the moment that changes, an arm can be
// somewhere else from one picture to the next. This lets the arm travel there in a few pictures instead.
// Whatever already moved smoothly is left exactly as it was, so nothing lags behind.
import * as THREE from 'three';

const TURN = 0.35, MOVE = 0.1, GROW = 0.2; // a jump is at least this many radians, metres or times its size in one picture,
const SUDDEN = 2.5;                       // and this many times more than the picture before
const DONE = 0.004;
const q = new THREE.Quaternion(), v = new THREE.Vector3(), NONE = new THREE.Quaternion();

export class Glide {
  /**
   * parts: the objects to look after. time: seconds until a jump is as good as made up for.
   * move, grow: whether to do that for places and sizes too. far: anything that jumps further than this was put somewhere else.
   */
  constructor(parts, { time = 0.12, move = true, grow = false, far = 4 } = {}) {
    this.rate = 4 / time; this.move = move; this.grow = grow; this.far = far;
    this.parts = parts.map((o) => ({
      o, q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), // the pose it should have
      dq: new THREE.Quaternion(), dp: new THREE.Vector3(), ds: new THREE.Vector3(),        // what is still left of the jump
      turning: false, moving: false, growing: false, spin: 0, pace: 0, swell: 0,
    }));
    this.fresh = true;
  }
  /** It is somebody else now, or was out of sight: no travelling from the old pose. */
  reset() { this.restore(); this.fresh = true; for (const a of this.parts) { a.turning = a.moving = a.growing = false; a.spin = a.pace = a.swell = 0; } }
  /** Before posing: takes this off again, for poses that build on the last one. */
  restore() {
    for (const a of this.parts) {
      if (a.turning) a.o.quaternion.copy(a.q);
      if (a.moving) a.o.position.copy(a.p);
      if (a.growing) a.o.scale.copy(a.s);
    }
  }
  /** After posing. */
  update(dt) {
    if (dt <= 0 && !this.fresh) dt = 1e-4; // time stands still: keep what there is
    const left = Math.exp(-this.rate * dt), few = Math.max(1, dt * 60); // few: a slow picture may turn further
    for (const a of this.parts) {
      const { o } = a;
      if (!this.fresh) {
        const turn = o.quaternion.angleTo(a.q), step = o.position.distanceTo(a.p), put = this.move && step > this.far;
        if (put) { a.turning = a.moving = false; a.dq.identity(); a.dp.set(0, 0, 0); a.spin = a.pace = 0; } // it doesn't turn there either
        else if (turn > TURN * few && turn > a.spin * dt * SUDDEN) { // from where it looked to be, to where it should be
          q.copy(o.quaternion).invert(); a.dq.multiply(a.q).multiply(q); a.turning = true; a.spin = 0;
        } else a.spin = turn / Math.max(dt, 1e-3);
        if (this.move && !put) {
          if (step > MOVE * few && step > a.pace * dt * SUDDEN) { a.dp.add(a.p).sub(o.position); a.moving = true; a.pace = 0; } else a.pace = step / Math.max(dt, 1e-3);
        }
        if (this.grow) {
          const step = o.scale.distanceTo(a.s);
          if (step > GROW * few * a.s.x && step > a.swell * dt * SUDDEN) { a.ds.add(a.s).sub(o.scale); a.growing = true; a.swell = 0; } else a.swell = step / Math.max(dt, 1e-3);
        }
      }
      a.q.copy(o.quaternion); a.p.copy(o.position); a.s.copy(o.scale);
      if (a.turning) {
        a.dq.slerp(NONE, 1 - left);
        if (a.dq.angleTo(NONE) < DONE) { a.turning = false; a.dq.identity(); } else o.quaternion.premultiply(a.dq);
      }
      if (a.moving) { a.dp.multiplyScalar(left); if (a.dp.lengthSq() < DONE * DONE) { a.moving = false; a.dp.set(0, 0, 0); } else o.position.add(a.dp); }
      if (a.growing) { a.ds.multiplyScalar(left); if (a.ds.lengthSq() < DONE * DONE) { a.growing = false; a.ds.set(0, 0, 0); } else o.scale.add(v.copy(a.ds)); }
    }
    this.fresh = false;
  }
}
