"use client";

import { useEffect, useRef } from "react";

/**
 * Lumen's signature: warm pools of light drifting slowly behind the hero, like late sun
 * moving across a salon wall. Canvas 2D, additive blending, rendered at reduced resolution
 * (it's all soft gradients, so nobody can tell) and paused when off-screen or hidden.
 */
const LIGHTS = [
  // clean golds and a touch of rose; no greys, which turn muddy on near-black
  { color: [240, 190, 120], r: 0.5, x: 0.74, y: 0.26, sx: 0.07, sy: 0.05, speed: 0.11, phase: 0 },
  { color: [236, 128, 112], r: 0.34, x: 0.92, y: 0.7, sx: 0.05, sy: 0.08, speed: 0.08, phase: 2.1 },
  { color: [214, 150, 80], r: 0.42, x: 0.42, y: 0.95, sx: 0.12, sy: 0.04, speed: 0.06, phase: 4.2 },
  { color: [255, 214, 160], r: 0.16, x: 0.64, y: 0.4, sx: 0.12, sy: 0.09, speed: 0.15, phase: 1.3 },
] as const;

export function LightField({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const SCALE = 0.5; // soft light needs few pixels
    let w = 0, h = 0, raf = 0, visible = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width * SCALE));
      h = Math.max(1, Math.round(rect.height * SCALE));
      canvas.width = w;
      canvas.height = h;
    };

    const draw = (t: number) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const s = Math.max(w, h);
      for (const l of LIGHTS) {
        const k = t * l.speed + l.phase;
        const x = (l.x + Math.sin(k) * l.sx) * w;
        const y = (l.y + Math.cos(k * 0.8) * l.sy) * h;
        const r = l.r * s * (1 + Math.sin(k * 1.3) * 0.06);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const [cr, cg, cb] = l.color;
        g.addColorStop(0, `rgba(${cr},${cg},${cb},0.3)`);
        g.addColorStop(0.4, `rgba(${cr},${cg},${cb},0.09)`);
        g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    };

    const loop = (ms: number) => {
      draw(ms / 1000);
      if (visible) raf = requestAnimationFrame(loop);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (still) draw(0);
    });
    ro.observe(canvas);
    if (still) {
      draw(0);
      return () => ro.disconnect();
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    const onVis = () => {
      visible = !document.hidden;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none size-full ${className}`} />;
}
