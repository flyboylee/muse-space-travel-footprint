import { useEffect, useRef, useState } from "react";
import { LAND_DOTS } from "./landDots";

export interface GlobePlace {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

interface Props {
  places: GlobePlace[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Increment nonce to fly the globe to a place. */
  focus: { id: number; nonce: number } | null;
}

const DEG = Math.PI / 180;

type Vec = { x: number; y: number; z: number };

function latLngToVec(lat: number, lng: number): Vec {
  const phi = lat * DEG;
  const lam = lng * DEG;
  return {
    x: Math.cos(phi) * Math.sin(lam),
    y: Math.sin(phi),
    z: Math.cos(phi) * Math.cos(lam),
  };
}

// Precomputed unit vectors for the dot-matrix landmass.
const DOT_VECS: Vec[] = (() => {
  const out: Vec[] = [];
  for (let i = 0; i + 1 < LAND_DOTS.length; i += 2) {
    const lat = (LAND_DOTS[i] ?? 0) / 100;
    const lng = (LAND_DOTS[i + 1] ?? 0) / 100;
    out.push(latLngToVec(lat, lng));
  }
  return out;
})();

// Deterministic starfield.
const STARS = (() => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return Array.from({ length: 170 }, () => ({
    x: rand(),
    y: rand(),
    r: 0.4 + rand() * 1.1,
    a: 0.25 + rand() * 0.65,
    p: rand() * Math.PI * 2,
  }));
})();

function sunVector(now: Date): Vec {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start) / 86400000);
  const declination = -23.44 * Math.cos(((360 / 365) * (dayOfYear + 10)) * DEG);
  const utcHours =
    now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const subsolarLng = 15 * (12 - utcHours);
  return latLngToVec(declination, subsolarLng);
}

function slerp(a: Vec, b: Vec, t: number): Vec {
  const dot = Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z));
  const angle = Math.acos(dot);
  if (angle < 1e-6) return a;
  const s = Math.sin(angle);
  const wa = Math.sin((1 - t) * angle) / s;
  const wb = Math.sin(t * angle) / s;
  return {
    x: a.x * wa + b.x * wb,
    y: a.y * wa + b.y * wb,
    z: a.z * wa + b.z * wb,
  };
}

