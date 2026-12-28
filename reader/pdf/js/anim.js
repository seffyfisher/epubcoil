// Small math / easing / damping helpers shared by the shelf and the reader.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, x) => {
  const t = invLerp(a, b, x);
  return t * t * (3 - 2 * t);
};

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

/** Window of a timeline: returns eased 0..1 progress of `time` inside [start, start+dur]. */
export function seg(time, start, dur, ease = (x) => x) {
  return ease(clamp((time - start) / dur, 0, 1));
}

/**
 * Critically damped smoothing (Game Programming Gems 4, "SmoothDamp").
 * `state` is an object holding the velocity in `state.v`.
 */
export function smoothDamp(current, target, state, smoothTime, dt) {
  smoothTime = Math.max(0.0001, smoothTime);
  if (dt <= 0) return current;
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (state.v + omega * change) * dt;
  state.v = (state.v - omega * temp) * exp;
  let out = target + (change + temp) * exp;
  if (target - current > 0 === out > target) {
    out = target;
    state.v = 0;
  }
  return out;
}

export { hash01, rng } from '../../js/random.js';

export const now = () => performance.now() / 1000;
