"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { divisions, nav, site, techStack } from "@/data/site";
import { DIVISION_COLOR, DUR, EASE } from "@/lib/motion";
import { ArrowIcon, Logo, LogoMark, Reveal, SectionHeading } from "@/components/ui";

const DOT = ["var(--color-studio)", "var(--color-ai)", "var(--color-originals)"];

function MarqueeRow({ items, reverse }: { items: string[]; reverse?: boolean }) {
  // The track scrolls by -50%, so each half must be wider than the screen.
  // Two copies per half covers even very wide displays; the second half repeats the first.
  const half = [...items, ...items];
  const doubled = [...half, ...half];
  return (
    <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <ul className={`flex shrink-0 gap-3 pr-3 ${reverse ? "animate-marquee-reverse" : "animate-marquee"}`}>
        {doubled.map((t, i) => (
          <li key={i} aria-hidden={i >= items.length || undefined} className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-line bg-surface px-5 py-2.5 text-sm">
            <span className="size-1.5 rounded-full" style={{ background: DOT[i % 3] }} />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TechStack() {
  const half = Math.ceil(techStack.length / 2);
  return (
    <section className="relative py-24">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading align="center" chapter="06" eyebrow="Our shared toolbox" title="One toolbox. Shared by everyone." />
      </div>
      <Reveal className="marquee-pause mt-14 flex flex-col gap-3">
        <MarqueeRow items={techStack.slice(0, half)} />
        <MarqueeRow items={techStack.slice(half)} reverse />
      </Reveal>
    </section>
  );
}

export function Contact() {
  const [need, setNeed] = useState<string>("Not sure yet");
  const [sent, setSent] = useState(false);
  const options = [...divisions.map((d) => d.name), "Not sure yet"];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = `[${need}] Project inquiry from ${f.get("name")}`;
    const body = `${f.get("message")}\n\n— ${f.get("name")} (${f.get("email")})`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  const input = "w-full rounded-xl border border-line bg-bg/60 px-4 py-3 text-ink placeholder:text-muted/60 transition-colors duration-200 focus:border-white/30 focus:outline-none";

  return (
    <section id="contact" className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
      <div className="card noise relative overflow-hidden p-8 sm:p-14">
        <div aria-hidden className="absolute -right-40 -top-40 size-[30rem] rounded-full bg-converge opacity-20 blur-[100px]" />
        <div className="relative grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading
              chapter="07"
              eyebrow="Join forces with us"
              title={<>Let&apos;s build something <span className="text-converge">together.</span></>}
              sub="Have an idea, a project, or a problem? Tell us, and the whole team will be on it."
            />
            <Reveal delay={0.2} className="mt-10 flex flex-col gap-3 text-sm">
              <a href={`mailto:${site.email}`} className="flex w-fit items-center gap-2 text-ink hover:underline">{site.email}</a>
              <a href={`tel:${site.phone.replace(/\s/g, "")}`} className="flex w-fit items-center gap-2 text-ink hover:underline">{site.phone}</a>
              <div className="flex gap-4 text-muted">
                <a href={site.github} className="hover:text-ink">GitHub</a>
                <a href={site.linkedin} className="hover:text-ink">LinkedIn</a>
                <a href={site.x} className="hover:text-ink">X</a>
              </div>
            </Reveal>
          </div>

          <motion.form
            onSubmit={onSubmit}
            className="flex flex-col gap-4"
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: DUR.base, ease: EASE, delay: 0.15 }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm text-muted">
                Name
                <input name="name" required autoComplete="name" className={input} placeholder="Your name" />
              </label>
              <label className="flex flex-col gap-2 text-sm text-muted">
                Email
                <input name="email" type="email" required autoComplete="email" className={input} placeholder="you@company.com" />
              </label>
            </div>
            <fieldset className="flex flex-col gap-2 text-sm text-muted">
              <legend className="mb-2">What do you need?</legend>
              <div className="flex flex-wrap gap-2">
                {options.map((o, i) => {
                  const on = need === o;
                  const c = i < 3 ? DIVISION_COLOR[divisions[i].id] : "var(--color-ink)";
                  return (
                    <button
                      type="button"
                      key={o}
                      onClick={() => setNeed(o)}
                      aria-pressed={on}
                      className="rounded-full border px-3.5 py-1.5 text-sm transition-all duration-200"
                      style={{
                        borderColor: on ? c : "var(--color-line)",
                        background: on ? `color-mix(in oklab, ${c} 16%, transparent)` : "transparent",
                        color: on ? "var(--color-ink)" : undefined,
                      }}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex flex-col gap-2 text-sm text-muted">
              Message
              <textarea name="message" required rows={5} className={`${input} resize-none`} placeholder="Tell us about your idea…" />
            </label>
            <button
              type="submit"
              className="group mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 font-medium text-bg transition-transform duration-200 hover:-translate-y-0.5"
            >
              Send to the team
              <ArrowIcon className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <p className="text-xs text-muted" aria-live="polite">
              {sent ? (
                <>
                  Your email app should now be open with the message ready. Nothing happened? Write to us at{" "}
                  <a href={`mailto:${site.email}`} className="text-ink underline">{site.email}</a>.
                </>
              ) : (
                "Opens your email app with the message ready to send."
              )}
            </p>
          </motion.form>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-line bg-bg/60 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-10 md:flex-row">
        <Logo />
        <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted" aria-label="Footer">
          {nav.map((n) => (
            <a key={n.href} href={n.href} className="hover:text-ink">{n.label}</a>
          ))}
        </nav>
        <p className="flex items-center gap-2 text-sm text-muted">
          <LogoMark size={16} /> Built together by {site.name} © {site.year}
        </p>
      </div>
    </footer>
  );
}
