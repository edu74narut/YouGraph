export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function nodeSize(zoom: number, person: boolean, active: boolean) {
  return Math.min(21, Math.max(2.7, (person ? 10 : 7) * zoom ** 0.7)) + (active ? 2 : 0);
}
export function nameSize(zoom: number) {
  return Math.round(Math.min(15, Math.max(10, 12 * zoom ** 0.2)) * 2) / 2;
}
export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (Array.from(parts[0] ?? '')[0] ?? '') +
    (parts.length > 1 ? (Array.from(parts.at(-1)!)[0] ?? '') : '')
  );
}
export function glyphFit(width: number, height: number, radius: number) {
  return Math.min(1, (2 * Math.max(0, radius - 1.8)) / Math.max(1, Math.hypot(width, height)));
}

// Screen-space grid. A long label occupies every bucket that its ink can reach.
export class LabelGrid {
  private cells = new Map<number, Box[]>();
  private cellSize = 40;
  private keys(box: Box) {
    const keys: number[] = [];
    for (
      let y = Math.floor(box.top / this.cellSize);
      y <= Math.floor(box.bottom / this.cellSize);
      y++
    )
      for (
        let x = Math.floor(box.left / this.cellSize);
        x <= Math.floor(box.right / this.cellSize);
        x++
      )
        keys.push(y * 65536 + x);
    return keys;
  }
  overlaps(box: Box) {
    return this.keys(box).some((key) =>
      this.cells
        .get(key)
        ?.some(
          (other) =>
            box.left < other.right &&
            box.right > other.left &&
            box.top < other.bottom &&
            box.bottom > other.top,
        ),
    );
  }
  add(box: Box) {
    for (const key of this.keys(box)) {
      const bucket = this.cells.get(key);
      if (bucket) bucket.push(box);
      else this.cells.set(key, [box]);
    }
  }
}
