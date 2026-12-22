"use client";

import { useEffect, useRef } from "react";
import { FRAG, VERT, strandsFor } from "./shaders";

/**
 * Signature #7: a full-page "woven threads" background (WebGL2, no libraries).
 * Three sheer ribbons, one per division, flow in from the edges and weave
 * together in the middle; scrolling braids them tighter. The cursor softly
 * parts and lights the threads. Falls back to the plain background without
 * WebGL2, and renders one still frame for reduced-motion users.
 */

const BG = [7 / 255, 8 / 255, 13 / 255];
const COLORS = [
  0x4f / 255, 0x7c / 255, 0xff / 255, // studio
  0xa8 / 255, 0x55 / 255, 0xf7 / 255, // ai
  0xff / 255, 0x7a / 255, 0x59 / 255, // originals
];
const INTRO_DELAY = 0.1; // s
const INTRO_LEN = 2.2; // s

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
  return s;
}

export function ThreadsBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    if (!gl) return; // no WebGL2: the regular background stays

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG(strandsFor(coarse))));
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link error");
    } catch (err) {
      console.warn("[threads] disabled:", err);
      return;
    }
    gl.useProgram(prog);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u("uRes"), uTime = u("uTime"), uScroll = u("uScroll"), uIntro = u("uIntro");
    const uMouse = u("uMouse"), uEnergy = u("uEnergy");
    gl.uniform3fv(u("uBg"), BG);
    gl.uniform3fv(u("uC[0]"), COLORS);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const resize = () => {
      // fine lines need real resolution, but cap it: it's a background
      const scale = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.25);
      canvas.width = Math.max(2, Math.round(window.innerWidth * scale));
      canvas.height = Math.max(2, Math.round(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    // pointer in the shader's centered space; eased so the lens glides
    const target = { x: 0, y: -2 };
    const mouse = { x: 0, y: -2 };
    let energy = 0;
    const onPointer = (e: PointerEvent) => {
      const h = window.innerHeight;
      const nx = (e.clientX - window.innerWidth / 2) / h;
      const ny = 0.5 - e.clientY / h;
      if (target.y > -1.5) energy = Math.min(1, energy + Math.hypot(nx - target.x, ny - target.y) * 6);
      else { mouse.x = nx; mouse.y = ny; } // first event: no jump from off-screen
      target.x = nx; target.y = ny;
    };
    const onLeave = () => { target.y = -2; };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { resize(); if (reduce) frame(); }, 150);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    let running = true;
    let shown = false;
    const start = performance.now() / 1000;

    const frame = () => {
      const t = performance.now() / 1000 - start;
      const k = Math.min(1, Math.max(0, (t - INTRO_DELAY) / INTRO_LEN));
      const intro = reduce ? 1 : 1 - Math.pow(1 - k, 3);

      mouse.x += (target.x - mouse.x) * 0.08;
      mouse.y += (target.y - mouse.y) * 0.08;
      energy *= 0.94;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce ? 0 : t);
      gl.uniform1f(uScroll, window.scrollY / Math.max(1, window.innerHeight));
      gl.uniform1f(uIntro, intro);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uEnergy, reduce ? 0 : energy);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (!shown) {
        shown = true;
        canvas.style.opacity = "1";
      }
      if (running && !reduce) raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      const visible = document.visibilityState === "visible";
      if (visible && !running && !reduce) {
        running = true;
        raf = requestAnimationFrame(frame);
      } else if (!visible) {
        running = false;
        cancelAnimationFrame(raf);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onLost = (e: Event) => {
      e.preventDefault();
      running = false;
      cancelAnimationFrame(raf);
      canvas.style.opacity = "0";
    };
    canvas.addEventListener("webglcontextlost", onLost);

    // reduced motion: one still frame, redrawn only when the page scrolls
    const redraw = () => frame();
    if (reduce) {
      frame();
      window.addEventListener("scroll", redraw, { passive: true });
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("scroll", redraw);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-0 transition-opacity duration-1000"
    />
  );
}
