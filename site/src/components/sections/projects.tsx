"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { divisionById, divisions, memberById, projects, type DivisionId, type Project } from "@/data/site";
import { DIVISION_COLOR, DUR, EASE, STAGGER } from "@/lib/motion";
import { blurProps } from "@/lib/images";
import { Avatar, DivisionTag, LogoMark, SectionHeading } from "@/components/ui";

type Filter = "all" | DivisionId;

/** Project cover: a real screenshot or concept art when available, otherwise code-drawn placeholder art per division. */
function ProjectArt({ project }: { project: Project }) {
  const c = DIVISION_COLOR[project.division];
  if (project.image)
    return (
      <>
        <Image
          src={project.image}
          alt={project.imageAlt ?? `${project.name} concept illustration`}
          fill
          sizes="(min-width: 1152px) 360px, (min-width: 1024px) 31vw, (min-width: 768px) 46vw, 92vw"
          className="object-cover transition-transform duration-700 ease-converge group-hover:scale-[1.04]"
          {...blurProps(project.image)}
        />
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-bg/70 via-transparent to-transparent" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-0 mix-blend-screen transition-opacity duration-500 group-hover:opacity-100"
          style={{ background: `radial-gradient(80% 60% at 50% 100%, color-mix(in oklab, ${c} 22%, transparent), transparent 70%)` }}
        />
      </>
    );

  return (
    <div className="absolute inset-0 transition-transform duration-500 ease-converge group-hover:scale-105" style={{ background: `radial-gradient(120% 90% at 50% 0%, color-mix(in oklab, ${c} 35%, transparent), transparent 70%)` }}>
      <div className="bg-grid absolute inset-0 opacity-60" />
      <div className="absolute inset-x-8 bottom-0 top-8 rounded-t-xl border border-b-0 border-white/10 bg-bg/70 p-4 backdrop-blur">
        {project.division === "studio" && (
          <div className="flex h-full flex-col gap-2">
            <div className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full bg-white/20" />)}</div>
            <div className="grid flex-1 grid-cols-3 gap-2">
              <div className="col-span-2 rounded-md" style={{ background: `color-mix(in oklab, ${c} 30%, transparent)` }} />
              <div className="rounded-md bg-white/5" />
              <div className="rounded-md bg-white/5" />
              <div className="col-span-2 rounded-md bg-white/5" />
            </div>
          </div>
        )}
        {project.division === "ai" && (
          <div className="flex h-full flex-col justify-center gap-2 text-[10px]">
            <span className="w-3/5 rounded-lg rounded-bl-sm bg-white/8 px-3 py-2 text-muted">Can I book for Friday?</span>
            <span className="ml-auto w-3/5 rounded-lg rounded-br-sm px-3 py-2 text-white" style={{ background: `color-mix(in oklab, ${c} 55%, transparent)` }}>Done. Friday 3pm ✓</span>
          </div>
        )}
        {project.division === "originals" && (
          <div className="grid h-full grid-cols-6 grid-rows-3 gap-1.5">
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} className="rounded-[3px]" style={{ background: [2, 7, 8, 13, 15].includes(i) ? c : "rgb(255 255 255 / 0.05)", opacity: [2, 7, 8, 13, 15].includes(i) ? 0.8 : 1 }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Small pill with a project thumbnail, used in the cross-division highlight. */
function ProjectChip({ id }: { id: string }) {
  const p = projects.find((x) => x.id === id);
  if (!p) return null;
  const c = DIVISION_COLOR[p.division];
  return (
    <span className="flex items-center gap-2 rounded-full px-3.5 py-1.5" style={{ background: `color-mix(in oklab, ${c} 22%, transparent)` }}>
      <span className="size-2 rounded-full" style={{ background: c, boxShadow: `0 0 10px 2px ${c}` }} />
      {p.name}
    </span>
  );
}

function ProjectCard({ project, index, ref }: { project: Project; index: number; ref?: React.Ref<HTMLElement> }) {
  const color = DIVISION_COLOR[project.division];
  const builders = project.contributors.map((id) => memberById[id].name).join(", ");
  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      // stagger only the entrance; re-layout and exit after filtering stay immediate
      whileInView={{ opacity: 1, scale: 1, transition: { duration: DUR.base, ease: EASE, delay: (index % 3) * STAGGER } }}
      viewport={{ once: true, margin: "-60px" }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: DUR.base, ease: EASE }}
      className="card group flex flex-col overflow-hidden hover:-translate-y-1 hover:border-white/15"
    >
      <div className="relative aspect-[16/10] overflow-hidden border-b border-line">
        <ProjectArt project={project} />
        <span className="absolute right-3 top-3 rounded-full border border-white/10 bg-bg/70 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
          {project.status}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <DivisionTag division={project.division} label={divisionById[project.division].short} />
        <h3 className="mt-4 font-display text-2xl font-semibold">{project.name}</h3>
        <p className="mt-1 text-sm font-medium" style={{ color }}>{project.tagline}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted">{project.description}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {project.tech.map((t) => (
            <li key={t} className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{t}</li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <div className="flex items-center gap-2.5">
            <div role="img" aria-label={`Built by ${builders}`} className="flex -space-x-2">
              {project.contributors.map((id) => (
                <Avatar key={id} member={memberById[id]} size={28} decorative />
              ))}
            </div>
            <span aria-hidden className="text-xs text-muted">Built by {project.contributors.length}</span>
          </div>
          <div className="flex gap-3 text-xs">
            {project.demo && <a href={project.demo} className="text-ink hover:underline">Demo</a>}
            {project.github && <a href={project.github} className="text-muted hover:text-ink">GitHub</a>}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export function Projects() {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = projects.filter((p) => filter === "all" || p.division === filter);
  const filters: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, ...divisions.map((d) => ({ id: d.id, label: d.short }))];

  return (
    <section id="projects" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading
          chapter="03"
          eyebrow="What we built together"
          title={<>Built <span className="text-converge">together.</span></>}
          sub="Every project has many hands on it, and you can see whose."
        />
        <div role="group" aria-label="Filter projects by division" className="flex w-fit gap-1 rounded-full border border-line bg-surface p-1">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`relative rounded-full px-4 py-2 text-sm transition-colors duration-200 ${filter === f.id ? "text-bg" : "text-muted hover:text-ink"}`}
            >
              {filter === f.id && (
                <motion.span layoutId="filter-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ duration: DUR.base, ease: EASE }} />
              )}
              <span className="relative">{f.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Cross-division highlight: proof of teamwork */}
      <motion.a
        href="#team"
        className="card group mt-14 flex flex-col items-center gap-5 overflow-hidden p-6 hover:border-white/15 sm:flex-row sm:p-7"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: DUR.base, ease: EASE }}
      >
        <div aria-hidden className="absolute inset-0 opacity-[0.07] bg-converge" />
        <div className="relative flex items-center gap-2 font-display text-sm font-semibold">
          <ProjectChip id="ronybot" />
          <span className="relative h-px w-14 overflow-hidden bg-white/15">
            <motion.span
              className="absolute inset-y-0 w-6 bg-converge"
              animate={{ x: [-24, 56] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            />
          </span>
          <ProjectChip id="ronybook" />
        </div>
        <p className="relative text-center text-ink sm:text-left">
          <span className="font-semibold">AI Labs × Studio:</span>{" "}
          <span className="text-muted">our AI assistant books real appointments inside our own booking system.</span>
        </p>
        <LogoMark size={28} className="relative ml-auto hidden sm:block" />
      </motion.a>

      <motion.div layout className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((p, i) => (
            <ProjectCard key={p.id} project={p} index={i} />
          ))}
        </AnimatePresence>
      </motion.div>

      <p className="sr-only" aria-live="polite">
        Showing {shown.length} {shown.length === 1 ? "project" : "projects"}
        {filter === "all" ? "" : ` from ${filters.find((f) => f.id === filter)?.label}`}
      </p>

      <p className="mt-8 text-center text-sm text-muted">
        More on the way. We ship a new project every few weeks, <span className="text-ink">together</span>.
      </p>
    </section>
  );
}
