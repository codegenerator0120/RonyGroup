import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/forms";
import { Avatar, PageTitle } from "@/components/ui";
import { thisMonday, week } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { firstName } from "@/lib/text";
import { addDays, dayMD, duration, localNow } from "@/lib/time";
import { TEAM_NAME } from "@/lib/team";

export const metadata: Metadata = { title: "Week" };

export default async function WeekPage({ searchParams }: PageProps<"/week">) {
  const { d, v } = await pageContext();
  const now = new Date();
  const current = thisMonday(v, now);
  const ago = Math.min(8, Math.max(0, Math.floor(Number((await searchParams).ago) || 0)));
  const monday = addDays(current, -7 * ago);
  const w = await week(d, v, monday, now);
  const todayLocal = localNow(now, v.tz).day;
  const label = ago === 0 ? "This week" : ago === 1 ? "Last week" : `Week of ${dayMD(monday)}`;

  const text = [
    `${TEAM_NAME}: ${label.toLowerCase()} (${dayMD(w.monday)}–${dayMD(w.friday)})`,
    `${w.checkins} check-ins · ${w.blockersSolved}/${w.blockersOpened} blockers solved${w.medianMs ? ` · median ${duration(w.medianMs)} to unblock` : ""}`,
    "",
    ...w.shipped.flatMap((s) => [`${s.member.name}`, ...s.items.map((i) => `  • ${i}`), ""]),
  ].join("\n");


  return (
    <div className="mx-auto max-w-[920px]">
      <PageTitle title={label} sub={`${dayMD(w.monday)} – ${dayMD(w.friday)}`}>
        <div className="flex items-center gap-2">
          <Link href={`/week?ago=${ago + 1}`} className="btn px-3" aria-label="Previous week">←</Link>
          {ago > 0 ? <Link href={ago === 1 ? "/week" : `/week?ago=${ago - 1}`} className="btn px-3" aria-label="Next week">→</Link> : <span className="btn pointer-events-none px-3 opacity-40" aria-hidden>→</span>}
          <CopyButton text={text} />
        </div>
      </PageTitle>

      <p className="text-[17px] leading-relaxed">
        <strong className="font-semibold tabular-nums">{w.checkins} check-ins</strong>
        <span className="text-muted">{w.possible ? ` of ${w.possible} possible` : ""}</span>
        <span className="mx-2 text-faint">·</span>
        <strong className="font-semibold tabular-nums">
          {w.blockersSolved} of {w.blockersOpened}
        </strong>{" "}
        blockers solved
        {w.medianMs ? (
          <>
            <span className="mx-2 text-faint">·</span>
            <strong className="font-semibold tabular-nums">{duration(w.medianMs)}</strong> to unblock, median
          </>
        ) : null}
      </p>

      <section aria-labelledby="who" className="card mt-4 overflow-x-auto p-4 sm:p-5">
        <h2 id="who" className="mb-3 text-sm font-semibold">Who checked in</h2>
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className="pb-2 text-left font-normal text-muted"><span className="sr-only">Person</span></th>
              {w.days.map((day) => (
                <th key={day} scope="col" className="pb-2 text-center text-xs font-medium text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri"][w.days.indexOf(day)]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {w.grid.map((row) => (
              <tr key={row.member.id}>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <Avatar name={row.member.name} color={row.member.color} size={24} />
                    <span className="truncate">{row.member.id === v.id ? "You" : firstName(row.member.name)}</span>
                  </span>
                </th>
                {row.days.map((on, i) => {
                  const future = w.days[i] > todayLocal;
                  return (
                    <td key={i} className="py-1.5 text-center">
                      {on ? (
                        <span className="inline-grid size-6 place-items-center rounded-full bg-done text-white" aria-label="checked in">
                          <svg aria-hidden viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 10.5l3.5 3.5L15.5 6.5" /></svg>
                        </span>
                      ) : (
                        <span className={`inline-block size-6 rounded-full ${future ? "border border-dashed border-line-strong" : "bg-sunken"}`} aria-label={future ? "not yet" : "no check-in"} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="shipped" className="mt-4">
        <h2 id="shipped" className="mb-3 text-sm font-semibold text-muted">Done this week</h2>
        {w.shipped.length === 0 ? (
          <p className="card px-5 py-8 text-center text-sm text-muted">Nothing yet. Check back after the first round.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {w.shipped.map((s) => (
              <div key={s.member.id} className="card p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Avatar name={s.member.name} color={s.member.color} size={24} /> {s.member.id === v.id ? "You" : s.member.name}
                </p>
                <ul className="mt-2.5 space-y-1.5 text-[14px] leading-snug">
                  {s.items.map((i, k) => (
                    <li key={k} className="flex gap-2"><span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-done" />{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
