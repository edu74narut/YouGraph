import { describe, expect, it } from 'vitest';
import { Camera } from '../src/camera';

describe('câmera do mapa', () => {
  it('mantém a coordenada espacial sob o cursor inclusive nos limites de zoom', () => {
    const camera = new Camera();
    camera.drag(-320, 170, 20);
    const x = 100,
      y = -75,
      worldX = (x - camera.x) / camera.scale,
      worldY = (y - camera.y) / camera.scale;
    for (const factor of [0.4, 0.01, 1.2, 50]) {
      camera.zoomAt(factor, x, y);
      expect(camera.x + worldX * camera.scale).toBeCloseTo(x);
      expect(camera.y + worldY * camera.scale).toBeCloseTo(y);
      expect(camera.scale).toBeGreaterThanOrEqual(0.35);
      expect(camera.scale).toBeLessThanOrEqual(4);
    }
  });
  it('permite deslocamento livre, desacelera e centraliza mesmo depois de ultrapassar a cena', () => {
    const camera = new Camera();
    camera.drag(-2000, 3000, 16);
    camera.coast(16);
    const x = camera.x;
    camera.coast(16);
    expect(camera.x).toBeLessThan(x);
    expect(Math.abs(camera.x - x)).toBeLessThan(Math.abs(x + 2000));
    for (let frame = 0; frame < 100; frame++) camera.coast(16);
    expect(camera.moving).toBe(false);
    camera.center();
    expect([camera.x, camera.y, camera.scale]).toEqual([0, 0, 1]);
  });
});
