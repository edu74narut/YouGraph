import { normalize, type AtlasNode, type AtlasLink } from './atlas';
import { glyphFit, initials, LabelGrid, nameSize, nodeSize } from './graphLabels';

interface Frame {
  width: number;
  height: number;
  cx: number;
  cy: number;
  scale: number;
  zoom: number;
  selected: string;
  hovered: string;
  hits: Set<string>;
  search: string;
  fixed: boolean;
  age: number;
  time: number;
  burst: number;
  color: string;
  font: string;
}
export interface Target {
  id: string;
  x: number;
  y: number;
  r: number;
}
function pulse(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  bx: number,
  by: number,
  time: number,
) {
  const p = (time % 1550) / 1550;
  c.beginPath();
  c.arc(x + (bx - x) * p, y + (by - y) * p, 2, 0, Math.PI * 2);
  c.fill();
}
function burst(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: Frame) {
  if (f.burst >= 800) return;
  const p = f.burst / 800;
  c.save();
  c.globalAlpha = 1 - p;
  c.fillStyle = f.color;
  c.strokeStyle = f.color;
  c.beginPath();
  c.arc(x, y, r + 32 * p, 0, 7);
  c.stroke();
  for (let i = 0; i < 12; i++)
    c.fillRect(x + Math.cos(i * 2.4) * 48 * p, y + Math.sin(i * 2.4) * 48 * p, 2, 2);
  c.restore();
}
export function graphPainter(nodes: AtlasNode[], links: AtlasLink[], details: Map<string, string>) {
  const records = nodes.map((n) => ({
    ...n,
    initials: initials(n.label),
    key: normalize(n.label),
  }));
  let order = records.map((_, index) => index),
    previousSelected = '',
    previousHovered = '';
  const metrics = new Map<string, TextMetrics>();
  function measure(c: CanvasRenderingContext2D, text: string) {
    const key = c.font + '|' + c.textAlign + '|' + text;
    let result = metrics.get(key);
    if (!result) {
      result = c.measureText(text);
      if (metrics.size > 12000) metrics.clear();
      metrics.set(key, result);
    }
    return result;
  }
  return (c: CanvasRenderingContext2D, f: Frame) => {
    const targets: Target[] = [];
    const occupied = new LabelGrid();
    const labels: {
      x: number;
      y: number;
      r: number;
      text: string;
      detail: string;
      priority: number;
      alpha: number;
    }[] = [];
    const edge = (a: AtlasNode, b: AtlasNode, highlight: boolean) => {
      const x = f.cx + a.x * f.scale,
        y = f.cy + a.y * f.scale,
        bx = f.cx + b.x * f.scale,
        by = f.cy + b.y * f.scale;
      if (
        Math.max(x, bx) < 0 ||
        Math.min(x, bx) > f.width ||
        Math.max(y, by) < 0 ||
        Math.min(y, by) > f.height
      )
        return;
      if (highlight) c.beginPath();
      c.moveTo(x, y);
      c.lineTo(bx, by);
      if (highlight) {
        const selected = a.id === f.selected || b.id === f.selected;
        c.strokeStyle = selected ? f.color : '#a9ef16';
        c.lineWidth = 1.4;
        c.stroke();
        if (selected && !f.fixed) {
          c.fillStyle = f.color;
          pulse(c, x, y, bx, by, f.time);
        }
      }
    };
    c.save();
    c.beginPath();
    c.lineWidth = 0.8;
    c.strokeStyle = links.length > 600 ? '#54738b2b' : '#43617d80';
    const activeLinks: AtlasLink[] = [];
    // Preserve every selected/evidence link. Sample the background mesh at overview
    // scales when thousands of unselected relations converge on the same pixels.
    const edgeStride = f.zoom >= 1.8 ? 1 : Math.max(1, Math.ceil(links.length / 1800));
    for (const [index, l] of links.entries()) {
      if (
        l.a.id === f.selected ||
        l.b.id === f.selected ||
        (f.hits.has(l.a.id) && f.hits.has(l.b.id))
      )
        activeLinks.push(l);
      else if (index % edgeStride === 0) edge(l.a, l.b, false);
    }
    c.stroke();
    for (const l of activeLinks) edge(l.a, l.b, true);
    if (f.selected !== previousSelected || f.hovered !== previousHovered) {
      previousSelected = f.selected;
      previousHovered = f.hovered;
      const layer = (i: number) =>
        records[i]!.id === f.selected ? 2 : records[i]!.id === f.hovered ? 1 : 0;
      order = records.map((_, i) => i).sort((a, b) => layer(a) - layer(b));
    }
    for (const i of order) {
      const n = records[i]!;
      const selected = n.id === f.selected,
        hot = n.id === f.hovered,
        hit = f.hits.has(n.id),
        match = !!f.search && n.key.includes(f.search);
      const priority = selected ? 4 : hot ? 3 : match ? 2 : hit ? 1 : 0;
      const x = f.cx + n.x * f.scale,
        y = f.cy + n.y * f.scale,
        r = nodeSize(f.zoom, n.type === 'person', selected || hot);
      if (x < -r || x > f.width + r || y < -r || y > f.height + r) continue;
      const alpha =
        (f.fixed ? 1 : Math.min(1, Math.max(0.08, (f.age - (i % 45) * 5) / 230))) *
        (f.search && !match && !selected && !hot ? 0.32 : 1);
      c.globalAlpha = alpha;
      const ink = selected
        ? f.color
        : hit
          ? '#a9ef16'
          : n.type === 'person'
            ? '#8edbff'
            : n.type === 'project'
              ? '#b79aff'
              : '#63e4d1';
      c.strokeStyle = hot && !selected ? '#eff9ff' : ink;
      c.lineWidth = hot || selected ? 1.8 : 1;
      c.fillStyle = hot ? '#28506b' : n.type === 'person' ? '#15344c' : '#152435';
      c.beginPath();
      if (n.type === 'project') c.rect(x - r, y - r, r * 2, r * 2);
      else c.arc(x, y, r, 0, 7);
      c.fill();
      c.stroke();
      if (selected || hot) {
        c.strokeStyle = ink + '75';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, r + 3, 0, 7);
        c.stroke();
      }
      if (n.type === 'person' && f.font && (f.zoom >= 0.78 || priority)) {
        c.font = '500 ' + Math.round(r * 1.12) + 'px ' + f.font;
        c.textAlign = 'left';
        c.textBaseline = 'alphabetic';
        const m = measure(c, n.initials),
          left = m.actualBoundingBoxLeft,
          right = m.actualBoundingBoxRight,
          up = m.actualBoundingBoxAscent,
          down = m.actualBoundingBoxDescent;
        const fit = glyphFit(left + right, up + down, r);
        c.save();
        c.translate(x, y);
        c.scale(fit, fit);
        c.fillStyle = '#d6f2ff';
        c.fillText(n.initials, (left - right) / 2, (up - down) / 2);
        c.restore();
      } else if (n.type === 'person') {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(x, y, Math.max(1, r * 0.24), 0, 7);
        c.fill();
      }
      if (selected && !f.fixed) burst(c, x, y, r, f);
      targets.push({ id: n.id, x, y, r: Math.max(11, r + 2) });
      occupied.add({ left: x - r, right: x + r, top: y - r, bottom: y + r });
      if (f.font) {
        labels.push({
          x,
          y,
          r,
          priority,
          alpha,
          text: n.label,
          detail: f.zoom >= 1.8 && (selected || hot) ? (details.get(n.id) ?? '') : '',
        });
      }
    }
    labels.sort((a, b) => b.priority - a.priority);
    const accepted = new LabelGrid();
    const size = nameSize(f.zoom);
    let ambientBudget = f.zoom < 0.76 ? Math.max(1, Math.round(f.width / 460)) : Infinity;
    for (const l of labels) {
      if (!l.priority && !ambientBudget) continue;
      c.font = (l.priority === 4 ? '600 ' : '400 ') + size + 'px ' + f.font;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      const textMetrics = measure(c, l.text);
      const half =
        Math.ceil(
          Math.max(
            textMetrics.width / 2,
            textMetrics.actualBoundingBoxLeft,
            textMetrics.actualBoundingBoxRight,
          ),
        ) + 3;
      const detailFont = '400 ' + (size - 2) + 'px ' + f.font;
      let width = half;
      if (l.detail) {
        c.font = detailFont;
        width = Math.max(width, measure(c, l.detail).width / 2 + 3);
      }
      const height =
        Math.max(size, textMetrics.actualBoundingBoxAscent + textMetrics.actualBoundingBoxDescent) +
        5 +
        (l.detail ? size + 2 : 0);
      const x = Math.max(width, Math.min(f.width - width, l.x));
      const candidates = [l.y + l.r + 4, l.y - l.r - 4 - height];
      const boxes = candidates
        .map((top) => ({ left: x - width, right: x + width, top, bottom: top + height }))
        .filter(
          (b) =>
            b.top >= 0 &&
            b.bottom <= f.height &&
            b.left >= 0 &&
            b.right <= f.width &&
            !accepted.overlaps(b),
        );
      const box =
        boxes.find((b) => !occupied.overlaps(b)) ?? (l.priority >= 3 ? boxes[0] : undefined);
      if (!box) continue;
      if (!l.priority) ambientBudget--;
      accepted.add(box);
      c.globalAlpha = l.alpha;
      if (l.priority) {
        c.fillStyle = '#0a1729ed';
        c.fillRect(box.left, box.top, width * 2, height);
      }
      c.font = (l.priority === 4 ? '600 ' : '400 ') + size + 'px ' + f.font;
      c.fillStyle = l.priority ? '#f0f4fa' : '#ccdae8';
      const baseline = box.top + 2 + Math.max(size * 0.75, textMetrics.actualBoundingBoxAscent);
      if (!l.priority) {
        c.lineJoin = 'round';
        c.lineWidth = 2.6;
        c.strokeStyle = '#080f1ed9';
        c.strokeText(l.text, x, baseline);
      }
      c.fillText(l.text, x, baseline);
      if (l.detail) {
        c.font = detailFont;
        c.fillStyle = '#acbfd2';
        c.fillText(l.detail, x, baseline + size + 2);
      }
    }
    c.restore();
    return targets;
  };
}

