import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { botConfigured } from "@/bot/agent";
import { getSettings } from "@/bot/store";
import { BookingFlow } from "@/components/booking-flow";
import { ChatWidget } from "@/components/chat-widget";
import { PoweredBy } from "@/components/brand";
import { DemoBar, LumenMark, Portrait } from "@/components/look";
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

  const status = openNow ? `Open now · until ${fmtTime12(today!.to)}` : nextOpenText;
  const soonest = openings.slice().sort((a, b) => (a.o.day + String(a.o.start).padStart(4, "0")).localeCompare(b.o.day + String(b.o.start).padStart(4, "0")))[0];

  return (
    <div className="theme-salon min-h-svh">
      <DemoBar where="site" />

      {/* ---------- masthead ---------- */}
      <section className="relative isolate overflow-hidden bg-brand text-on-brand">
        {HERO_IMAGE && <Image src={HERO_IMAGE} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-30 mix-blend-luminosity" />}
        <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <LumenMark inverse />
            <span className="text-sm font-semibold">{BUSINESS.name}</span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-7">
            <a href="#book" className="hidden text-sm opacity-75 transition-opacity hover:opacity-100 sm:inline">Menu</a>
            <a href="#team" className="hidden text-sm opacity-75 transition-opacity hover:opacity-100 sm:inline">Team</a>
            <a href="#visit" className="hidden text-sm opacity-75 transition-opacity hover:opacity-100 sm:inline">Visit</a>
            <Link href="/login" className="hidden text-sm opacity-75 transition-opacity hover:opacity-100 sm:inline">Staff</Link>
            <a href="#book" className="rounded-md bg-on-brand px-4 py-2 text-sm font-semibold text-brand transition-transform active:scale-95">Book now</a>
          </nav>
        </header>

        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h1 className="sign animate-rise whitespace-nowrap pt-6 text-[calc((min(100vw,1280px)-2.5rem)/5.8)] sm:pt-10 sm:text-[calc((min(100vw,1280px)-4rem)/5.8)]">
            <span className="sr-only">{BUSINESS.name}: </span>
            <span aria-hidden>Lumen Studio</span>
            <span className="sr-only">{BUSINESS.tagline}</span>
          </h1>
          <div className="mt-6 grid animate-rise gap-6 border-t border-on-brand/25 py-7 [animation-delay:120ms] sm:mt-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-on-brand/25">
            <p className="text-lg leading-snug md:pr-8">
              Hair, beard and skin, by a small team that takes its time. Book in under a minute.
            </p>
            <div className="md:px-8">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden className={`size-2 rounded-full ${openNow ? "animate-pulse-soft bg-[#7fd1a1]" : "bg-on-brand/50"}`} />
                {status}
              </p>
              <p className="mt-1 text-sm opacity-75">{BUSINESS.address} · {BUSINESS.phone}</p>
            </div>
            {soonest && (
              <a href={`/?service=${soonest.s.id}#book`} className="group md:pl-8">
                <span className="block text-sm font-semibold">Next free chair</span>
                <span className="mt-1 block text-sm opacity-75 transition-opacity group-hover:opacity-100">
                  {when(soonest.o.day, soonest.o.start)} with {byId.get(soonest.o.staffId)?.name.split(" ")[0]} <span aria-hidden>→</span>
                </span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ---------- the board: live next openings ---------- */}
      {openings.length > 0 && (
        <section aria-label="Next open times" className="border-b border-line bg-surface">
          <div className="mx-auto grid max-w-7xl sm:grid-cols-2 lg:grid-cols-4">
            {openings.map(({ s, o }, i) => {
              const p = byId.get(o.staffId);
              return (
                <Link
                  key={s.id}
                  href={`/?service=${s.id}#book`}
                  className={`group flex animate-rise items-start gap-3 border-line px-5 py-5 transition-colors hover:bg-mint sm:px-8 ${i > 0 ? "border-t sm:border-t-0" : ""} ${i % 2 ? "sm:border-l" : ""} ${i > 1 ? "sm:border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
                  style={{ animationDelay: `${200 + i * 70}ms` }}
                >
                  <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: serviceLook(s.name, s.id).swatch }} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{s.name}</span>
                      <span className="text-sm tabular-nums text-muted">{money(s.price_cents)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted">
                      {when(o.day, o.start)}
                      {p ? ` · ${p.name.split(" ")[0]}` : ""}
                      <span aria-hidden className="ml-1 inline-block text-brand opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100">→</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------- booking ---------- */}
      <section id="book" className="mx-auto max-w-7xl scroll-mt-4 px-5 pb-24 pt-20 sm:px-8">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <h2 className="sign text-[clamp(3.5rem,9vw,7.5rem)]">Book a chair</h2>
          <p className="max-w-xs text-sm leading-relaxed text-muted">
            Three steps. Only real open times are shown, and your time is held the moment you finish.
          </p>
        </div>
        {sp.released === "1" && (
          <p role="status" className="mb-8 rounded-md border border-brand/25 bg-mint px-5 py-4 text-sm text-brand">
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
      <section id="team" className="scroll-mt-4 border-t-2 border-ink bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="sign text-[clamp(3.5rem,9vw,7.5rem)]">The team</h2>
            <p className="max-w-xs text-sm leading-relaxed text-muted">Three people, all of their attention. Pick a favourite, or take the first free chair.</p>
          </div>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {staff.map((p) => {
              const look = TEAM_LOOK[p.name];
              const offers = services.filter((s) => p.service_ids.includes(s.id) && s.price_cents > 0);
              return (
                <article key={p.id} className="group">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-lg" style={{ background: p.color }}>
                    {look?.image ? (
                      <Image src={look.image} alt={p.name} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                    ) : (
                      <span aria-hidden className="sign absolute -bottom-[0.12em] left-4 text-[9rem] text-white/90 transition-transform duration-700 group-hover:-translate-y-1">
                        {p.name.split(" ")[0]}
                      </span>
                    )}
                  </div>
                  <div className="mt-5 flex items-baseline justify-between gap-3">
                    <h3 className="text-2xl font-semibold tracking-tight">{p.name}</h3>
                    <span className="text-sm text-muted">{workDays(p.hours.map((h) => h.weekday))}</span>
                  </div>
                  <p className="text-sm font-medium text-brand">{p.role}</p>
                  {look?.bio && <p className="mt-3 text-sm leading-relaxed text-muted">{look.bio}</p>}
                  <p className="mt-4 text-sm">
                    {offers.map((s) => s.name).join(" · ")}
                  </p>
                  <Link href={`/?staff=${p.id}#book`} className="btn-ghost mt-5">
                    Book with {p.name.split(" ")[0]} →
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- visit ---------- */}
      <section id="visit" className="scroll-mt-4 border-t-2 border-ink">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2">
          <div>
            <h2 className="sign text-[clamp(3.5rem,9vw,7.5rem)]">Visit</h2>
            <p className="mt-8 text-2xl font-semibold tracking-tight">{BUSINESS.address}</p>
            <p className="mt-2 max-w-md leading-relaxed text-muted">
              Two minutes from the station, with street parking after 6 PM. Call us on{" "}
              <a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-ink underline-offset-4 hover:underline">
                {BUSINESS.phone}
              </a>
              .
            </p>
            <dl className="mt-10 max-w-md divide-y divide-line border-y border-line">
              {ORDER.map((wd) => {
                const o = open[wd];
                const isToday = wd === todayWd;
                return (
                  <div key={wd} className={`flex justify-between py-3 text-sm ${isToday ? "font-semibold text-ink" : "text-muted"}`}>
                    <dt className="flex items-center gap-2">
                      {WEEKDAYS[wd]}
                      {isToday && <span className="rounded-sm bg-brand px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-on-brand">Today</span>}
                    </dt>
                    <dd className="tabular-nums">{o ? `${fmtTime12(o.from)} – ${fmtTime12(o.to)}` : "Closed"}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
          {/* a schematic street map: just enough to feel like a place */}
          <div className="relative min-h-96 overflow-hidden rounded-lg bg-brand text-on-brand">
            <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
              <g stroke="currentColor" fill="none" strokeOpacity="0.22">
                <path d="M-20 205 L420 160" strokeWidth="16" />
                <path d="M125 -20 L175 320" strokeWidth="9" />
                <path d="M305 -20 L268 320" strokeWidth="7" />
                <path d="M-20 70 L420 52" strokeWidth="5" />
              </g>
              <text x="78" y="190" fill="currentColor" fillOpacity="0.55" fontSize="9" fontWeight="600" letterSpacing="2" transform="rotate(-5.8 78 190)">MARKET STREET</text>
              <circle cx="211" cy="183" r="26" fill="currentColor" fillOpacity="0.12" />
              <circle cx="211" cy="183" r="7" fill="currentColor" />
            </svg>
            <span className="absolute left-[52.75%] top-[61%] -translate-x-1/2 -translate-y-[170%] rounded-md bg-on-brand px-3 py-1.5 text-sm font-semibold text-brand shadow-lg">
              {BUSINESS.name}
            </span>
            <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-center justify-between gap-3 rounded-md bg-on-brand px-5 py-4 text-sm text-ink">
              <span>
                <span className="block font-semibold">{BUSINESS.address}</span>
                <span className="text-muted">{duration(BUSINESS.noticeMin)} notice · free cancellation up to 2 h before</span>
              </span>
              <a href="#book" className="btn-brand py-2">Book</a>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-ink text-on-ink">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs sm:flex-row sm:px-8">
          <span className="flex items-center gap-2 opacity-75">
            <LumenMark size={22} inverse /> © {BUSINESS.name}. A sample business for RonyBook.
          </span>
          <span className="[&_a]:text-on-ink/75 [&_span]:text-on-ink">
            <PoweredBy />
          </span>
        </div>
      </footer>
      {/* RonyBot is shelved for now: it only appears once a Claude API key is set and the bot is on */}
      {bot.enabled && botConfigured() && <ChatWidget available greeting={bot.greeting} />}
    </div>
  );
}
