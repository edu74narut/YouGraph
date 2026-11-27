import { describe, it, expect, vi } from 'vitest';
import { glyphFit, initials, LabelGrid, nameSize, nodeSize } from '../src/graphLabels';
describe('geometria do texto em pixels CSS', () => {
  it.each([0.35, 0.5, 1, 2, 4])(
    'mantém a caixa inteira das iniciais dentro do disco a %sx',
    (zoom) => {
      const r = nodeSize(zoom, true, false);
      const width = 2.2 * r,
        height = 1.3 * r;
      const scale = glyphFit(width, height, r);
      expect((Math.hypot(width, height) * scale) / 2).toBeLessThanOrEqual(r - 1.8 + 1e-8);
      expect(nameSize(zoom)).toBeGreaterThanOrEqual(10);
      expect(nameSize(zoom)).toBeLessThanOrEqual(15);
    },
  );
  it('extrai até duas iniciais de nomes compostos, com acentos', () => {
    expect(initials('Ângela Maria dos Santos')).toBe('ÂS');
    expect(initials('Íris')).toBe('Í');
    expect(nameSize(0.5)).toBeLessThan(nameSize(2));
  });
  it('detecta colisão parcial entre células e permite vizinhos separados', () => {
    const grid = new LabelGrid();
    grid.add({ left: -6, right: 122, top: 34, bottom: 55 });
    expect(grid.overlaps({ left: 115, right: 185, top: 45, bottom: 62 })).toBe(true);
    expect(grid.overlaps({ left: 20, right: 85, top: 55, bottom: 73 })).toBe(false);
  });
});

import { graphPainter, denseGraphPainter } from '../src/graphPainter';
import type { AtlasNode } from '../src/atlas';

// Record text submitted by the production painter; deliberately co-locate a person
// and two other entities so every label competes for the same two slots.
it.each([0.35, 0.5, 1, 2, 4])('preserva o nome selecionado e elimina colisões a %sx', (zoom) => {
  const nodes: AtlasNode[] = [
    { id: 'skill', label: 'Modelagem', x: 0, y: 0, type: 'skill' },
    { id: 'project', label: 'Checkout integrado', x: 0, y: 0, type: 'project' },
    { id: 'person', label: 'Wanda Williams', x: 0, y: 0, type: 'person' },
  ];
  const names: { label: string; x: number; y: number; width: number }[] = [];
  const noop = () => {};
  const ctx = {
    font: '',
    textAlign: 'left',
    save: noop,
    restore: noop,
    beginPath: noop,
    arc: noop,
    rect: noop,
    moveTo: noop,
    lineTo: noop,
    fill: noop,
    stroke: noop,
    scale: noop,
    translate: noop,
    fillRect: noop,
    strokeText: noop,
    measureText(text: string) {
      const width = text.length * 7;
      return {
        width,
        actualBoundingBoxLeft: this.textAlign === 'center' ? width / 2 : 0,
        actualBoundingBoxRight: this.textAlign === 'center' ? width / 2 : width,
        actualBoundingBoxAscent: 9,
        actualBoundingBoxDescent: 2,
      };
    },
    fillText(label: string, x: number, y: number) {
      if (label.length > 2) names.push({ label, x, y, width: label.length * 7 });
    },
  };
  const targets = graphPainter(
    nodes,
    [],
    new Map(),
  )(ctx as unknown as CanvasRenderingContext2D, {
    width: 450,
    height: 300,
    cx: 225,
    cy: 150,
    scale: zoom,
    zoom,
    selected: 'person',
    hovered: 'project',
    hits: new Set(['skill']),
    search: '',
    fixed: true,
    age: 500,
    time: 0,
    burst: 1000,
    color: '#a9ef16',
    font: 'sans-serif',
  });
  expect(targets).toHaveLength(3);
  expect(names[0]?.label).toBe('Wanda Williams');
  for (const [index, a] of names.entries())
    for (const b of names.slice(index + 1)) {
      expect(Math.abs(a.y - b.y) >= 11 || Math.abs(a.x - b.x) >= (a.width + b.width) / 2).toBe(
        true,
      );
    }
});

it('reutiliza a rede ao arrastar e mantém a área de seleção alinhada em DPR 2', () => {
  const noop = () => {};
  const cacheContext = new Proxy(
    {
      measureText: () => ({
        width: 12,
        actualBoundingBoxLeft: 0,
        actualBoundingBoxRight: 12,
        actualBoundingBoxAscent: 8,
        actualBoundingBoxDescent: 2,
      }),
    },
    { get: (self, key) => Reflect.get(self, key) ?? noop },
  ) as unknown as CanvasRenderingContext2D;
  const transforms = vi.fn();
  cacheContext.setTransform = transforms;
  vi.stubGlobal('devicePixelRatio', 2);
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => cacheContext }),
  });
  try {
    const paint = denseGraphPainter(
      [{ id: 'x', label: 'Ana Lima', type: 'person', x: 10, y: -20 }],
      [],
      new Map(),
    );
    const frame = {
      width: 400,
      height: 300,
      cx: 200,
      cy: 150,
      scale: 1,
      zoom: 1,
      hovered: '',
      selected: '',
      search: '',
      hits: new Set<string>(),
      color: '#8edbff',
      age: 2000,
      time: 0,
      burst: 1000,
      font: 'sans-serif',
      fixed: true,
    };
    const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    expect(paint(ctx, frame)[0]).toMatchObject({ id: 'x', x: 210, y: 130 });
    expect(paint(ctx, { ...frame, cx: 215 })[0]).toMatchObject({ x: 225, y: 130 });
    expect(transforms).toHaveBeenCalledTimes(1);
    expect(paint(ctx, { ...frame, scale: 2, zoom: 2 })[0]).toMatchObject({ x: 220, y: 110 });
    expect(transforms).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
