"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { divisionById, memberById, projects, team } from "@/data/site";
import { blurProps } from "@/lib/images";
import { DIVISION_COLOR, DUR, EASE, STAGGER } from "@/lib/motion";
import { Avatar, DivisionTag, SectionHeading } from "@/components/ui";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Signature #5: hover (or tap) a teammate to light up who they build with and what. */
export function Team() {
  const [active, setActive] = useState<string | null>(null);
  // How the last press happened: mouse users already activate on hover, so a
  // click must not toggle the card off; touch/pen/keyboard users toggle.
  const lastPointer = useRef<string>("");

  const { activeProjects, teammates } = useMemo(() => {
    if (!active) return { activeProjects: new Set<string>(), teammates: new Set<string>() };
    const ps = projects.filter((p) => p.contributors.includes(active));
    return {
      activeProjects: new Set(ps.map((p) => p.id)),
      teammates: new Set(ps.flatMap((p) => p.contributors)),
    };
  }, [active]);

  const activeMember = team.find((m) => m.id === active);

  return (
    <section id="team" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <SectionHeading
        chapter="05"
        eyebrow="The people behind it"
        title={<>The people behind <span className="text-converge">Rony Group.</span></>}
        sub="Different skills, one way of working. Hover over or tap anyone to see who they build with."
      />

      <div className="mt-16 grid gap-8 lg:grid-cols-[1fr_300px]">
        <ul
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(null);
          }}
        >
          {team.map((m, i) => {
            const color = DIVISION_COLOR[m.division];
            const dim = active !== null && !teammates.has(m.id);
            const isActive = active === m.id;
            const first = m.name.split(" ")[0];
            return (
              <motion.li
                key={m.id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: DUR.base, ease: EASE, delay: (i % 3) * STAGGER }}
              >
                {/* A <button> may only hold phrasing content, so the card uses spans styled as blocks. */}
                <button
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`${m.name}, ${m.role}. Show who ${first} builds with.`}
                  onPointerDown={(e) => (lastPointer.current = e.pointerType)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setActive(m.id)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(m.id)}
                  onClick={() => {
                    const viaMouse = lastPointer.current === "mouse";
                    lastPointer.current = "";
                    setActive((a) => (viaMouse ? m.id : a === m.id ? null : m.id));
                  }}
                  className="card group flex h-full w-full flex-col overflow-hidden text-left"
                  style={{
                    opacity: dim ? 0.45 : 1,
                    borderColor: isActive ? color : active && !dim ? `color-mix(in oklab, ${color} 40%, transparent)` : undefined,
                    boxShadow: isActive ? `0 24px 70px -28px ${color}` : undefined,
                    transform: isActive ? "translateY(-4px)" : undefined,
                  }}
                >
                  {m.image ? (
                    <span className="relative block aspect-[5/4] w-full overflow-hidden">
                      <Image
                        src={m.image}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 92vw"
                        className="object-cover object-[50%_28%] transition-[transform,filter] duration-700 ease-converge group-hover:scale-[1.04]"
                        style={{ filter: dim ? "grayscale(1) brightness(0.55)" : undefined }}
                        {...blurProps(m.image)}
                      />
                      {/* fade the portrait into the card */}
                      <span aria-hidden className="absolute inset-0 bg-linear-to-t from-surface via-surface/10 to-transparent" />
                      <span
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 h-px opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                        style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
                      />
                      <span className="absolute left-4 top-4 rounded-full bg-bg/60 backdrop-blur-md">
                        <DivisionTag division={m.division} label={divisionById[m.division].short} />
                      </span>
                    </span>
                  ) : (
                    <span className="block px-6 pt-6">
                      <Avatar member={m} size={52} decorative />
                    </span>
                  )}
                  <span className="relative flex flex-1 flex-col px-6 pb-6 pt-4">
                    <span className="block font-display text-xl font-semibold leading-tight">{m.name}</span>
                    <span className="mt-1 block text-sm leading-snug" style={{ color }}>{m.role}</span>
                    <span className="mt-3 block text-sm leading-relaxed text-muted">{m.bio}</span>
                    <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-5">
                      {!m.image && <DivisionTag division={m.division} label={divisionById[m.division].short} />}
                      {m.skills.map((s) => (
                        <span key={s} className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{s}</span>
                      ))}
                    </span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>

        {/* "Who built what" panel that reacts to the active member */}
        <motion.aside
          className="card h-fit p-6 lg:sticky lg:top-24"
          initial={{ opacity: 0, x: 40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: DUR.base, ease: EASE, delay: 0.2 }}
          aria-label="Who built what"
        >
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted">Who built what</p>
          <p className="mt-2 min-h-12 font-display text-lg" aria-live="polite">
            {activeMember ? (
              <>
                <span style={{ color: DIVISION_COLOR[activeMember.division] }}>{activeMember.name.split(" ")[0]}</span> builds with{" "}
                {plural(teammates.size - 1, "teammate")}
              </>
            ) : (
              <span className="text-muted">Everyone works across divisions.</span>
            )}
          </p>
          <ul className="mt-5 flex flex-col gap-2">
            {projects.map((p) => {
              const on = activeProjects.has(p.id);
              const color = DIVISION_COLOR[p.division];
              const builders = p.contributors.map((id) => memberById[id].name).join(", ");
              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm transition-all duration-300 ease-converge"
                  style={{
                    borderColor: on ? color : "var(--color-line)",
                    background: on ? `color-mix(in oklab, ${color} 14%, transparent)` : "transparent",
                    opacity: active && !on ? 0.35 : 1,
                  }}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="size-2 rounded-full" style={{ background: color }} />
                    {p.name}
                  </span>
                  <span role="img" className="flex -space-x-1.5" aria-label={`Built by ${builders}`}>
                    {p.contributors.map((id) => (
                      <Avatar key={id} member={memberById[id]} size={22} decorative className={id === active ? "z-10" : undefined} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </motion.aside>
      </div>
    </section>
  );
}