export function Globe({ places, selectedId, onSelect, focus }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 360, h: 340 });
  const [playing, setPlaying] = useState(
    () =>
      typeof window === "undefined" ||
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const stateRef = useRef({
    centerLng: 68,
    centerLat: 24,
    dragging: false,
    lastX: 0,
    lastY: 0,
    moved: 0,
    idleUntil: 0,
    tween: null as null | {
      fromLng: number;
      fromLat: number;
      toLng: number;
      toLat: number;
      start: number;
      dur: number;
    },
    markerHits: [] as { id: number; x: number; y: number }[],
  });
  const placesRef = useRef(places);
  placesRef.current = places;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      setSize({ w, h: Math.min(Math.max(w * 0.94, 300), 540) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fly to a place when focus changes.
  useEffect(() => {
    if (!focus) return;
    const place = placesRef.current.find((p) => p.id === focus.id);
    if (!place) return;
    const st = stateRef.current;
    let delta = ((place.lng - st.centerLng + 540) % 360) - 180;
    if (!Number.isFinite(delta)) delta = 0;
    st.tween = {
      fromLng: st.centerLng,
      fromLat: st.centerLat,
      toLng: st.centerLng + delta,
      toLat: Math.max(-55, Math.min(70, place.lat)),
      start: performance.now(),
      dur: 950,
    };
    st.idleUntil = performance.now() + 4200;
  }, [focus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const draw = (nowMs: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (nowMs - last) / 1000);
      last = nowMs;
      const st = stateRef.current;
      const { w, h } = size;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (st.tween) {
        const t = Math.min(1, (nowMs - st.tween.start) / st.tween.dur);
        const e = 1 - Math.pow(1 - t, 3);
        st.centerLng = st.tween.fromLng + (st.tween.toLng - st.tween.fromLng) * e;
        st.centerLat = st.tween.fromLat + (st.tween.toLat - st.tween.fromLat) * e;
        if (t >= 1) st.tween = null;
      } else if (playingRef.current && !st.dragging && nowMs > st.idleUntil) {
        st.centerLng += dt * 1.6;
      }

      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) / 2 - 26;

      // Backdrop
      const bg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(w, h) * 0.75);
      bg.addColorStop(0, "#0a1a33");
      bg.addColorStop(0.55, "#060f22");
      bg.addColorStop(1, "#03071a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Stars
      for (const s of STARS) {
        const tw = 0.75 + 0.25 * Math.sin(nowMs / 900 + s.p);
        ctx.globalAlpha = s.a * tw;
        ctx.fillStyle = "#cfe2ff";
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Atmosphere halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.22);
      halo.addColorStop(0, "rgba(87,200,220,0.28)");
      halo.addColorStop(0.5, "rgba(87,200,220,0.10)");
      halo.addColorStop(1, "rgba(87,200,220,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2);
      ctx.fill();

      // Ocean disc
      const ocean = ctx.createRadialGradient(
        cx - R * 0.35,
        cy - R * 0.35,
        R * 0.1,
        cx,
        cy,
        R,
      );
      ocean.addColorStop(0, "#14315c");
      ocean.addColorStop(0.7, "#0b2145");
      ocean.addColorStop(1, "#071633");
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      const lam0 = st.centerLng * DEG;
      const phi0 = st.centerLat * DEG;
      const cosL = Math.cos(lam0);
      const sinL = Math.sin(lam0);
      const cosP = Math.cos(phi0);
      const sinP = Math.sin(phi0);
      const project = (v: Vec, lift = 1) => {
        const x1 = v.x * cosL - v.z * sinL;
        const z1 = v.x * sinL + v.z * cosL;
        const y2 = v.y * cosP - z1 * sinP;
        const z2 = v.y * sinP + z1 * cosP;
        return {
          x: cx + R * lift * x1,
          y: cy - R * lift * y2,
          z: z2,
        };
      };

      // Land dots with real day/night shading
      const sun = sunVector(new Date());
      const buckets: { color: string; pts: { x: number; y: number; r: number }[] }[] = [
        { color: "rgba(64,92,140,0.55)", pts: [] },
        { color: "rgba(116,158,205,0.8)", pts: [] },
        { color: "rgba(196,226,250,0.95)", pts: [] },
      ];
      const baseR = Math.max(1.05, R / 175);
      for (const v of DOT_VECS) {
        const p = project(v);
        if (p.z <= 0.015) continue;
        const cosZen = v.x * sun.x + v.y * sun.y + v.z * sun.z;
        const bucket = cosZen > 0.22 ? buckets[2] : cosZen > -0.12 ? buckets[1] : buckets[0];
        bucket?.pts.push({ x: p.x, y: p.y, r: baseR * (0.7 + 0.5 * p.z) });
      }
      for (const bucket of buckets) {
        ctx.fillStyle = bucket.color;
        ctx.beginPath();
        for (const pt of bucket.pts) {
          ctx.moveTo(pt.x + pt.r, pt.y);
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // Rim
      ctx.strokeStyle = "rgba(120,190,225,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      const currentPlaces = placesRef.current;
      const hub = currentPlaces[0];
      const hubVec = hub ? latLngToVec(hub.lat, hub.lng) : null;

      // Arcs from hub to every other place
      if (hub && hubVec) {
        currentPlaces.slice(1).forEach((place, idx) => {
          const target = latLngToVec(place.lat, place.lng);
          const dot = Math.min(
            1,
            Math.max(-1, hubVec.x * target.x + hubVec.y * target.y + hubVec.z * target.z),
          );
          const angle = Math.acos(dot);
          const liftH = 0.05 + 0.26 * (angle / Math.PI);
          const segments = 56;
          let prev: { x: number; y: number; z: number } | null = null;
          for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const v = slerp(hubVec, target, t);
            const lift = 1 + Math.sin(Math.PI * t) * liftH;
            const p = project(v, lift);
            if (prev && p.z > -0.28 && prev.z > -0.28) {
              const alpha = Math.max(0, Math.min(0.9, 0.12 + 0.85 * ((p.z + prev.z) / 2)));
              ctx.strokeStyle = `rgba(245,181,68,${alpha.toFixed(3)})`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }
            prev = p;
          }
          // Travelling light along the arc
          const tFly = (nowMs / 9000 + idx * 0.17) % 1;
          const vFly = slerp(hubVec, target, tFly);
          const pFly = project(vFly, 1 + Math.sin(Math.PI * tFly) * liftH);
          if (pFly.z > 0) {
            const glow = ctx.createRadialGradient(pFly.x, pFly.y, 0, pFly.x, pFly.y, 9);
            glow.addColorStop(0, "rgba(255,214,130,0.95)");
            glow.addColorStop(0.35, "rgba(245,181,68,0.55)");
            glow.addColorStop(1, "rgba(245,181,68,0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(pFly.x, pFly.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffe9bd";
            ctx.beginPath();
            ctx.arc(pFly.x, pFly.y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }

      // Markers
      st.markerHits = [];
      currentPlaces.forEach((place, idx) => {
        const v = latLngToVec(place.lat, place.lng);
        const p = project(v);
        if (p.z <= 0.02) return;
        st.markerHits.push({ id: place.id, x: p.x, y: p.y });
        const isHub = idx === 0;
        const isSelected = place.id === selectedRef.current;
        const pulse = (nowMs / 1600 + idx * 0.23) % 1;
        ctx.strokeStyle = `rgba(245,181,68,${(0.55 * (1 - pulse)).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5 + pulse * 13, 0, Math.PI * 2);
        ctx.stroke();
        if (isHub || isSelected) {
          ctx.strokeStyle = "rgba(255,233,189,0.9)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, isHub ? 8 : 7, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "#f5b544";
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHub ? 4.2 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff6e0";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
        ctx.fill();

        if (isHub || isSelected) {
          const label = place.name;
          ctx.font = "600 12px system-ui, 'PingFang TC', sans-serif";
          const tw = ctx.measureText(label).width;
          const lx = Math.min(Math.max(p.x + 12, 6), w - tw - 18);
          const ly = Math.max(p.y - 22, 8);
          ctx.fillStyle = "rgba(4,12,28,0.82)";
          ctx.strokeStyle = "rgba(245,181,68,0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(lx, ly, tw + 14, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffe9bd";
          ctx.textBaseline = "middle";
          ctx.fillText(label, lx + 7, ly + 11.5);
        }
      });
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    st.dragging = true;
    st.moved = 0;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.tween = null;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.moved += Math.abs(dx) + Math.abs(dy);
    const k = 110 / Math.max(160, Math.min(size.w, size.h));
    st.centerLng -= dx * k;
    st.centerLat = Math.max(-60, Math.min(75, st.centerLat + dy * k));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    st.dragging = false;
    st.idleUntil = performance.now() + 3500;
    if (st.moved < 6) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      let best: { id: number; d: number } | null = null;
      for (const hit of st.markerHits) {
        const d = Math.hypot(hit.x - x, hit.y - y);
        if (d < 26 && (!best || d < best.d)) best = { id: hit.id, d };
      }
      if (best) onSelect(best.id);
    }
  };

  const resetView = () => {
    const st = stateRef.current;
    let delta = ((68 - st.centerLng + 540) % 360) - 180;
    if (!Number.isFinite(delta)) delta = 0;
    st.tween = {
      fromLng: st.centerLng,
      fromLat: st.centerLat,
      toLng: st.centerLng + delta,
      toLat: 24,
      start: performance.now(),
      dur: 800,
    };
    st.idleUntil = performance.now() + 2500;
  };

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h, touchAction: "pan-y", cursor: "grab" }}
        role="img"
        aria-label={`旅行足跡地球，已點亮 ${places.length} 處：${places.map((p) => p.name).join("、")}。可拖動旋轉，點按標記查看地點。`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          stateRef.current.dragging = false;
        }}
      />
      <div className="absolute right-3 top-3 flex gap-2">
        <button
          type="button"
          aria-label={playing ? "暫停地球自轉" : "繼續地球自轉"}
          onClick={() => setPlaying((v) => !v)}
          className="rounded-full border border-[rgba(120,170,220,0.4)] bg-[rgba(6,16,36,0.72)] px-3 py-1.5 text-xs font-medium text-[#cfe2ff] backdrop-blur"
        >
          {playing ? "暫停自轉" : "繼續自轉"}
        </button>
        <button
          type="button"
          aria-label="回到全景視角"
          onClick={resetView}
          className="rounded-full border border-[rgba(120,170,220,0.4)] bg-[rgba(6,16,36,0.72)] px-3 py-1.5 text-xs font-medium text-[#cfe2ff] backdrop-blur"
        >
          全景
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-2.5 left-0 right-0 text-center text-[11px] tracking-wide text-[#7e97ba]">
        拖動旋轉 · 點按光點查看 · 明暗為此刻真實晝夜
      </p>
    </div>
  );
}
