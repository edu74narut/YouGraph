import { useEffect, useMemo, useRef, useState } from 'react';
import type { AssistantResponse, Directory } from '@yougraph/contracts';
import { graph, normalize, random, regions } from './atlas';
import { graphPainter, denseGraphPainter, type Target } from './graphPainter';
import { Camera } from './camera';
import type { Kind } from './atlas';

const hues = ['#a9ef16', '#8edbff', '#ffbc6b', '#b79aff', '#63e4d1', '#ff91bc'];
import { createDepartmentIcons } from './departmentIcon';
interface Props {
  data?: Directory;
  evidence?: AssistantResponse['highlights'];
  area?: string;
  kind?: Kind;
  selected?: string;
  query?: string;
  hits?: string[];
  onPick?: (id: string) => void;
  onTravel?: (id: string) => void;
}
const emptyHits: string[] = [];
export function Space({
  data,
  evidence,
  area,
  kind = 'Pessoas',
  selected,
  query = '',
  hits = emptyHits,
  onPick,
  onTravel,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const controls = useRef({
    zoom: (_factor: number) => {},
    reset: () => {},
    select: (_id: string) => {},
  });
  const [paused, setPaused] = useState(false);
  const latest = useRef({ selected, query, hits, onPick, onTravel, paused });
  latest.current = { selected, query, hits, onPick, onTravel, paused };
  const layout = useMemo(
    () => (data && area ? graph(data, area, kind, evidence) : null),
    [data, area, kind, evidence],
  );
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const counts = new Map(
      data?.departments.map((d) => [
        d.id,
        data.people.filter((p) => p.departmentId === d.id).length,
      ]),
    );
    const paint = layout
      ? (layout.nodes.length >= 90 ? denseGraphPainter : graphPainter)(
          layout.nodes,
          layout.links,
          new Map(data?.people.map((p) => [p.id, p.role])),
        )
      : null;
    let font = '',
      disposed = false;
    let hovered = '';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const icons = createDepartmentIcons();
    const rng = random(416);
    const stars = Array.from({ length: 780 }, () => ({
      x: rng(),
      y: rng(),
      z: rng(),
      t: rng() * 7,
    }));
    const clouds = regions.map((r, i) =>
      Array.from({ length: r.count * 4 }, (_, j) => {
        const radius = 0.23 + 0.77 * Math.sqrt(rng());
        const angle = r.arms
          ? ((j % r.arms) * 2 * Math.PI) / r.arms + radius * 2.7 + (rng() - 0.5) * 1.3
          : rng() * 6.28;
        return {
          x:
            data && i === 3
              ? (radius - 0.56) * 2.75
              : data && i === 2
                ? Math.cos(angle) * radius * 0.66 + (j % 3 === 0 ? 0.42 : -0.26)
                : Math.cos(angle) * radius,
          y:
            data && i === 3
              ? Math.sin(radius * 6) * 0.15 + Math.sin(angle) * 0.2
              : Math.sin(angle) *
                radius *
                (data ? [0.75, 0.52, 0.88, 0.5, 0.64][i]! : i === 3 ? 0.5 : 0.78),
          size: 0.5 + rng() ** 3 * 2,
          alpha: 0.2 + rng() * 0.78,
        };
      }),
    );
    const camera = new Camera();
    let w = 1,
      h = 1,
      base = 1,
      frame = 0,
      t = 0,
      last = 0,
      age = 0;
    let drag: { id: number; x: number; y: number; last: number; distance: number } | undefined;
    let selection = '',
      flash = 0,
      hue = 0;
    let travel: { id: string; x: number; y: number; age: number } | undefined;
    let dirty = true;
    let previousProps: typeof latest.current | undefined;
    let points: Target[] = [];
    let pixelRatio = 0;
    let skyX = NaN,
      skyY = NaN,
      starCount = 780,
      quality = 1,
      averageMs = 16;
    let lastHits: string[] | undefined;
    let hitSet = new Set<string>();
    if (data)
      Promise.all(
        [400, 500, 600].map((weight) => document.fonts.load(weight + ' 12px "Atlas Sans"')),
      )
        .then(() => (font = '"Atlas Sans",system-ui'))
        .catch(() => (font = 'system-ui'))
        .finally(() => {
          if (!disposed) dirty = true;
        });
    function resize() {
      dirty = true;
      const bounds = el!.getBoundingClientRect();
      w = Math.max(1, bounds.width);
      h = Math.max(1, bounds.height);
      starCount = data ? Math.min(stars.length, Math.max(180, Math.round((w * h) / 1500))) : 780;
      const dpr = (pixelRatio = Math.min(2, devicePixelRatio || 1));
      el!.width = Math.max(1, Math.round(w * dpr));
      el!.height = Math.max(1, Math.round(h * dpr));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      base = Math.min(1.25, w / 800, h / 530);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    function zoom(factor: number, x = w / 2, y = h / 2) {
      dirty = true;
      hovered = '';
      camera.zoomAt(factor, x - w / 2, y - h / 2);
    }
    function activate(id: string) {
      if (area) {
        latest.current.onPick?.(id);
        return;
      }
      if (travel) return;
      const p = points.find((p) => p.id === id);
      if (reduced.matches || latest.current.paused || !p) latest.current.onTravel?.(id);
      else travel = { id, x: p.x, y: p.y, age: 0 };
    }
    controls.current = {
      zoom,
      reset: () => {
        dirty = true;
        camera.center();
      },
      select: activate,
    };
    function draw(now: number) {
      if (pixelRatio !== Math.min(2, devicePixelRatio || 1)) resize();
      const elapsed = last ? now - last : 16;
      if (data && !reduced.matches && !latest.current.paused && elapsed < 100) {
        averageMs = averageMs * 0.95 + elapsed * 0.05;
        quality = Math.min(
          1,
          Math.max(0.45, quality + (averageMs > 23 ? -0.008 : averageMs < 18 ? 0.004 : 0)),
        );
      }
      const dt = Math.min(32, now - (last || now));
      last = now;
      const moving = camera.moving && !reduced.matches;
      if (
        (reduced.matches || latest.current.paused) &&
        !travel &&
        !moving &&
        !dirty &&
        previousProps === latest.current
      ) {
        frame = requestAnimationFrame(draw);
        return;
      }
      dirty = false;
      previousProps = latest.current;
      if (!latest.current.paused && !reduced.matches) t += dt;
      age += dt;
      if (!drag && !reduced.matches && moving) {
        camera.coast(dt);
      }
      if (reduced.matches && travel) {
        const id = travel.id;
        travel = undefined;
        latest.current.onTravel?.(id);
      }
      if (travel) {
        travel.age += dt;
        zoom(1 + dt * 0.0018, travel.x, travel.y);
        if (travel.age >= 270) {
          const id = travel.id;
          travel = undefined;
          latest.current.onTravel?.(id);
        }
      }
      const c = ctx!;
      c.clearRect(0, 0, w, h);
      if (sky.current) {
        const sx = reduced.matches ? 0 : Math.tanh(camera.x / 950) * 25,
          sy = reduced.matches ? 0 : Math.tanh(camera.y / 950) * 25;
        if (sx !== skyX || sy !== skyY) {
          sky.current.style.transform = 'translate(' + sx + 'px,' + sy + 'px)';
          skyX = sx;
          skyY = sy;
        }
      }
      for (let index = 0; index < starCount * quality; index++) {
        const star = stars[index]!;
        const x =
          (((star.x * w + (reduced.matches ? 0 : camera.x) * star.z * 0.045 + w * 8) % w) + w) % w;
        const y =
          (((star.y * h +
            (reduced.matches ? 0 : camera.y) * star.z * 0.045 +
            Math.sin(t / 14000 + star.t) * 2 +
            h * 8) %
            h) +
            h) %
          h;
        c.globalAlpha = 0.12 + star.z * 0.52 + 0.11 * Math.cos(t / 2400 + star.t);
        c.fillStyle = data && star.t > 5.65 ? '#f5c8a7' : star.z > 0.85 ? '#cfedff' : '#8dafcc';
        if (data && star.z > 0.965) {
          c.globalAlpha *= 0.18;
          c.beginPath();
          c.arc(x, y, 3.4, 0, 7);
          c.fill();
          c.globalAlpha = Math.min(0.9, c.globalAlpha * 5);
        }
        c.fillRect(x, y, 0.35 + star.z * 1.35, 0.35 + star.z * 1.35);
      }
      c.globalAlpha = 1;
      const comet = (t % 17000) / 1100;
      if (t > 500 && comet < 1 && !reduced.matches) {
        c.strokeStyle = 'rgba(190,222,255,' + Math.sin(comet * Math.PI) * 0.55 + ')';
        c.beginPath();
        c.moveTo(w * comet, h * (0.08 + 0.26 * comet));
        c.lineTo(w * comet - 35, h * (0.08 + 0.26 * comet) - 12);
        c.stroke();
      }
      points = [];
      const centerX = w / 2 + camera.x,
        centerY = h / 2 + camera.y;
      if (travel && !reduced.matches) {
        const progress = Math.min(1, travel.age / 270);
        c.strokeStyle = 'rgba(142,219,255,' + 0.4 * Math.sin(progress * Math.PI) + ')';
        c.beginPath();
        for (const star of stars.slice(0, 66)) {
          const x = star.x * w,
            y = star.y * h;
          c.moveTo(x, y);
          c.lineTo(x + (x - travel.x) * progress * 0.15, y + (y - travel.y) * progress * 0.15);
        }
        c.stroke();
      }
      if (!layout) {
        regions.forEach((r, i) => {
          const regionY = w < 600 && data ? [0.24, 0.3, 0.51, 0.71, 0.77][i]! : r.y;
          const x = centerX + (r.x - 0.5) * w * camera.scale,
            y = centerY + (regionY - 0.5) * h * camera.scale;
          const width = Math.max(43, Math.min(w * 0.13, h * 0.22, 145)) * camera.scale;
          if (
            data &&
            (x + width + 65 < 0 || x - width - 65 > w || y + width + 65 < 0 || y - width - 65 > h)
          )
            return;
          const a = (t / (r.period * 1000)) * Math.PI * 2 + i * 0.6;
          const light = c.createRadialGradient(x, y, 0, x, y, width);
          light.addColorStop(0, r.color + '17');
          light.addColorStop(1, r.color + '00');
          c.fillStyle = light;
          c.fillRect(x - width, y - width, width * 2, width * 2);
          const cos = Math.cos(a),
            sin = Math.sin(a);
          for (const p of clouds[i]!) {
            const drift = data ? 0.018 * Math.sin(t / (3600 + i * 750) + p.alpha * 12) : 0;
            const dx = p.x * cos - p.y * sin + drift,
              dy = p.x * sin + p.y * cos + drift * p.size;
            const underLabel =
              data && Math.abs(dx * width) < 70 && dy * width * 0.76 > 22 && dy * width * 0.76 < 68;
            c.globalAlpha = underLabel ? p.alpha * 0.22 : p.alpha;
            c.fillStyle = r.color;
            c.beginPath();
            c.arc(
              x + dx * width,
              y + dy * width * 0.76,
              p.size * Math.sqrt(camera.scale),
              0,
              Math.PI * 2,
            );
            c.fill();
          }
          c.globalAlpha = 1;
          c.fillStyle = '#0a1726';
          c.strokeStyle = r.color;
          c.lineWidth = 1.3;
          const core = data ? Math.min(28, w / 19) : 13;
          c.beginPath();
          c.arc(x, y, core, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = r.color;
          c.save();
          c.translate(x, y);
          const iconScale = core / 24;
          c.scale(iconScale, iconScale);
          c.translate(-12, -12);
          c.lineWidth = 1.8;
          c.lineJoin = 'round';
          c.lineCap = 'round';
          c.stroke(icons.get(r.id)!);
          c.restore();
          c.textAlign = 'center';
          if (data) {
            c.font = '600 ' + (w < 600 ? 13 : 17) + 'px ' + (font || 'system-ui');
            c.fillStyle = '#f0f4fa';
            c.fillText(r.name, x, y + core + 21);
            c.font = '11px system-ui';
            c.fillStyle = '#aec3d9';
            c.fillText((counts.get(r.id) ?? 0) + ' pessoas', x, y + core + 38);
            points.push({ id: r.id, x, y, r: core + 32 });
          }
        });
      } else {
        if (selection !== (latest.current.selected ?? '')) {
          selection = latest.current.selected ?? '';
          flash = now;
          hue = (hue + 1 + Math.floor(Math.random() * (hues.length - 1))) % hues.length;
        }
        const color = hues[hue]!;
        const entrance =
          reduced.matches || latest.current.paused || age >= 720
            ? 1
            : 1 + 0.17 * Math.exp(-age / 210);
        const k = camera.scale * base * entrance;
        if (lastHits !== latest.current.hits) {
          lastHits = latest.current.hits;
          hitSet = new Set(lastHits);
        }
        points = paint!(c, {
          width: w,
          height: h,
          cx: centerX,
          cy: centerY,
          scale: k,
          zoom: camera.scale,
          hovered,
          selected: selection,
          hits: hitSet,
          search: normalize(latest.current.query),
          fixed: reduced.matches || latest.current.paused,
          age,
          time: t,
          burst: now - flash,
          color,
          font,
        });
      }
      frame = requestAnimationFrame(draw);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    }
    visibility();
    document.addEventListener('visibilitychange', visibility);
    function pos(e: MouseEvent) {
      const b = el!.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    }
    function key(e: KeyboardEvent) {
      const steps: Record<string, [number, number]> = {
        ArrowLeft: [40, 0],
        ArrowRight: [-40, 0],
        ArrowUp: [0, 40],
        ArrowDown: [0, -40],
      };
      if (e.key in steps) {
        e.preventDefault();
        const [x, y] = steps[e.key]!;
        camera.x += x;
        camera.y += y;
        camera.stop();
        dirty = true;
      } else if (e.key === 'Home') {
        e.preventDefault();
        controls.current.reset();
      }
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const p = pos(e);
      zoom(Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.002), p.x, p.y);
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      const p = pos(e);
      unhover();
      camera.stop();
      drag = { ...p, id: e.pointerId, last: performance.now(), distance: 0 };
      el!.setPointerCapture(e.pointerId);
    }
    function nearest(p: { x: number; y: number }) {
      let target: Target | undefined,
        best = Infinity;
      for (const n of points) {
        const distance = Math.hypot(n.x - p.x, n.y - p.y);
        if (distance <= n.r && distance < best) {
          best = distance;
          target = n;
        }
      }
      return target;
    }
    function unhover() {
      if (hovered) {
        hovered = '';
        dirty = true;
      }
    }
    function move(e: PointerEvent) {
      if (!drag && layout && e.pointerType !== 'touch') {
        const next = nearest(pos(e))?.id ?? '';
        if (next !== hovered) {
          hovered = next;
          dirty = true;
        }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      dirty = true;
      const p = pos(e),
        dt = Math.max(8, performance.now() - drag.last),
        dx = p.x - drag.x,
        dy = p.y - drag.y;
      drag.distance += Math.hypot(dx, dy);
      camera.drag(dx, dy, dt);
      Object.assign(drag, p, { last: performance.now() });
    }
    function up(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      if (performance.now() - drag.last > 90 || drag.distance < 5 || e.type === 'pointercancel')
        camera.stop();
      if (drag.distance < 5 && e.type === 'pointerup') {
        const p = pos(e);
        const found = nearest(p);
        if (found) activate(found.id);
      }
      drag = undefined;
    }
    el.addEventListener('keydown', key);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', unhover);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      cancelAnimationFrame(frame);
      disposed = true;
      observer.disconnect();
      el.removeEventListener('pointerleave', unhover);
      document.removeEventListener('visibilitychange', visibility);
      el.removeEventListener('keydown', key);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [data, area, layout]);
  return (
    <div className={'space ' + (!data ? 'illustration' : '')}>
      {data && <div className="deep-sky" aria-hidden="true" ref={sky} />}
      <canvas
        ref={canvas}
        aria-hidden={data ? undefined : true}
        tabIndex={data ? 0 : undefined}
        aria-label={
          data
            ? 'Mapa interativo. Use as setas para mover, Home para centralizar ou Lista para selecionar.'
            : undefined
        }
      />
      {data && (
        <div className="camera">
          <button aria-label="Diminuir zoom" onClick={() => controls.current.zoom(0.8)}>
            −
          </button>
          <button aria-label="Aumentar zoom" onClick={() => controls.current.zoom(1.25)}>
            +
          </button>
          <button onClick={() => controls.current.reset()}>Centralizar</button>
          <button aria-pressed={paused} onClick={() => setPaused(!paused)}>
            {paused ? 'Animar' : 'Pausar'}
          </button>
          <details>
            <summary>Lista</summary>
            <div className="node-list">
              {(
                layout?.nodes.filter((n) => normalize(n.label).includes(normalize(query))) ??
                regions.map((r) => ({ id: r.id, label: r.name }))
              ).map((n) => (
                <button
                  key={n.id}
                  onClick={(event) => {
                    const details = event.currentTarget.closest('details');
                    if (details) {
                      details.open = false;
                      details.querySelector('summary')?.focus();
                    }
                    controls.current.select(n.id);
                  }}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
