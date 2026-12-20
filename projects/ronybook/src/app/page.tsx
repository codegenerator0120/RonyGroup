import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { botConfigured } from "@/bot/agent";
import { getSettings } from "@/bot/store";
import { BookingFlow } from "@/components/booking-flow";
import { ChatWidget } from "@/components/chat-widget";
import { PoweredBy } from "@/components/brand";
import { LightField } from "@/components/light-field";
import { Art, DemoBar, LumenMark, Portrait } from "@/components/look";
import { BUSINESS, WEEKDAYS, money } from "@/lib/business";
import { listServices, listStaff, nextOpening } from "@/lib/data";
import { dayShort, duration } from "@/lib/format";
import { HERO_IMAGE, TEAM_LOOK, serviceLook } from "@/lib/look";
import { addDays, fmtTime12, nowIn } from "@/lib/slots";

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

/** "Tue–Sat" style summary of the weekdays someone works. */
function workDays(days: number[]) {
  const set = ORDER.filter((d) => days.includes(d));
  const short = (d: number) => WEEKDAYS[d].slice(0, 3);
  const runs: string[] = [];
  for (let i = 0; i < set.length; ) {
    let j = i;
    while (j + 1 < set.length && ORDER.indexOf(set[j + 1]) === ORDER.indexOf(set[j]) + 1) j++;
    runs.push(j - i >= 2 ? `${short(set[i])}–${short(set[j])}` : set.slice(i, j + 1).map(short).join(", "));
    i = j + 1;
  }
  return runs.join(", ");
}

