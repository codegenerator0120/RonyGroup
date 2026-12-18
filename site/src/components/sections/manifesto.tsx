"use client";

import { motion } from "motion/react";
import { manifesto } from "@/data/site";
import { DUR, EASE, STAGGER } from "@/lib/motion";
import { SectionHeading } from "@/components/ui";

const ACCENTS = ["var(--color-studio)", "var(--color-ai)", "var(--color-originals)"];

export function Manifesto() {
  return (
    <section id="about" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <div className="grid gap-14 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <SectionHeading chapter="01" eyebrow="How we think together" title={manifesto.title} sub={manifesto.text} />

        <ol className="relative flex flex-col gap-4">
          {manifesto.values.map((v, i) => (
            <motion.li
              key={v.title}
              className="card group flex gap-5 p-6 hover:-translate-y-0.5 hover:border-white/15"
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: DUR.base, ease: EASE, delay: i * STAGGER }}
            >
              <span
                className="font-display text-sm font-semibold tabular-nums"
                style={{ color: ACCENTS[i] }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold">{v.title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted">{v.text}</p>
              </div>
              <span
                aria-hidden
                className="absolute inset-y-4 left-0 w-px opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                style={{ background: ACCENTS[i] }}
              />
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
