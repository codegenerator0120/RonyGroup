"use client";

import { motion } from "motion/react";
import { divisions, projects, site, team } from "@/data/site";
import { DIVISION_COLOR, DUR, EASE, STAGGER } from "@/lib/motion";
import { ArrowIcon, Avatar } from "@/components/ui";

const MERGE = 1.4; // seconds for the three shapes to come together

/** Signature #1: three division shapes fly in from apart and merge into the Rony mark. */
function MergeMark() {
  const circles = [
    { id: "studio", cx: 78, cy: 82, from: { x: -260, y: -60 } },
    { id: "ai", cx: 122, cy: 82, from: { x: 260, y: -60 } },
    { id: "originals", cx: 100, cy: 120, from: { x: 0, y: 220 } },
  ] as const;

  return (
    <div className="relative mx-auto size-32 sm:size-40">
      {/* glow that blooms once the pieces merge */}
      <motion.div
        aria-hidden
        className="absolute inset-0 rounded-full bg-converge blur-3xl"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 0.35, scale: 1.1 }}
        transition={{ duration: DUR.slow, ease: EASE, delay: MERGE - 0.2 }}
      />
      <svg viewBox="0 0 200 200" className="relative size-full overflow-visible" style={{ isolation: "isolate" }} aria-hidden>
        {circles.map((c, i) => (
          <motion.circle
            key={c.id}
            cx={c.cx}
            cy={c.cy}
            r="40"
            fill={DIVISION_COLOR[c.id]}
            style={{ mixBlendMode: "screen" }}
            initial={{ x: c.from.x, y: c.from.y, opacity: 0, scale: 0.6 }}
            animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            transition={{ duration: MERGE, ease: EASE, delay: 0.15 + i * STAGGER }}
          />
        ))}
        {/* the "click" ring when they lock together */}
        <motion.circle
          cx="100"
          cy="95"
          r="70"
          fill="none"
          stroke="white"
          strokeWidth="1"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: [0, 0.5, 0], scale: [0.7, 1.25, 1.4] }}
          transition={{ duration: 1.2, ease: EASE, delay: MERGE }}
          style={{ transformOrigin: "100px 95px" }}
        />
      </svg>
    </div>
  );
}

function Word({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
      <motion.span
        className={`inline-block ${className ?? ""}`}
        initial={{ y: "105%" }}
        animate={{ y: 0 }}
        transition={{ duration: DUR.slow, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export function Hero() {
  const t = MERGE + 0.1; // text starts as the merge completes
  const stats = [
    { value: team.length, label: "members" },
    { value: divisions.length, label: "divisions" },
    { value: projects.length, label: "projects" },
    { value: 1, label: "team" },
  ];

  return (
    <section id="top" className="relative flex min-h-svh items-center overflow-hidden pt-20 pb-16">
      {/* Background layer: fades out toward the bottom so the hero melts into the next section (no hard edge) */}
      <div
        aria-hidden
        className="noise pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_0%,black_55%,transparent_100%)]"
      >
      <div className="bg-grid absolute inset-0" />

      {/* three ambient orbs drifting toward the center */}
      {(["studio", "ai", "originals"] as const).map((id, i) => {
        const pos = [
          "left-[-10%] top-[10%]",
          "right-[-10%] top-[5%]",
          "bottom-[-25%] left-1/2 -translate-x-1/2",
        ][i];
        const drift = [
          { x: [0, 60, 30], y: [0, 30, 10] },
          { x: [0, -60, -30], y: [0, 40, 20] },
          { x: [0, 0, 0], y: [0, -50, -20] },
        ][i];
        return (
          <motion.div
            key={id}
            aria-hidden
            className={`absolute size-[38rem] rounded-full opacity-25 blur-[120px] ${pos}`}
            style={{ background: DIVISION_COLOR[id] }}
            animate={drift}
            transition={{ duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
          />
        );
      })}
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-6 text-center">
        <MergeMark />

        <motion.p
          className="mt-6 text-xs font-medium uppercase tracking-[0.35em] text-muted"
          initial={{ opacity: 0, letterSpacing: "0.6em" }}
          animate={{ opacity: 1, letterSpacing: "0.35em" }}
          transition={{ duration: DUR.slow, ease: EASE, delay: t - 0.3 }}
        >
          {site.name}
        </motion.p>

        <h1 className="mt-4 font-display text-[clamp(3rem,10vw,7rem)] font-semibold leading-[0.95] tracking-tight">
          <Word delay={t}>{site.headline[0]}</Word>
          <br />
          <Word delay={t + 0.15} className="text-converge">
            {site.headline[1]}
          </Word>
        </h1>

        <p className="mt-5 flex justify-center gap-3 font-display text-lg font-medium sm:text-xl">
          {site.tagline.map((word, i) => (
            <motion.span
              key={word}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DUR.base, ease: EASE, delay: t + 0.45 + i * STAGGER }}
              style={{ color: DIVISION_COLOR[divisions[i].id] }}
            >
              {word}
            </motion.span>
          ))}
        </p>

        <motion.p
          className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted text-pretty"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR.base, ease: EASE, delay: t + 0.7 }}
        >
          {site.intro}
        </motion.p>

        <motion.div
          className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR.base, ease: EASE, delay: t + 0.85 }}
        >
          <a
            href="#projects"
            className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-ink px-6 py-3.5 font-medium text-bg transition-transform duration-200 hover:-translate-y-0.5"
          >
            See what we built together
            <ArrowIcon className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
          </a>
          <a
            href="#contact"
            className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3.5 font-medium text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/5"
          >
            Work with us
          </a>
        </motion.div>

        {/* "Many minds": the team's faces converge into one row */}
        <div className="mt-8 flex items-center justify-center gap-4">
          <div className="flex -space-x-3">
            {team.map((m, i) => (
              <motion.span
                key={m.id}
                className="relative"
                style={{ zIndex: team.length - i }}
                initial={{ opacity: 0, x: (i - (team.length - 1) / 2) * 26, scale: 0.8 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ duration: DUR.slow, ease: EASE, delay: t + 0.95 + i * 0.06 }}
              >
                <Avatar member={m} size={40} eager />
              </motion.span>
            ))}
          </div>
          <motion.p
            className="text-left text-sm leading-tight text-muted"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: DUR.base, ease: EASE, delay: t + 1.3 }}
          >
            <span className="block font-medium text-ink">{team.length} builders.</span>
            One team.
          </motion.p>
        </div>

        <motion.dl
          className="mx-auto mt-10 grid max-w-2xl grid-cols-4 divide-x divide-line rounded-2xl border border-line bg-white/[0.02] backdrop-blur"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR.base, ease: EASE, delay: t + 1.4 }}
        >
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col px-2 py-4">
              <dt className="order-2 text-xs text-muted sm:text-sm">{s.label}</dt>
              <dd className="order-1 font-display text-2xl font-semibold sm:text-3xl">{s.value}</dd>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}
