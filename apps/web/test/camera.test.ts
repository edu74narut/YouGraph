import { describe, expect, it } from 'vitest';
import { Camera } from '../src/camera';

function position(camera: Camera) {
  return [camera.x, camera.y, camera.scale];
}

describe('câmera do mapa', () => {
  it('mantém a coordenada espacial sob o cursor inclusive nos limites de zoom', () => {
    const camera = new Camera();
    camera.drag(-320, 170, 20);
    const x = 100,
      y = -75,
      worldX = (x - camera.x) / camera.scale,
      worldY = (y - camera.y) / camera.scale;
    for (const factor of [0.4, 0.01, 1.2, 50]) {
      camera.zoom(factor, x, y, 0, true);
      expect(camera.x + worldX * camera.scale).toBeCloseTo(x);
      expect(camera.y + worldY * camera.scale).toBeCloseTo(y);
      expect(camera.scale).toBeGreaterThanOrEqual(0.35);
      expect(camera.scale).toBeLessThanOrEqual(4);
    }
  });
  it('permite deslocamento livre, desacelera e centraliza mesmo depois de ultrapassar a cena', () => {
    const camera = new Camera();
    camera.drag(-2000, 3000, 16);
    camera.advance(0, 16, false, false);
    const x = camera.x;
    camera.advance(0, 16, false, false);
    expect(camera.x).toBeLessThan(x);
    expect(Math.abs(camera.x - x)).toBeLessThan(Math.abs(x + 2000));
    for (let frame = 0; frame < 100; frame++) camera.advance(0, 16, false, false);
    expect(camera.moving).toBe(false);
    camera.center(0, 1000, false);
    camera.advance(900, 16, false, false);
    expect([camera.x, camera.y, camera.scale]).toEqual([0, 0, 1]);
  });

  it.each([0.35, 1, 4])('interpola o retorno ao centro a partir do zoom %s', (scale) => {
    const camera = new Camera();
    camera.zoomTo(scale, 0, 0);
    camera.drag(240, -160, 16);
    camera.center(100, 1000, false);
    expect(position(camera)).toEqual([240, -160, scale]);

    camera.advance(260, 16, false, false);
    expect(camera.x).toBeGreaterThan(0);
    expect(camera.x).toBeLessThan(240);
    expect(camera.y).toBeGreaterThan(-160);
    if (scale !== 1) expect(Math.abs(camera.scale - 1)).toBeLessThan(Math.abs(scale - 1));

    camera.center(600, 1000, false);
    camera.advance(1000, 16, false, false);
    expect(position(camera)).toEqual([0, 0, 1]);
  });

  it('permite assumir o controle do pan a partir do quadro atual', () => {
    const camera = new Camera();
    camera.drag(-160, 50, 16);
    camera.center(0, 1000, false);
    camera.advance(260, 16, false, false);
    const [x, y] = position(camera);
    camera.stop();
    camera.drag(-32, 12, 16);
    camera.advance(1400, 16, true, false);
    expect(position(camera)).toEqual([x! - 32, y! + 12, 1]);
  });

  it('interrompe a centralização com zoom e acumula pedidos com a mesma âncora', () => {
    const camera = new Camera();
    camera.drag(-150, -90, 16);
    camera.center(0, 1000, false);
    camera.advance(200, 16, false, false);
    const [x, y] = position(camera);
    const anchorX = 70;
    const anchorY = -40;
    camera.zoom(1.25, anchorX, anchorY, 200, false);
    camera.zoom(1.25, anchorX, anchorY, 200, false);
    camera.advance(280, 16, false, false);
    expect(camera.scale).toBeGreaterThan(1);
    expect(camera.scale).toBeLessThan(1.25 ** 2);
    expect((anchorX - camera.x) / camera.scale).toBeCloseTo(anchorX - x!);
    expect((anchorY - camera.y) / camera.scale).toBeCloseTo(anchorY - y!);
    camera.advance(1000, 16, false, false);
    expect(camera.scale).toBe(1.25 ** 2);
  });

  it('aplica o destino imediatamente com movimento reduzido', () => {
    const camera = new Camera();
    camera.zoom(20, 50, -30, 0, true);
    expect(position(camera)).toEqual([-150, 90, 4]);
    camera.center(1, 1000, true);
    expect(position(camera)).toEqual([0, 0, 1]);

    camera.zoom(0.001, 0, 0, 2, false);
    camera.advance(16, 16, false, true);
    expect(camera.scale).toBe(0.35);
  });
});
