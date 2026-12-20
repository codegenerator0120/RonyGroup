#!/usr/bin/env node
/**
 * A scripted stand-in for the Claude Messages API, for testing RonyBot end to end at no cost.
 * It is NOT an AI: it follows a fixed script (parking question, haircut booking, cancel) and
 * speaks the real streaming protocol, so the SDK, our agent loop, tools, cards and widget all run for real.
 *
 *   node scripts/fake-claude.mjs            # listens on 127.0.0.1:4010
 *   ANTHROPIC_BASE_URL=http://127.0.0.1:4010 ANTHROPIC_API_KEY=test npm start
 *
 * Every request is appended to FAKE_LOG (if set) as one JSON line, so tests can check what was sent:
 * model, beta header, caching, strict tools, and that earlier thinking blocks were replayed unchanged.
 */
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";

const PORT = Number(process.env.FAKE_PORT || 4010);
const LOG = process.env.FAKE_LOG;
let counter = 0;

const textOf = (m) =>
  typeof m.content === "string" ? m.content : m.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");

function plan(body) {
  const msgs = body.messages;
  const convo = msgs.filter((m) => m.role !== "system");
  const last = convo[convo.length - 1];
  const notes = msgs.filter((m) => m.role === "system").map(textOf).join("\n");
  const today = (notes.match(/Today's date is (\d{4}-\d{2}-\d{2})/g) ?? []).pop()?.slice(-10);
  const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

  // answering a tool result
  const results = Array.isArray(last.content) ? last.content.filter((b) => b.type === "tool_result") : [];
  if (results.length) {
    const prev = convo[convo.length - 2];
    const call = prev.content.find((b) => b.type === "tool_use" && b.id === results[0].tool_use_id);
    const r = results[0];
    const data = (() => { try { return JSON.parse(r.content); } catch { return null; } })();
    if (r.is_error) return { text: `Hmm: ${r.content}` };
    switch (call?.name) {
      case "get_studio_info": {
        const parking = (data.faq_notes.split("\n").find((l) => /^Parking/i.test(l)) ?? "").replace(/^Parking:\s*/i, "");
        return { text: `Yes! ${parking.charAt(0).toUpperCase()}${parking.slice(1)}` };
      }
      case "find_open_times":
        if (!data.slots.length) return { text: "I couldn't find anything open then. Want me to look at other days?" };
        return { text: `Good news: ${data.slots[0].label} at ${data.slots[0].time} is open, and so is ${data.slots[1]?.label ?? data.slots[0].label} at ${data.slots[1]?.time ?? data.slots[0].time}. Tap the one you'd like.` };
      case "propose_booking":
        return { text: "Here's your booking. Check the details and tap Confirm to lock it in." };
      case "propose_cancel":
        return { text: "Here's the cancellation. Tap Confirm and it's done." };
      case "handoff_to_staff":
        return { text: "Done. I've passed that to the team and they'll get back to you." };
      default:
        return { text: "Done." };
    }
  }

  const said = textOf(last);
  if (/tapped Confirm on the book card/.test(notes.split("\n").slice(-2).join("\n")) && /thank/i.test(said))
    return { text: "You're all set! Your confirmation email has the booking code. See you soon." };
  if (/parking/i.test(said)) return { tool: ["get_studio_info", {}], text: "Let me check." };
  if (/haircut/i.test(said))
    return { tool: ["find_open_times", { service_id: 1, staff_id: "any", from_day: addDays(today, 2), to_day: addDays(today, 7), part_of_day: "any" }] };
  if (/^I'd like .+ at .+, please\.$/.test(said)) return { text: "Lovely choice. What name and email should I put it under?" };
  const email = said.match(/[^\s,]+@[^\s,]+\.[a-z]{2,}/i)?.[0];
  const code = said.match(/\b[A-F0-9]{10}\b/)?.[0];
  if (code && email && /cancel/i.test(said)) return { tool: ["propose_cancel", { code, email }] };
  if (email) {
    const pick = [...convo].reverse().map(textOf).find((t) => /^I'd like .+ at .+, please\.$/.test(t));
    const [, label, time] = pick.match(/^I'd like (.+) at (.+?)(?: with .+)?, please\.$/);
    const slots = convo
      .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
      .filter((b) => b.type === "tool_result")
      .flatMap((b) => { try { return JSON.parse(b.content).slots ?? []; } catch { return []; } });
    const slot = slots.find((s) => s.label === label && s.time === time);
    const name = said.split(",")[0].trim();
    return { tool: ["propose_booking", { service_id: 1, staff_id: "any", day: slot.day, start: slot.start, name, email }] };
  }
  return { text: "I can find you a time, book it, move it or cancel it. What would you like?" };
}

function sse(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) {
    res.writeHead(404).end();
    return;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw);
  const n = ++counter;
  if (LOG)
    appendFileSync(
      LOG,
      JSON.stringify({
        n,
        model: body.model,
        beta: req.headers["anthropic-beta"] ?? null,
        fallbacks: body.fallbacks ?? null,
        effort: body.output_config?.effort ?? null,
        topCache: !!body.cache_control,
        systemCached: Array.isArray(body.system) && !!body.system.at(-1)?.cache_control,
        strictTools: body.tools?.every((t) => t.strict === true && t.input_schema.additionalProperties === false) ?? false,
        tools: body.tools?.length ?? 0,
        stream: !!body.stream,
        replayedThinking: body.messages
          .filter((m) => m.role === "assistant")
          .map((m) => m.content.filter((b) => b.type === "thinking").map((b) => b.signature)),
        systemNotes: body.messages.filter((m) => m.role === "system").length,
      }) + "\n",
    );

  const p = plan(body);
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "request-id": `req_fake_${n}` });
  sse(res, "message_start", {
    message: {
      id: `msg_fake_${n}`, type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null,
      usage: { input_tokens: 900, output_tokens: 1, cache_creation_input_tokens: n === 1 ? 3200 : 0, cache_read_input_tokens: n === 1 ? 0 : 3200 },
    },
  });
  let i = 0;
  // an (omitted-display) thinking block, like Opus 5.5 returns; the client must send it back unchanged
  sse(res, "content_block_start", { index: i, content_block: { type: "thinking", thinking: "", signature: "" } });
  sse(res, "content_block_delta", { index: i, delta: { type: "signature_delta", signature: `fake-sig-${n}` } });
  sse(res, "content_block_stop", { index: i++ });
  if (p.text) {
    sse(res, "content_block_start", { index: i, content_block: { type: "text", text: "" } });
    for (const word of p.text.split(/(?<= )/)) {
      sse(res, "content_block_delta", { index: i, delta: { type: "text_delta", text: word } });
      await sleep(12);
    }
    sse(res, "content_block_stop", { index: i++ });
  }
  if (p.tool) {
    sse(res, "content_block_start", { index: i, content_block: { type: "tool_use", id: `toolu_fake_${n}`, name: p.tool[0], input: {} } });
    sse(res, "content_block_delta", { index: i, delta: { type: "input_json_delta", partial_json: JSON.stringify(p.tool[1]) } });
    sse(res, "content_block_stop", { index: i++ });
  }
  sse(res, "message_delta", { delta: { stop_reason: p.tool ? "tool_use" : "end_turn", stop_sequence: null }, usage: { output_tokens: 60 } });
  sse(res, "message_stop", {});
  res.end();
}).listen(PORT, "127.0.0.1", () => console.log(`fake Claude listening on http://127.0.0.1:${PORT}`));
