import Image from "next/image";
import { ContactForm } from "@/components/contact-form";
import { divisionById, divisions, memberById, nav, projects, site, team, type Project } from "@/data/site";
import { blurProps } from "@/lib/images";

const wrap = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";

function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <rect width="48" height="48" rx="6" fill="#141414" />
      <path fill="#fbfbf9" d="M14 11h13.5a7.75 7.75 0 0 1 2.6 15.05L35.5 37h-6.4l-4.9-10.4H20V37h-6zm6 5.2v5.4h7.2a2.7 2.7 0 0 0 0-5.4z" />
    </svg>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper">
      <div className={`${wrap} flex h-14 items-center justify-between`}>
        <a href="#top" className="flex items-center gap-2.5 font-semibold">
          <Mark />
          {site.name}
        </a>
        <nav aria-label="Sections">
          <ul className="flex gap-5 text-[15px] sm:gap-7">
            {nav.map((n) => (
              <li key={n.href}>
                <a href={n.href} className="text-muted hover:text-ink">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Intro() {
  return (
    <section id="top" className={`${wrap} pb-16 pt-16 sm:pb-24 sm:pt-24`}>
      <h1 className="max-w-[26ch] text-[clamp(2rem,4.4vw,3.5rem)] font-medium leading-[1.1] tracking-[-0.02em]">
        We&apos;re six developers who build web apps, AI tools and a few products of our own.
      </h1>
      <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-muted">
        Every project below had three of us on it, and each one says who did what. The code for all of them is on{" "}
        <a href={site.github} className="link">
          GitHub
        </a>
        .
      </p>
      <dl className="mt-14 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3">
        {divisions.map((d) => (
          <div key={d.id} className="bg-paper p-5">
            <dt className="font-medium">{d.name}</dt>
            <dd className="mt-1 text-muted">{d.oneLiner}</dd>
            <dd className="mt-3 font-mono text-[13px] text-faint">Led by {memberById[d.lead].name}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProjectEntry({ p, index, priority }: { p: Project; index: number; priority: boolean }) {
  const titleId = `${p.id}-title`;
  return (
    <article aria-labelledby={titleId} className="border-t border-line pb-20 pt-8 sm:pb-28">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <div className="flex items-baseline gap-4">
          <span className="font-mono text-sm text-faint">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3 id={titleId} className="text-[1.75rem] font-medium leading-tight tracking-[-0.01em]">
              {p.name}
            </h3>
            <p className="mt-1 text-muted">{p.tagline}</p>
          </div>
        </div>
        <p className="font-mono text-[13px] text-faint">
          {divisionById[p.division].name} · {p.year} · {p.status}
        </p>
      </div>

      <div className="mt-6 overflow-hidden rounded-md border border-line bg-white">
        <Image
          src={p.image}
          alt={p.imageAlt}
          width={2560}
          height={1600}
          sizes="(min-width: 1200px) 1136px, 100vw"
          priority={priority}
          className="h-auto w-full"
          {...blurProps(p.image)}
        />
      </div>

      <div className="mt-8 grid gap-8 text-[15px] leading-relaxed md:grid-cols-3 md:gap-10">
        <section>
          <h4 className="font-medium">What it does</h4>
          <p className="mt-2 text-muted">{p.description}</p>
        </section>
        <section>
          <h4 className="font-medium">The hard part</h4>
          <p className="mt-2 text-muted">{p.hardPart}</p>
        </section>
        <section>
          <h4 className="font-medium">Who did what</h4>
          <ul className="mt-2 space-y-1.5">
            {p.credits.map((c) => (
              <li key={c.member}>
                <span>{memberById[c.member].name}</span>
                <span className="text-muted">: {c.did}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 font-mono text-[13px] text-faint">{p.tech.join(" · ")}</p>
          {p.github && (
            <p className="mt-2">
              <a href={p.github} className="link">
                Source code<span className="sr-only"> for {p.name}</span>
              </a>
            </p>
          )}
        </section>
      </div>
    </article>
  );
}

function Work() {
  return (
    <section id="work" aria-labelledby="work-title" className={wrap}>
      <div className="flex items-baseline justify-between pb-6">
        <h2 id="work-title" className="text-2xl font-medium tracking-[-0.01em]">
          Work
        </h2>
        <p className="font-mono text-[13px] text-faint">
          {projects.length} projects, {site.year}
        </p>
      </div>
      {projects.map((p, i) => (
        <ProjectEntry key={p.id} p={p} index={i} priority={i === 0} />
      ))}
    </section>
  );
}

function Team() {
  return (
    <section id="team" aria-labelledby="team-title" className={wrap}>
      <div className="border-t border-line pb-20 pt-8 sm:pb-28">
      <h2 id="team-title" className="text-2xl font-medium tracking-[-0.01em]">
        Team
      </h2>
      <ul className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((m) => {
          const worked = projects.filter((p) => p.credits.some((c) => c.member === m.id)).map((p) => p.name);
          return (
            <li key={m.id} className="flex gap-4">
              {m.image && (
                <Image src={m.image} alt="" width={64} height={64} className="size-16 shrink-0 rounded-md bg-line object-cover" {...blurProps(m.image)} />
              )}
              <div className="text-[15px] leading-relaxed">
                <p className="font-medium">{m.name}</p>
                <p className="text-muted">{m.role}</p>
                <p className="mt-2">{m.bio}</p>
                <p className="mt-2 font-mono text-[13px] text-faint">Worked on {worked.join(", ")}</p>
              </div>
            </li>
          );
        })}
      </ul>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className={wrap}>
      <div className="grid border-t border-line pb-24 pt-8 sm:pb-32 gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <h2 id="contact-title" className="text-2xl font-medium tracking-[-0.01em]">
            Contact
          </h2>
          <p className="mt-4 max-w-[40ch] text-[15px] leading-relaxed text-muted">
            Have a project in mind, or a question about one of ours? Write to us, and one of the people above will
            answer.
          </p>
          <p className="mt-6">
            <a href={`mailto:${site.email}`} className="link text-[clamp(1.4rem,2.6vw,2rem)] font-medium">
              {site.email}
            </a>
          </p>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className={`${wrap} flex flex-wrap justify-between gap-3 py-8 text-sm text-muted`}>
        <p>
          © {site.year} {site.name}
        </p>
        <p>
          This site and every project on it are open source,{" "}
          <a href={site.github} className="link">
            on GitHub
          </a>
          .
        </p>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-30 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Intro />
        <Work />
        <Team />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