// Keep a small overscan around a dense scene. Panning inside that area is a bitmap
// translation. Zoom, font, priority, viewport or a new projection invalidates it.
export function denseGraphPainter(
  nodes: AtlasNode[],
  links: AtlasLink[],
  details: Map<string, string>,
) {
  const paint = graphPainter(nodes, links, details);
  const surface = document.createElement('canvas');
  const cache = surface.getContext('2d');
  if (!cache) return paint;
  let saved: Frame | undefined,
    dpr = 0,
    margin = 0,
    points: Target[] = [];
  let neighbors: AtlasLink[] = [];
  let active: AtlasNode | undefined;
  return (c: CanvasRenderingContext2D, f: Frame) => {
    if (!f.fixed && f.age < 500) return paint(c, f);
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (
      !saved ||
      dpr !== ratio ||
      saved.width !== f.width ||
      saved.height !== f.height ||
      saved.scale !== f.scale ||
      saved.zoom !== f.zoom ||
      saved.selected !== f.selected ||
      saved.hovered !== f.hovered ||
      saved.search !== f.search ||
      saved.hits !== f.hits ||
      saved.font !== f.font ||
      saved.color !== f.color ||
      Math.abs(f.cx - saved.cx) > margin ||
      Math.abs(f.cy - saved.cy) > margin
    ) {
      margin = Math.min(128, Math.ceil(f.width * 0.15));
      const w = f.width + 2 * margin,
        h = f.height + 2 * margin;
      if (
        !saved ||
        dpr !== ratio ||
        surface.width !== Math.ceil(w * ratio) ||
        surface.height !== Math.ceil(h * ratio)
      ) {
        surface.width = Math.ceil(w * ratio);
        surface.height = Math.ceil(h * ratio);
      } else cache.clearRect(0, 0, surface.width / dpr, surface.height / dpr);
      cache.setTransform(ratio, 0, 0, ratio, 0, 0);
      points = paint(cache, {
        ...f,
        width: w,
        height: h,
        cx: f.cx + margin,
        cy: f.cy + margin,
        fixed: true,
      });
      neighbors = f.selected
        ? links.filter((l) => l.a.id === f.selected || l.b.id === f.selected)
        : [];
      active = nodes.find((n) => n.id === f.selected);
      saved = f;
      dpr = ratio;
    }
    const dx = f.cx - saved.cx - margin,
      dy = f.cy - saved.cy - margin;
    c.drawImage(surface, dx, dy, surface.width / dpr, surface.height / dpr);
    if (active && !f.fixed) {
      c.save();
      c.fillStyle = f.color;
      c.strokeStyle = f.color;
      for (const { a, b } of neighbors)
        pulse(
          c,
          f.cx + a.x * f.scale,
          f.cy + a.y * f.scale,
          f.cx + b.x * f.scale,
          f.cy + b.y * f.scale,
          f.time,
        );
      burst(
        c,
        f.cx + active.x * f.scale,
        f.cy + active.y * f.scale,
        nodeSize(f.zoom, active.type === 'person', true),
        f,
      );
      c.restore();
    }
    return points.map((p) => ({ id: p.id, x: p.x + dx, y: p.y + dy, r: p.r }));
  };
}
