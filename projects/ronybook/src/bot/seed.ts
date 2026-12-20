/** Demo conversations and one inbox message, so a fresh install's RonyBot pages look like a real week. */
import type { Db } from "../lib/db";

type Block = Record<string, unknown>;
type Msg = ["user" | "assistant", Block[]];

const t = (text: string): Block => ({ type: "text", text });
const use = (id: string, name: string, input: object): Block => ({ type: "tool_use", id, name, input });
const result = (id: string, content: string): Block => ({ type: "tool_result", tool_use_id: id, content });

export async function seedBot(db: Db) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from settings where key = 'bot.seeded'");
  if (n > 0) return;
  const [ref] = await db.query<{ code: string; name: string }>(
    "select code, customer_name as name from bookings where status = 'confirmed' and day > current_date order by day, start_min limit 1",
  );

  const chats: { hoursAgo: number; outcome: string; code?: string; cost: number; messages: Msg[]; inbox?: [string, string, string] }[] = [
    {
      hoursAgo: 3,
      outcome: "question",
      cost: 6100,
      messages: [
        ["user", [t("Hi! Is there parking near you?")]],
        ["assistant", [use("toolu_s1", "get_studio_info", {})]],
        ["user", [result("toolu_s1", '{"faq_notes":"Parking: free street parking on Market Street after 6 pm, and a paid garage on 3rd Avenue."}')]],
        ["assistant", [t("Yes! Street parking on Market Street is free after 6 pm, and there's a paid garage on 3rd Avenue, about two minutes' walk away. Anything else I can help with?")]],
      ],
    },
    {
      hoursAgo: 26,
      outcome: "booked",
      code: ref?.code,
      cost: 19800,
      messages: [
        ["user", [t("Can I get a haircut with Ava this Saturday morning?")]],
        ["assistant", [use("toolu_s2", "find_open_times", { service_id: 1, staff_id: "1", from_day: "saturday", to_day: "saturday", part_of_day: "morning" })]],
        ["user", [result("toolu_s2", '{"slots":["9:45 AM","10:30 AM","11:15 AM"]}')]],
        ["assistant", [t("Ava has three openings on Saturday morning: 9:45, 10:30 and 11:15. Tap the one you'd like.")]],
        ["user", [t("I'd like Sat at 10:30 AM with Ava Chen, please.")]],
        ["assistant", [t("Lovely. What name and email should I put the booking under?")]],
        ["user", [t(`${ref?.name ?? "Grace Kim"}, ${(ref?.name ?? "grace").split(" ")[0].toLowerCase()}@example.com`)]],
        ["assistant", [use("toolu_s3", "propose_booking", { service_id: 1, staff_id: "1", day: "saturday", start: "10:30" })]],
        ["user", [result("toolu_s3", '{"shown_to_customer":"a booking card with a Confirm button","booked":false}')]],
        ["assistant", [t("Here's your booking: Haircut & style with Ava, Saturday at 10:30 AM, $55 paid at the studio. Tap Confirm to lock it in.")]],
        ["user", [t("Done, thanks!")]],
        ["assistant", [t("You're all set! The confirmation email has your booking code if you ever need to change it. See you Saturday.")]],
      ],
    },
    {
      hoursAgo: 51,
      outcome: "question",
      cost: 7400,
      messages: [
        ["user", [t("Hola, ¿hacen color para cabello rizado? ¿Cuánto cuesta?")]],
        ["assistant", [use("toolu_s4", "list_services", {})]],
        ["user", [result("toolu_s4", '[{"name":"Color & gloss","duration":"1 h 30 min","price":"$120","deposit_online":"$30"}]')]],
        ["assistant", [t("¡Hola! Sí, nuestro servicio Color & gloss funciona muy bien con cabello rizado. Dura 1 h 30 min y cuesta $120, con un depósito de $30 al reservar en línea. Si quieres, te busco un horario.")]],
      ],
    },
    {
      hoursAgo: 75,
      outcome: "handoff",
      cost: 11200,
      messages: [
        ["user", [t("I'm getting married in May and need hair for 6 bridesmaids on the morning. Can you do that?")]],
        ["assistant", [t("Congratulations! A group of six on one morning needs the team to plan it together, so I'll pass this to them. What's your name and the best email or phone to reach you?")]],
        ["user", [t("Priya Desai, priya.desai@example.com")]],
        ["assistant", [use("toolu_s5", "handoff_to_staff", { name: "Priya Desai", contact: "priya.desai@example.com", message: "Wedding in May: hair for 6 bridesmaids on the morning." })]],
        ["user", [result("toolu_s5", '{"passed_to_team":true,"reply_expected":"within one business day"}')]],
        ["assistant", [t("Done! I've passed your request to the team and they'll email you within one business day to plan the morning.")]],
      ],
      inbox: ["Priya Desai", "priya.desai@example.com", "Wedding in May: hair for 6 bridesmaids on the morning. Wants to plan timing and a trial."],
    },
  ];

  await db.tx(async (q) => {
    for (const [i, c] of chats.entries()) {
      const id = `${"d3m0".repeat(7)}${String(i).padStart(4, "0")}`; // 32 hex-ish chars, never collides with random ids
      const turns = c.messages.filter(([role, blocks]) => role === "user" && blocks[0].type === "text").length;
      await q(
        `insert into bot_chats (id, started_at, last_at, outcome, booking_code, cost_micros, user_turns)
         values ($1, now() - make_interval(hours => $2), now() - make_interval(hours => $2) + interval '3 minutes', $3, $4, $5, $6)`,
        [id, c.hoursAgo, c.outcome, c.code ?? null, c.cost, turns],
      );
      for (const [j, [role, content]] of c.messages.entries())
        await q(
          "insert into bot_messages (chat_id, role, content, created_at) values ($1, $2, $3::jsonb, now() - make_interval(hours => $4) + make_interval(secs => $5))",
          [id, role, JSON.stringify(content), c.hoursAgo, j * 15],
        );
      if (c.inbox)
        await q("insert into inbox (chat_id, name, contact, message, created_at) values ($1, $2, $3, $4, now() - make_interval(hours => $5))", [id, ...c.inbox, c.hoursAgo]);
    }
    await q("insert into settings (key, value) values ('bot.seeded', '1') on conflict do nothing");
  });
}
