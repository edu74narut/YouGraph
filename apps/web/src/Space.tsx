import { useLayoutEffect, useMemo, useRef } from 'react';
import type { AssistantResponse, Directory } from '@yougraph/contracts';
import { graph, normalize, random, regions, type Kind } from './atlas';
import { graphPainter, denseGraphPainter, type Target } from './graphPainter';
import { Camera, easeInOut } from './camera';
import { createDepartmentIcons } from './departmentIcon';

const hues = ['#a9ef16', '#8edbff', '#ffbc6b', '#b79aff', '#63e4d1', '#ff91bc'];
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
  const atmosphere = useRef<HTMLCanvasElement>(null);
  const outgoing = useRef<HTMLCanvasElement>(null);
  const invalidate = useRef(() => {});
  const sky = useRef<HTMLDivElement>(null);
  const controls = useRef({
    zoom: (_factor: number) => {},
    center: () => {},
    select: (_id: string) => {},
  });
  const layout = useMemo(
    () => (data && area ? graph(data, area, kind, evidence) : null),
    [data, area, kind, evidence],
  );
  const latest = useRef({ data, area, layout, selected, query, hits, onPick, onTravel });
  useLayoutEffect(() => {
    latest.current = { data, area, layout, selected, query, hits, onPick, onTravel };
    invalidate.current();
  });
  const interactive = Boolean(data);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const starsLayer = atmosphere.current!;
    const previousLayer = outgoing.current!;
    const ctx = el.getContext('2d');
    const ambient = starsLayer.getContext('2d');
    const outgoingContext = previousLayer.getContext('2d');
    if (!ctx || !ambient || !outgoingContext) return;
    const snapshot = outgoingContext;
    let counts = new Map<string, number>();
    let paint: ReturnType<typeof graphPainter> | undefined;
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
            interactive && i === 3
              ? (radius - 0.56) * 2.75
              : interactive && i === 2
                ? Math.cos(angle) * radius * 0.66 + (j % 3 === 0 ? 0.42 : -0.26)
                : Math.cos(angle) * radius,
          y:
            interactive && i === 3
              ? Math.sin(radius * 6) * 0.15 + Math.sin(angle) * 0.2
              : Math.sin(angle) *
                radius *
                (interactive ? [0.75, 0.52, 0.88, 0.5, 0.64][i]! : i === 3 ? 0.5 : 0.78),
          size: 0.5 + rng() ** 3 * 2,
          alpha: 0.2 + rng() * 0.78,
        };
      }),
    );
    const camera = new Camera();
    let w = 1,
      h = 1,
      skyWidth = 1,
      skyHeight = 1,
      mapTop = 0,
      needsResize = true,
      base = 1,
      frame = 0,
      t = 0,
      last = 0,
      age = 0;
    let fadeDuration = 0;
    let enteredArea = false;
    let crossedArea = false;
    let ambientX = 0,
      ambientY = 0,
      fadeX = 0,
      fadeY = 0;
    let drag: { id: number; x: number; y: number; last: number; distance: number } | undefined;
    let selection = '',
      flash = 0,
      hue = 0;
    let travel: { id: string; x: number; y: number; scale: number; age: number } | undefined;
    let previousProps: typeof latest.current | undefined;
    let points: Target[] = [];
    let pixelRatio = 0;
    let skyX = NaN,
      skyY = NaN,
      starCount = 780,
      quality = 1,
      averageMs = 16;
    let lastHits: string[] | undefined;
    let search = '';
    let hitSet = new Set<string>();
    if (interactive)
      Promise.all(
        [400, 500, 600].map((weight) => document.fonts.load(weight + ' 12px "Atlas Sans"')),
      )
        .then(() => (font = '"Atlas Sans",system-ui'))
        .catch(() => (font = 'system-ui'))
        .finally(() => {
          if (!disposed) schedule();
        });
    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }
    invalidate.current = schedule;
    // Keep one outgoing foreground bitmap. The live sky and camera share the same frame clock.
    function clearFade() {
      fadeDuration = 0;
      previousLayer.style.opacity = '0';
      previousLayer.width = previousLayer.height = 1;
      el.style.opacity = '';
    }
    function resize() {
      const mapBounds = el.getBoundingClientRect();
      const skyBounds = starsLayer.getBoundingClientRect();
      w = Math.max(1, mapBounds.width);
      h = Math.max(1, mapBounds.height);
      skyWidth = Math.max(1, skyBounds.width);
      skyHeight = Math.max(1, skyBounds.height);
      mapTop = mapBounds.top - skyBounds.top;
      starCount = interactive
        ? Math.min(stars.length, Math.max(180, Math.round(skyWidth * skyHeight / 1500)))
        : 780;
      const dpr = (pixelRatio = Math.min(2, devicePixelRatio || 1));
      el.width = Math.max(1, Math.round(w * dpr));
      el.height = Math.max(1, Math.round(h * dpr));
      starsLayer.width = Math.max(1, Math.round(skyWidth * dpr));
      starsLayer.height = Math.max(1, Math.round(skyHeight * dpr));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ambient!.setTransform(dpr, 0, 0, dpr, 0, 0);
      base = Math.min(1.25, w / 800, h / 530);
      needsResize = false;
    }
    const observer = new ResizeObserver(() => {
      needsResize = true;
      schedule();
    });
    observer.observe(el);
    observer.observe(starsLayer);
    function interrupt() {
      travel = undefined;
      camera.stop();
    }
    function zoom(factor: number, x = w / 2, y = h / 2) {
      travel = undefined;
      hovered = '';
      camera.zoom(factor, x - w / 2, y - h / 2, performance.now(), reduced.matches);
      schedule();
    }
    function activate(id: string) {
      if (latest.current.area) {
        latest.current.onPick?.(id);
        return;
      }
      if (travel) return;
      const p = points.find((p) => p.id === id);
      if (reduced.matches || !p) latest.current.onTravel?.(id);
      else {
        camera.stop();
        travel = { id, x: p.x, y: p.y, scale: camera.scale, age: 0 };
        schedule();
      }
    }
    controls.current = {
      zoom,
      center: () => {
        travel = undefined;
        hovered = '';
        camera.center(performance.now(), Math.hypot(w, h), reduced.matches);
        schedule();
      },
      select: activate,
    };
    function draw(now: number) {
      frame = 0;
      const props = latest.current;
      const areaChanged = previousProps?.area !== props.area;
      if (!previousProps || previousProps.layout !== props.layout || areaChanged) {
        if (previousProps && !reduced.matches) {
          if (fadeDuration && !areaChanged && previousLayer.width === el.width &&
              previousLayer.height === el.height) {
            // A fast filter change starts from the blend already on screen.
            const amount = easeInOut(Math.min(1, age / fadeDuration));
            snapshot.globalCompositeOperation = 'destination-in';
            snapshot.globalAlpha = 1 - amount;
            snapshot.fillRect(0, 0, el.width, el.height);
            snapshot.globalCompositeOperation = 'source-over';
            snapshot.globalAlpha = amount;
            snapshot.drawImage(el, 0, 0);
            snapshot.globalAlpha = 1;
          } else {
            previousLayer.width = el.width;
            previousLayer.height = el.height;
            previousLayer.style.top = mapTop + 'px';
            previousLayer.style.width = w + 'px';
            previousLayer.style.height = h + 'px';
            snapshot.drawImage(el, 0, 0);
          }
          fadeDuration = areaChanged ? 370 : 250;
        }
        if (areaChanged) {
          fadeX = ambientX;
          fadeY = ambientY;
          camera.reset();
          travel = undefined;
        }
        hovered = '';
        age = 0;
        crossedArea = areaChanged;
        enteredArea = areaChanged && Boolean(props.area);
        paint = props.layout
          ? (props.layout.nodes.length >= 90 ? denseGraphPainter : graphPainter)(
              props.layout.nodes,
              props.layout.links,
              new Map(props.data?.people.map((p) => [p.id, p.role])),
            )
          : undefined;
      }
      if (previousProps?.data !== props.data) {
        counts = new Map();
        for (const person of props.data?.people ?? [])
          counts.set(person.departmentId, (counts.get(person.departmentId) ?? 0) + 1);
      }
      if (previousProps?.query !== props.query) search = normalize(props.query);
      previousProps = props;
      if (needsResize || areaChanged || pixelRatio !== Math.min(2, devicePixelRatio || 1)) resize();
      const elapsed = last ? now - last : 16;
      if (interactive && !reduced.matches && elapsed < 100) {
        averageMs = averageMs * 0.95 + elapsed * 0.05;
        quality = Math.min(
          1,
          Math.max(0.45, quality + (averageMs > 23 ? -0.008 : averageMs < 18 ? 0.004 : 0)),
        );
      }
      const dt = Math.min(32, elapsed);
      last = now;
      if (!reduced.matches) t += dt;
      age += dt;
      camera.advance(now, dt, Boolean(drag), reduced.matches);
      let streak = 0;
      if (travel) {
        travel.age += dt;
        const progress = reduced.matches ? 1 : Math.min(1, travel.age / 200);
        if (!reduced.matches) {
          streak = easeInOut(progress);
          camera.zoomTo(travel.scale * (1 + 0.42 * streak), travel.x - w / 2, travel.y - h / 2);
        }
        if (progress === 1) {
          const id = travel.id;
          travel = undefined;
          props.onTravel?.(id);
        }
      }
      const dissolve = fadeDuration && !reduced.matches
        ? easeInOut(Math.min(1, age / fadeDuration))
        : 1;
      ambientX = camera.x;
      ambientY = camera.y;
      if (crossedArea && dissolve < 1) {
        ambientX = fadeX * (1 - dissolve) + camera.x * dissolve;
        ambientY = fadeY * (1 - dissolve) + camera.y * dissolve;
      }
      const c = ambient!;
      c.clearRect(0, 0, skyWidth, skyHeight);
      if (sky.current) {
        const sx = reduced.matches ? 0 : Math.tanh(ambientX / 950) * 25,
          sy = reduced.matches ? 0 : Math.tanh(ambientY / 950) * 25;
        if (sx !== skyX || sy !== skyY) {
          sky.current.style.transform = 'translate(' + sx + 'px,' + sy + 'px)';
          skyX = sx;
          skyY = sy;
        }
      }
      for (let index = 0; index < starCount * quality; index++) {
        const star = stars[index]!;
        const x =
          ((star.x * skyWidth + (reduced.matches ? 0 : ambientX) * star.z * 0.045) % skyWidth +
            skyWidth) % skyWidth;
        const y =
          (((star.y * skyHeight +
            (reduced.matches ? 0 : ambientY) * star.z * 0.045 +
            Math.sin(t / 14000 + star.t) * 2 +
            skyHeight * 8) %
            skyHeight) +
            skyHeight) %
          skyHeight;
        c.globalAlpha = 0.12 + star.z * 0.52 + 0.11 * Math.cos(t / 2400 + star.t);
        c.fillStyle = interactive && star.t > 5.65 ? '#f5c8a7' : star.z > 0.85 ? '#cfedff' : '#8dafcc';
        if (interactive && star.z > 0.965) {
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
        c.moveTo(skyWidth * comet, skyHeight * (0.08 + 0.26 * comet));
        c.lineTo(skyWidth * comet - 35, skyHeight * (0.08 + 0.26 * comet) - 12);
        c.stroke();
      }
      const centerX = w / 2 + camera.x,
        centerY = h / 2 + camera.y;
      if (travel && streak) {
        const progress = streak;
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
      points = [];
      const foreground = ctx!;
      foreground.clearRect(0, 0, w, h);
      if (!paint) {
        regions.forEach((r, i) => {
          const regionY = w < 600 && interactive ? [0.24, 0.3, 0.51, 0.71, 0.77][i]! : r.y;
          const x = centerX + (r.x - 0.5) * w * camera.scale,
            y = centerY + (regionY - 0.5) * h * camera.scale;
          const width = Math.max(43, Math.min(w * 0.13, h * 0.22, 145)) * camera.scale;
          if (
            interactive &&
            (x + width + 65 < 0 || x - width - 65 > w || y + width + 65 < 0 || y - width - 65 > h)
          )
            return;
          const a = (t / (r.period * 1000)) * Math.PI * 2 + i * 0.6;
          const light = foreground.createRadialGradient(x, y, 0, x, y, width);
          light.addColorStop(0, r.color + '17');
          light.addColorStop(1, r.color + '00');
          foreground.fillStyle = light;
          foreground.fillRect(x - width, y - width, width * 2, width * 2);
          const cos = Math.cos(a),
            sin = Math.sin(a);
          for (const p of clouds[i]!) {
            const drift = interactive ? 0.018 * Math.sin(t / (3600 + i * 750) + p.alpha * 12) : 0;
            const dx = p.x * cos - p.y * sin + drift,
              dy = p.x * sin + p.y * cos + drift * p.size;
            const underLabel =
              interactive && Math.abs(dx * width) < 70 && dy * width * 0.76 > 22 && dy * width * 0.76 < 68;
            foreground.globalAlpha = underLabel ? p.alpha * 0.22 : p.alpha;
            foreground.fillStyle = r.color;
            foreground.beginPath();
            foreground.arc(
              x + dx * width,
              y + dy * width * 0.76,
              p.size * Math.sqrt(camera.scale),
              0,
              Math.PI * 2,
            );
            foreground.fill();
          }
          foreground.globalAlpha = 1;
          foreground.fillStyle = '#0a1726';
          foreground.strokeStyle = r.color;
          foreground.lineWidth = 1.3;
          const core = interactive ? Math.min(28, w / 19) : 13;
          foreground.beginPath();
          foreground.arc(x, y, core, 0, Math.PI * 2);
          foreground.fill();
          foreground.stroke();
          foreground.fillStyle = r.color;
          foreground.save();
          foreground.translate(x, y);
          const iconScale = core / 24;
          foreground.scale(iconScale, iconScale);
          foreground.translate(-12, -12);
          foreground.lineWidth = 1.8;
          foreground.lineJoin = 'round';
          foreground.lineCap = 'round';
          foreground.stroke(icons.get(r.id)!);
          foreground.restore();
          foreground.textAlign = 'center';
          if (interactive) {
            foreground.font = '600 ' + (w < 600 ? 13 : 17) + 'px ' + (font || 'system-ui');
            foreground.fillStyle = '#f0f4fa';
            foreground.fillText(r.name, x, y + core + 21);
            foreground.font = '11px system-ui';
            foreground.fillStyle = '#aec3d9';
            foreground.fillText((counts.get(r.id) ?? 0) + ' pessoas', x, y + core + 38);
            points.push({ id: r.id, x, y, r: core + 32 });
          }
        });
      } else {
        if (selection !== (props.selected ?? '')) {
          selection = props.selected ?? '';
          flash = now;
          hue = (hue + 1 + Math.floor(Math.random() * (hues.length - 1))) % hues.length;
        }
        const color = hues[hue]!;
        const entrance = !enteredArea || reduced.matches || age >= 420
          ? 1
          : 1 + 0.12 * (1 - easeInOut(age / 420));
        const k = camera.scale * base * entrance;
        if (lastHits !== props.hits) {
          lastHits = props.hits;
          hitSet = new Set(lastHits);
        }
        points = paint(foreground, {
          width: w,
          height: h,
          cx: centerX,
          cy: centerY,
          scale: k,
          zoom: camera.scale,
          hovered,
          selected: selection,
          hits: hitSet,
          search,
          fixed: reduced.matches,
          age,
          time: t,
          burst: now - flash,
          color,
          font,
        });
      }
      if (fadeDuration) {
        if (dissolve === 1) clearFade();
        else {
          el.style.opacity = String(dissolve);
          previousLayer.style.opacity = String(1 - dissolve);
        }
      }
      if (!reduced.matches) schedule();
      else last = 0;
    }
    function visibility() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      schedule();
    }
    function preferenceChanged() {
      if (reduced.matches) {
        age = Math.max(age, 500);
        clearFade();
        camera.advance(performance.now(), 0, false, true);
        camera.stop();
      }
      schedule();
    }
    visibility();
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', preferenceChanged);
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
        interrupt();
        camera.x += x;
        camera.y += y;
        schedule();
      } else if (e.key === 'Home') {
        e.preventDefault();
        controls.current.center();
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
      interrupt();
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
        schedule();
      }
    }
    function move(e: PointerEvent) {
      if (!drag && paint && e.pointerType !== 'touch') {
        const next = nearest(pos(e))?.id ?? '';
        if (next !== hovered) {
          hovered = next;
          schedule();
        }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      schedule();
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
      if (reduced.matches || performance.now() - drag.last > 90 || drag.distance < 5 || e.type !== 'pointerup')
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
    el.addEventListener('lostpointercapture', up);
    return () => {
      cancelAnimationFrame(frame);
      disposed = true;
      observer.disconnect();
      reduced.removeEventListener('change', preferenceChanged);
      invalidate.current = () => {};
      clearFade();
      el.removeEventListener('pointerleave', unhover);
      document.removeEventListener('visibilitychange', visibility);
      el.removeEventListener('keydown', key);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
    };
  }, [interactive]);
  return (
    <div className={'space ' + (!data ? 'illustration' : '')}>
      {data && <div className="deep-sky" aria-hidden="true" ref={sky} />}
      <canvas className="atmosphere" ref={atmosphere} aria-hidden="true" />
      <canvas className="outgoing-map" ref={outgoing} aria-hidden="true" />
      <canvas
        className="map-canvas"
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
          <button onClick={() => controls.current.center()}>Centralizar</button>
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
