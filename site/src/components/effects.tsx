"use client";

import { motion, useMotionValue, useScroll, useSpring } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { useEffect, useState } from "react";

/** Signature #2: a three-color thread that stitches the page together as you scroll. */
export function ScrollThread() {
  const { scrollYProgress } = useScroll();
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-y-0 left-5 z-40 hidden w-px bg-white/[0.06] xl:block">
      <motion.div style={{ scaleY }} className="h-full w-px origin-top bg-linear-to-b from-studio via-ai to-originals" />
    </div>
  );
}

/** Signature #6: a soft glow that follows the cursor (desktop only). */
export function CursorGlow() {
  // Always render the same markup on server and client (returning null for
  // reduced-motion users caused a hydration mismatch); opacity hides it instead.
  const reduce = usePrefersReducedMotion();
  const [on, setOn] = useState(false);
  const x = useMotionValue(-1000);
  const y = useMotionValue(-1000);
  const sx = useSpring(x, { stiffness: 150, damping: 25, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 150, damping: 25, mass: 0.6 });

  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      setOn(true);
    };
    const leave = () => setOn(false);
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      setOn(false);
    };
  }, [reduce, x, y]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-30 size-[520px] rounded-full mix-blend-screen"
      style={{
        x: sx,
        y: sy,
        translateX: "-50%",
        translateY: "-50%",
        opacity: on && !reduce ? 1 : 0,
        transition: "opacity .4s",
        background:
          "radial-gradient(circle, rgb(79 124 255 / 0.10), rgb(168 85 247 / 0.06) 35%, rgb(255 122 89 / 0.03) 55%, transparent 70%)",
      }}
    />
  );
}