export default async function Home({ searchParams }: PageProps<"/">) {
  await connection(); // live data on every request
  const sp = await searchParams;
  const [services, staff, bot] = await Promise.all([listServices({ activeOnly: true }), listStaff({ activeOnly: true }), getSettings()]);
  const now = nowIn(BUSINESS.timeZone);

  // opening hours = the union of everyone's shifts, per weekday
  const open = WEEKDAYS.map((_, wd) => {
    const shifts = staff.flatMap((s) => s.hours.filter((h) => h.weekday === wd));
    return shifts.length ? { from: Math.min(...shifts.map((h) => h.start_min)), to: Math.max(...shifts.map((h) => h.end_min)) } : null;
  });
  const todayWd = new Date(`${now.day}T00:00:00Z`).getUTCDay();
  const today = open[todayWd];
  const openNow = !!today && now.minute >= today.from && now.minute < today.to;
  let nextOpenText = "";
  if (!openNow) {
    for (let i = 0; i < 8; i++) {
      const wd = (todayWd + i) % 7;
      const o = open[wd];
      if (o && (i > 0 || now.minute < o.from)) {
        nextOpenText = `Opens ${i === 0 ? "today" : i === 1 ? "tomorrow" : WEEKDAYS[wd]} at ${fmtTime12(o.from)}`;
        break;
      }
    }
  }

  // live: the earliest open time for each service, straight from the availability engine
  const openings = (await Promise.all(services.slice(0, 4).map(async (s) => ({ s, o: await nextOpening(s.id) })))).filter(
    (x): x is { s: (typeof services)[number]; o: NonNullable<typeof x.o> } => !!x.o,
  );
  const when = (day: string, start: number) =>
    `${day === now.day ? "Today" : day === addDays(now.day, 1) ? "Tomorrow" : dayShort(day)} · ${fmtTime12(start)}`;
  const byId = new Map(staff.map((p) => [p.id, p]));

  const initialService = Number(sp.service) || null;
  const initialStaff = Number(sp.staff) || null;

  return (
    <div className="theme-salon min-h-svh">
      <DemoBar where="site" />

      {/* ---------- hero ---------- */}
      <section className="grain relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10">
          {HERO_IMAGE && <Image src={HERO_IMAGE} alt="" fill priority sizes="100vw" className="object-cover opacity-60" />}
          <LightField className="absolute inset-0" />
          <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,transparent_40%,var(--color-paper)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-paper" />
        </div>

        <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <LumenMark />
            <span className="leading-tight">
              <span className="block font-display text-xl tracking-tight">{BUSINESS.name}</span>
              <span className="hidden text-[11px] uppercase tracking-[0.2em] text-muted sm:block">{BUSINESS.tagline}</span>
            </span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-6">
            <a href="#team" className="hidden text-sm text-muted transition-colors hover:text-ink sm:inline">Team</a>
            <a href="#visit" className="hidden text-sm text-muted transition-colors hover:text-ink sm:inline">Visit</a>
            <Link href="/login" className="hidden text-sm text-muted transition-colors hover:text-ink sm:inline">Staff</Link>
            <a href="#book" className="btn py-2">Book now</a>
          </nav>
        </header>

        <div className="mx-auto grid max-w-7xl items-end gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:pb-28">
          <div>
            <p className="eyebrow animate-rise">
              <span className="mr-2 inline-block size-1.5 -translate-y-px animate-pulse-soft rounded-full bg-ok align-middle" />
              {openNow ? `Open now · until ${fmtTime12(today!.to)}` : nextOpenText}
            </p>
            <h1 className="mt-6 animate-rise font-display text-[clamp(3rem,8vw,6.75rem)] font-light leading-[0.95] tracking-[-0.03em] [animation-delay:80ms]">
              Your chair
              <br />
              is ready <em className="font-normal text-brand">when</em>
              <br />
              <em className="font-normal text-brand">you are.</em>
            </h1>
            <p className="mt-8 max-w-md animate-rise text-lg leading-relaxed text-muted [animation-delay:160ms]">
              Cuts, color, beard and skin by a small team that takes its time. Book in under a minute. Real times, confirmed instantly.
            </p>
            <div className="mt-10 flex animate-rise flex-wrap items-center gap-6 [animation-delay:240ms]">
              <a href="#book" className="btn-brand">
                Book an appointment <span aria-hidden>→</span>
              </a>
              <a href="#team" className="text-sm font-medium text-ink underline decoration-line underline-offset-8 transition-colors hover:decoration-brand">
                Meet the team
              </a>
            </div>
          </div>

          {openings.length > 0 && (
            <aside aria-label="Next open times" className="glass animate-rise p-2 [animation-delay:320ms]">
              <div className="flex items-center justify-between px-4 pb-2 pt-3">
                <p className="text-sm font-medium">Next openings</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ok">
                  <span className="size-1.5 animate-pulse-soft rounded-full bg-ok" /> Live
                </span>
              </div>
              <ul>
                {openings.map(({ s, o }) => {
                  const p = byId.get(o.staffId);
                  const look = serviceLook(s.name, s.id);
                  return (
                    <li key={s.id}>
                      <Link href={`/?service=${s.id}#book`} className="group flex items-center gap-4 rounded-2xl p-3 transition-colors hover:bg-white/[0.05]">
                        <Art seed={s.name} palette={look.palette} image={look.image} className="size-12 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{s.name}</span>
                          <span className="block truncate text-sm text-muted">
                            {when(o.day, o.start)}
                            {p ? ` · ${p.name.split(" ")[0]}` : ""}
                          </span>
                        </span>
                        <span className="text-sm tabular-nums text-muted transition-colors group-hover:text-brand">
                          {money(s.price_cents)} <span aria-hidden className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="px-4 pb-3 pt-1 text-xs text-faint">Updated the moment anyone books.</p>
            </aside>
          )}
        </div>
      </section>

      {/* ---------- booking ---------- */}
      <section id="book" className="mx-auto max-w-7xl scroll-mt-4 px-5 pb-24 sm:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-14">
          <div>
            <p className="eyebrow">Reserve</p>
            <h2 className="mt-3 font-display text-4xl font-light tracking-tight sm:text-5xl">
              Book your <em className="text-brand">visit</em>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Four quick steps. Only real open times are shown, and your spot is confirmed the moment you finish.
          </p>
        </div>
        {sp.released === "1" && (
          <p role="status" className="mb-6 rounded-2xl border border-brand/20 bg-brand/[0.06] px-5 py-4 text-sm text-brand-ink">
            No problem. That time has been released. Pick another one whenever you&apos;re ready.
          </p>
        )}
        <BookingFlow
          key={`${initialService}-${initialStaff}`}
          services={services}
          staff={staff}
          initialService={services.some((s) => s.id === initialService) ? initialService : null}
          initialStaff={staff.some((p) => p.id === initialStaff) ? initialStaff : null}
        />
      </section>

      {/* ---------- team ---------- */}
      <section id="team" className="scroll-mt-4 border-t border-line bg-surface/40">
        <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <p className="eyebrow">The team</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-light tracking-tight sm:text-5xl">
            Three people. <em className="text-brand">All</em> of their attention.
          </h2>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {staff.map((p) => {
              const look = TEAM_LOOK[p.name];
              const offers = services.filter((s) => p.service_ids.includes(s.id) && s.price_cents > 0);
              return (
                <article key={p.id} className="group panel relative overflow-hidden p-7 transition-colors hover:border-brand/30">
                  <div aria-hidden className="absolute -right-16 -top-16 size-48 rounded-full opacity-25 blur-3xl transition-opacity group-hover:opacity-45" style={{ background: p.color }} />
                  <Portrait name={p.name} color={p.color} image={look?.image} size={88} />
                  <h3 className="mt-6 font-display text-2xl">{p.name}</h3>
                  <p className="text-sm text-brand">{p.role}</p>
                  {look?.bio && <p className="mt-4 text-sm leading-relaxed text-muted">{look.bio}</p>}
                  <ul className="mt-5 flex flex-wrap gap-1.5">
                    {offers.map((s) => (
                      <li key={s.id} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">{s.name}</li>
                    ))}
                  </ul>
                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5 text-sm">
                    <span className="text-muted">{workDays(p.hours.map((h) => h.weekday))}</span>
                    <Link href={`/?staff=${p.id}#book`} className="font-medium text-ink transition-colors hover:text-brand">
                      Book with {p.name.split(" ")[0]} →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- visit ---------- */}
      <section id="visit" className="mx-auto grid max-w-7xl scroll-mt-4 gap-10 px-5 py-24 sm:px-8 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Visit</p>
          <h2 className="mt-3 font-display text-4xl font-light tracking-tight sm:text-5xl">
            Find us on <em className="text-brand">Market Street</em>
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-muted">
            {BUSINESS.address}. Two minutes from the station, with street parking after 6 PM. Call us on{" "}
            <a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, "")}`} className="text-ink underline-offset-4 hover:underline">
              {BUSINESS.phone}
            </a>
            .
          </p>
          <dl className="mt-10 max-w-md divide-y divide-line border-y border-line">
            {ORDER.map((wd) => {
              const o = open[wd];
              const isToday = wd === todayWd;
              return (
                <div key={wd} className={`flex justify-between py-3 text-sm ${isToday ? "text-ink" : "text-muted"}`}>
                  <dt className="flex items-center gap-2">
                    {WEEKDAYS[wd]}
                    {isToday && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand">Today</span>}
                  </dt>
                  <dd className="tabular-nums">{o ? `${fmtTime12(o.from)} – ${fmtTime12(o.to)}` : "Closed"}</dd>
                </div>
              );
            })}
          </dl>
        </div>
        <div className="panel relative min-h-96 overflow-hidden">
          <Art seed="market street map" palette={["#e8c48c", "#3b2c20", "#120e0b"]} className="absolute inset-0" />
          {/* a stylised street map: just enough to feel like a place */}
          <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full opacity-60">
            <g stroke="#f4ede4" strokeOpacity="0.18" fill="none">
              <path d="M-20 210 L420 150" strokeWidth="14" />
              <path d="M120 -20 L180 320" strokeWidth="8" />
              <path d="M300 -20 L260 320" strokeWidth="6" />
              <path d="M-20 80 L420 60" strokeWidth="5" />
            </g>
          </svg>
          <div className="absolute left-[46%] top-[46%] -translate-x-1/2 -translate-y-1/2">
            <span aria-hidden className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 animate-pulse-soft rounded-full bg-brand/25 blur-xl" />
            <span className="relative flex items-center gap-2 rounded-full bg-ink py-1.5 pl-1.5 pr-4 text-sm font-medium text-on-ink shadow-2xl">
              <LumenMark size={26} /> {BUSINESS.name}
            </span>
          </div>
          <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper/80 px-5 py-4 text-sm backdrop-blur">
            <span>
              <span className="block font-medium">{BUSINESS.address}</span>
              <span className="text-muted">{duration(BUSINESS.noticeMin)} notice · free cancellation up to 2 h before</span>
            </span>
            <a href="#book" className="btn py-2">Book</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-muted sm:flex-row sm:px-8">
          <span className="flex items-center gap-2">
            <LumenMark size={22} /> © {BUSINESS.name}. A sample business for RonyBook.
          </span>
          <PoweredBy />
        </div>
      </footer>
      <ChatWidget available={bot.enabled && botConfigured()} greeting={bot.greeting} />
    </div>
  );
}
