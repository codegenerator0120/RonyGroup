"use client";

import { motion } from "motion/react";
import { divisions, memberById } from "@/data/site";
import { DIVISION_COLOR, DIVISION_HEX, DUR, EASE, STAGGER } from "@/lib/motion";
import { Avatar, DivisionIcon, LogoMark, SectionHeading } from "@/components/ui";

const FROM = [{ x: -48 }, { y: 40 }, { x: 48 }];
// lines from the center node down to each card (viewBox 0 0 1200 140)
const PATHS = ["M600 0 C600 70 200 60 200 140", "M600 0 L600 140", "M600 0 C600 70 1000 60 1000 140"];

export function Divisions() {
  return (
    <section id="divisions" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <SectionHeading
        align="center"
        chapter="02"
        eyebrow="Three strengths, one team"
        title={
          <>
            Three strengths. <span className="text-converge">One team.</span>
          </>
        }
        sub="Each division has its own focus, and every project draws on all three."
      />

      {/* Signature #3: the center node, with lines that draw out to each division */}
      <div className="relative mt-16">
        <motion.div
          className="relative z-10 mx-auto flex w-fit items-center gap-3 rounded-full border border-line bg-surface px-5 py-2.5"
          initial={{ opacity: 0, scale: 0.85 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: DUR.base, ease: EASE }}
        >
          <LogoMark size={24} />
          <span className="font-display text-sm font-semibold tracking-[0.18em]">RONY GROUP</span>
        </motion.div>

        <svg viewBox="0 0 1200 140" preserveAspectRatio="none" className="hidden h-20 w-full md:block" aria-hidden>
          {PATHS.map((d, i) => (
            <motion.path
              key={d}
              d={d}
              fill="none"
              stroke={DIVISION_HEX[divisions[i].id]}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 0.7 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: DUR.slow, ease: EASE, delay: 0.3 + i * STAGGER }}
            />
          ))}
        </svg>

        <div className="mt-8 grid gap-5 md:mt-0 md:grid-cols-3">
          {divisions.map((d, i) => {
            const color = DIVISION_COLOR[d.id];
            const lead = memberById[d.lead];
            return (
              <motion.article
                key={d.id}
                className="card group flex flex-col p-7 hover:-translate-y-1"
                initial={{ opacity: 0, ...FROM[i] }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: DUR.base, ease: EASE, delay: 0.6 + i * STAGGER }}
                whileHover={{ boxShadow: `0 20px 60px -20px ${DIVISION_HEX[d.id]}66` }}
              >
                <span aria-hidden className="absolute inset-x-7 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} />
                <span
                  className="flex size-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-110"
                  style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}
                >
                  <DivisionIcon division={d.id} className="size-6" />
                </span>
                <h3 className="mt-6 font-display text-2xl font-semibold">{d.name}</h3>
                <p className="mt-2 leading-relaxed text-muted">{d.oneLiner}</p>
                <ul className="mt-6 mb-8 flex flex-col gap-2.5 text-sm">
                  {d.services.map((s) => (
                    <li key={s} className="flex items-center gap-2.5">
                      <span className="size-1.5 rounded-full" style={{ background: color }} />
                      {s}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center gap-3 border-t border-line pt-5 text-sm">
                  <Avatar member={lead} size={32} decorative />
                  <span>
                    <span className="block text-ink">{lead.name}</span>
                    <span className="text-xs text-muted">Division lead</span>
                  </span>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
