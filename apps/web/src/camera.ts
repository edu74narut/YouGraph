const clampScale = (scale: number) => Math.min(4, Math.max(0.35, scale));
export const easeInOut = (progress: number) => progress ** 2 * (3 - 2 * progress);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

type CameraMotion = {
  started: number;
  duration: number;
  scale: number;
} & (
  | { kind: 'center'; x: number; y: number }
  | { kind: 'zoom'; target: number; anchorX: number; anchorY: number }
);

/** Coordinates are CSS pixels relative to the centre of the viewport. */
export class Camera {
  x = 0;
  y = 0;
  scale = 1;
  private vx = 0;
  private vy = 0;
  private motion?: CameraMotion;

  get moving() {
    return Math.abs(this.vx) + Math.abs(this.vy) > 0.005;
  }
  stop() {
    this.vx = this.vy = 0;
    this.motion = undefined;
  }
  reset() {
    this.stop();
    this.x = this.y = 0;
    this.scale = 1;
  }
  center(now: number, span: number, immediate: boolean) {
    if (immediate) {
      this.reset();
      return;
    }
    if (this.motion?.kind === 'center') return;
    this.stop();
    if (!this.x && !this.y && this.scale === 1) return;
    const distance = Math.hypot(this.x, this.y) / span + Math.abs(Math.log(this.scale)) * 0.65;
    this.motion = {
      kind: 'center',
      started: now,
      duration: 500 + 400 * Math.min(1, distance),
      x: this.x,
      y: this.y,
      scale: this.scale,
    };
  }
  zoom(factor: number, anchorX: number, anchorY: number, now: number, immediate: boolean) {
    const target = clampScale((this.motion?.kind === 'zoom' ? this.motion.target : this.scale) * factor);
    this.stop();
    if (immediate) this.zoomTo(target, anchorX, anchorY);
    else if (this.scale !== target) {
      this.motion = {
        kind: 'zoom', started: now, duration: 180, scale: this.scale, target, anchorX, anchorY,
      };
    }
  }
  advance(now: number, elapsed: number, dragging: boolean, reduced: boolean) {
    const motion = this.motion;
    if (motion) {
      const progress = reduced ? 1 : Math.min(1, Math.max(0, (now - motion.started) / motion.duration));
      if (motion.kind === 'center') {
        const amount = easeInOut(progress);
        this.x = motion.x * (1 - amount);
        this.y = motion.y * (1 - amount);
        this.scale = mix(motion.scale, 1, amount);
        if (progress === 1) this.reset();
      } else {
        const amount = 1 - (1 - progress) ** 3;
        this.zoomTo(
          progress === 1 ? motion.target : mix(motion.scale, motion.target, amount),
          motion.anchorX,
          motion.anchorY,
        );
      }
      if (progress === 1) this.motion = undefined;
    } else if (!dragging && !reduced) this.coast(elapsed);
  }
  zoomTo(next: number, anchorX: number, anchorY: number) {
    const scale = clampScale(next);
    if (scale === this.scale) return;
    const ratio = scale / this.scale;
    this.x = anchorX - (anchorX - this.x) * ratio;
    this.y = anchorY - (anchorY - this.y) * ratio;
    this.scale = scale;
  }
  drag(dx: number, dy: number, elapsed: number) {
    this.x += dx;
    this.y += dy;
    this.vx = Math.max(-2, Math.min(2, dx / Math.max(8, elapsed)));
    this.vy = Math.max(-2, Math.min(2, dy / Math.max(8, elapsed)));
  }
  private coast(elapsed: number) {
    if (!this.moving) return;
    const decay = Math.exp(-elapsed / 100);
    this.x += this.vx * 100 * (1 - decay);
    this.y += this.vy * 100 * (1 - decay);
    this.vx *= decay;
    this.vy *= decay;
  }
}
