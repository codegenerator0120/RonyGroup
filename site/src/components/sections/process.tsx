"use client";

import { motion, useInView } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { useEffect, useRef, useState } from "react";
import { processSteps } from "@/data/site";
import { DUR, EASE, STAGGER } from "@/lib/motion";
import { SectionHeading } from "@/components/ui";

const STEP_COLORS = ["var(--color-studio)", "var(--color-ai)", "var(--color-originals)", "#ffffff"];
const HOLD = 1.6; // seconds the baton rests on each step

/** Signature #4: a glowing baton passes from step to step, like a relay team. */
export function Process() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-120px" });
  const reduce = usePrefersReducedMotion();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!inView || reduce || paused) return;
    const id = setInterval(() => setStep((a) => (a + 1) % processSteps.length), HOLD * 1000);
    return () => clearInterval(id);
  }, [inView, reduce, paused]);

  // With reduced motion there is no relay: show the whole path completed.
  const last = processSteps.length - 1;
  const active = reduce ? last : step;
  const pct = last > 0 ? (active / last) * 100 : 100;

  return (
    <section id="process" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <SectionHeading
        align="center"
        chapter="04"
        eyebrow="How we pass the baton"
        title={<>From idea to launch, <span className="text-converge">together.</span></>}
        sub="Four steps, one team. Everyone touches every stage, so nothing gets lost between people."
      />

      <div ref={ref} className="relative mt-20">
        {/* relay track (desktop) */}
        <div aria-hidden className="absolute left-[12.5%] right-[12.5%] top-6 hidden h-px bg-line md:block">
          <motion.div
            className="absolute inset-y-0 left-0 bg-converge"
            animate={{ width: `${pct}%` }}
            transition={{ duration: DUR.slow, ease: EASE }}
          />
          <motion.span
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_20px_6px_rgb(168_85_247/0.6)]"
            animate={{ left: `${pct}%` }}
            transition={{ duration: DUR.slow, ease: EASE }}
          />
        </div>

        <ol
          className="grid gap-10 md:grid-cols-4 md:gap-6"
          onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
          onPointerLeave={() => setPaused(false)}
        >
          {processSteps.map((step, i) => {
            const on = i <= active;
            const current = !reduce && i === active;
            return (
              <motion.li
                key={step.title}
                className="relative flex gap-5 md:flex-col md:items-center md:text-center"
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: DUR.base, ease: EASE, delay: i * STAGGER }}
                onPointerEnter={(e) => e.pointerType === "mouse" && setStep(i)}
              >
                <span
                  className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full border font-display text-sm font-semibold transition-all duration-500 ease-converge"
                  style={{
                    borderColor: on ? STEP_COLORS[i] : "var(--color-line)",
                    background: current ? `color-mix(in oklab, ${STEP_COLORS[i]} 22%, var(--color-bg))` : "var(--color-bg)",
                    color: on ? "var(--color-ink)" : "var(--color-muted)",
                    boxShadow: current ? `0 0 30px -4px ${STEP_COLORS[i]}` : "none",
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className={`font-display text-xl font-semibold transition-colors duration-500 md:mt-6 ${on ? "text-ink" : "text-muted"}`}>
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
