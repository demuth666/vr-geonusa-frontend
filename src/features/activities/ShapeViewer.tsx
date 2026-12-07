import { useEffect, useRef } from 'react';
import type { Mesh, Vec3 } from './geometry';

export type ViewName = 'bebas' | 'depan' | 'atas' | 'samping';

const VIEW_ANGLES: Record<ViewName, { yaw: number; pitch: number }> = {
  bebas: { yaw: -0.55, pitch: 0.38 },
  depan: { yaw: 0, pitch: 0 },
  atas: { yaw: 0, pitch: 1.5 },
  samping: { yaw: 1.57, pitch: 0 },
};

function draw(canvas: HTMLCanvasElement, meshes: Mesh[], yaw: number, pitch: number, showPoints: boolean) {
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  if (!ctx || !rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = rect.width;
  const h = rect.height;
  ctx.clearRect(0, 0, w, h);

  const all = meshes.flatMap((m) => m.v);
  if (!all.length) return;
  const bounds = [0, 1, 2].map((i) => [Math.min(...all.map((p) => p[i])), Math.max(...all.map((p) => p[i]))]);
  const center = bounds.map((b) => (b[0] + b[1]) / 2);
  const size = Math.max(...bounds.map((b) => b[1] - b[0]), 1);
  const rY = Math.cos(yaw), sY = Math.sin(yaw), rX = Math.cos(pitch), sX = Math.sin(pitch);
  const rot = (p: Vec3): Vec3 => {
    const x = p[0] - center[0], y = p[1] - center[1], z = p[2] - center[2];
    const xx = x * rY + z * sY, zz = -x * sY + z * rY;
    return [xx, y * rX - zz * sX, y * sX + zz * rX];
  };
  const unit = (0.53 * Math.min(w, h)) / size;
  const camera = 3.6 * size;
  const project = (p: Vec3) => {
    const f = camera / (camera - p[2]);
    return [w / 2 + p[0] * unit * f, h / 2 - p[1] * unit * f];
  };

  // Painter's algorithm: bidang terjauh digambar lebih dulu.
  const polys: { pts: number[][]; dep: number; col: string; fi: number }[] = [];
  meshes.forEach((m) => {
    const rv = m.v.map(rot);
    m.f.forEach((face, i) => {
      polys.push({
        pts: face.map((j) => project(rv[j])),
        dep: face.reduce((s, j) => s + rv[j][2], 0) / face.length,
        col: m.color,
        fi: i,
      });
    });
  });
  polys
    .sort((a, b) => a.dep - b.dep)
    .forEach((p) => {
      ctx.beginPath();
      p.pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      const rgb = (p.col.match(/[a-f0-9]{2}/gi) ?? []).map((hx) => parseInt(hx, 16));
      const brightness = 0.77 + (p.fi % 5) * 0.07;
      ctx.fillStyle = `rgb(${rgb.map((c) => Math.min(255, Math.round(c * brightness))).join(',')})`;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.45;
      ctx.stroke();
    });

  if (showPoints) {
    meshes.forEach((m) =>
      m.v.map(rot).forEach((p) => {
        const q = project(p);
        ctx.beginPath();
        ctx.arc(q[0], q[1], 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();
      })
    );
  }
}

/**
 * Viewer bangun ruang 2D-canvas tanpa library 3D: putar dengan drag
 * (mouse/sentuh), atau pilih sudut pandang baku lewat tombol.
 */
export default function ShapeViewer({
  meshes,
  label,
  hint = 'Geser untuk memutar',
  ariaLabel,
  showPoints = false,
  views,
}: {
  meshes: Mesh[];
  label: string;
  hint?: string;
  ariaLabel: string;
  showPoints?: boolean;
  views: { view: ViewName; label: string }[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angle = useRef({ ...VIEW_ANGLES.bebas });
  const latest = useRef({ meshes, showPoints });
  latest.current = { meshes, showPoints };
  const raf = useRef(0);

  const redraw = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const c = canvasRef.current;
      if (c) draw(c, latest.current.meshes, angle.current.yaw, angle.current.pitch, latest.current.showPoints);
    });
  };

  useEffect(redraw, [meshes, showPoints]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dragging = false, startX = 0, startY = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const moveH = (e: PointerEvent) => {
      if (!dragging) return;
      angle.current.yaw += (e.clientX - startX) * 0.012;
      angle.current.pitch = Math.max(-1.51, Math.min(1.51, angle.current.pitch + (e.clientY - startY) * 0.012));
      startX = e.clientX;
      startY = e.clientY;
      redraw();
    };
    const up = () => (dragging = false);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', moveH);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(redraw) : null;
    ro?.observe(canvas);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', moveH);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      ro?.disconnect();
      cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="viewer-shell">
        <span className="viewer-label">{label}</span>
        <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
        <span className="viewer-hint">{hint}</span>
      </div>
      <div className="views" role="group" aria-label="Sudut pandang">
        {views.map((v) => (
          <button
            key={v.view}
            type="button"
            onClick={() => {
              angle.current = { ...VIEW_ANGLES[v.view] };
              redraw();
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
    </>
  );
}
