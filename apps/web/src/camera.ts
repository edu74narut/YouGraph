/** Coordinates are CSS pixels relative to the centre of the viewport. */
export class Camera {
  x = 0;
  y = 0;
  scale = 1;
  private vx = 0;
  private vy = 0;

  get moving() {
    return Math.abs(this.vx) + Math.abs(this.vy) > 0.005;
  }
  stop() {
    this.vx = this.vy = 0;
  }
  center() {
    this.x = this.y = 0;
    this.scale = 1;
    this.stop();
  }
  zoomAt(factor: number, anchorX: number, anchorY: number) {
    const next = Math.min(4, Math.max(0.35, this.scale * factor));
    const ratio = next / this.scale;
    this.x = anchorX - (anchorX - this.x) * ratio;
    this.y = anchorY - (anchorY - this.y) * ratio;
    this.scale = next;
  }
  drag(dx: number, dy: number, elapsed: number) {
    this.x += dx;
    this.y += dy;
    this.vx = Math.max(-2, Math.min(2, dx / Math.max(8, elapsed)));
    this.vy = Math.max(-2, Math.min(2, dy / Math.max(8, elapsed)));
  }
  coast(elapsed: number) {
    if (!this.moving) return;
    const decay = Math.exp(-elapsed / 100);
    this.x += this.vx * 100 * (1 - decay);
    this.y += this.vy * 100 * (1 - decay);
    this.vx *= decay;
    this.vy *= decay;
  }
}
