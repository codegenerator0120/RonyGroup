"use client";

/**
 * RonyBot on the booking page: a chat bubble that opens a panel (full screen on phones).
 * Talks only to our server (/api/bot/*), streams replies, shows time chips and Confirm cards.
 * The conversation survives a reload within the browser session.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Card, Chip } from "@/bot/tools";

type CardState = { card: Card; state: "open" | "busy" | "done" | "failed" | "dismissed"; message?: string; href?: string };
type Msg = { id: string; role: "user" | "bot"; text: string; cards?: CardState[]; chips?: Chip[]; error?: boolean };
type Saved = { chatId: string | null; msgs: Msg[] };

const KEY = "ronybot.v1";
const STARTERS: Chip[] = [
  { label: "Book a haircut", message: "I'd like to book a haircut." },
  { label: "Is there parking?", message: "Is there parking near the studio?" },
  { label: "Move my booking", message: "I need to move my booking to another time." },
];
const uid = () => Math.random().toString(36).slice(2, 10);

/** `demo`: a portfolio preview (no DASHBOARD_PASSCODE). Offline, it explains RonyBot instead of hiding it. */
export function ChatWidget({ available, greeting, demo = false }: { available: boolean; greeting: string; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [teaser, setTeaser] = useState(false);
  const botId = useRef<string | null>(null);
  const chatRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);

  // restore this tab's conversation
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Saved | null;
      if (saved) {
        setMsgs(saved.msgs.map((m) => ({ ...m, cards: m.cards?.map((c) => (c.state === "busy" ? { ...c, state: "open" } : c)) })));
        setChatId(saved.chatId);
        chatRef.current = saved.chatId;
      }
    } catch {}
    const t = setTimeout(() => {
      if (!sessionStorage.getItem(`${KEY}.seen`)) setTeaser(true);
    }, 5000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ chatId, msgs } satisfies Saved));
    } catch {}
  }, [chatId, msgs]);

  // keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, status, open]);

  const show = useCallback((value: boolean) => {
    setOpen(value);
    setTeaser(false);
    sessionStorage.setItem(`${KEY}.seen`, "1");
    if (value) setTimeout(() => inputRef.current?.focus(), 60);
    else setTimeout(() => bubbleRef.current?.focus(), 60);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && show(false);
    window.addEventListener("keydown", onKey);
    // a phone-sized panel covers the page: stop the page scrolling behind it
    const phone = window.matchMedia("(max-width: 639px)").matches;
    if (phone) document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open, show]);

  const patchBot = (fn: (m: Msg) => Msg) =>
    setMsgs((all) => all.map((m) => (m.id === botId.current ? fn(m) : m)));

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    const bot: Msg = { id: uid(), role: "bot", text: "" };
    botId.current = bot.id;
    setMsgs((all) => [...all, { id: uid(), role: "user", text: message }, bot]);
    setInput("");
    setBusy(true);
    setStatus("Thinking");
    try {
      const res = await fetch("/api/bot/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: chatRef.current, message }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        patchBot((m) => ({ ...m, text: j.error ?? "Something went wrong. Please try again.", error: true }));
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const raw = buf.slice(0, i);
          buf = buf.slice(i + 2);
          if (raw.startsWith("data: ")) handle(JSON.parse(raw.slice(6)));
        }
      }
    } catch {
      patchBot((m) => ({ ...m, text: m.text || "The connection dropped. Please try again.", error: !m.text }));
    } finally {
      setBusy(false);
      setStatus(null);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }

  function handle(e: { type: string; [k: string]: unknown }) {
    switch (e.type) {
      case "chat":
        chatRef.current = e.id as string;
        setChatId(e.id as string);
        break;
      case "text":
        setStatus(null);
        patchBot((m) => ({ ...m, text: m.text + (e.delta as string) }));
        break;
      case "break":
        patchBot((m) => ({ ...m, text: m.text ? `${m.text}\n\n` : m.text }));
        break;
      case "status":
        setStatus(e.label as string);
        break;
      case "card":
        patchBot((m) => ({ ...m, cards: [...(m.cards ?? []), { card: e.card as Card, state: "open" }] }));
        break;
      case "chips":
        patchBot((m) => ({ ...m, chips: e.chips as Chip[] }));
        break;
      case "error":
        patchBot((m) => ({ ...m, text: m.text ? `${m.text}\n\n${e.message}` : (e.message as string), error: true }));
        break;
    }
  }

  async function confirm(msgId: string, cardId: string) {
    const set = (patch: Partial<CardState>) =>
      setMsgs((all) =>
        all.map((m) => (m.id !== msgId ? m : { ...m, cards: m.cards?.map((c) => (c.card.id === cardId ? { ...c, ...patch } : c)) })),
      );
    set({ state: "busy" });
    const r = (await fetch("/api/bot/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId: chatRef.current, proposalId: cardId }),
    })
      .then((x) => x.json())
      .catch(() => ({ ok: false, message: "The connection dropped. Please try again." }))) as { ok: boolean; message: string; href?: string };
    set({ state: r.ok ? "done" : "failed", message: r.message, href: r.href });
  }

  function dismiss(msgId: string, cardId: string) {
    setMsgs((all) => all.map((m) => (m.id !== msgId ? m : { ...m, cards: m.cards?.map((c) => (c.card.id === cardId ? { ...c, state: "dismissed" } : c)) })));
  }

  function reset() {
    setMsgs([]);
    setChatId(null);
    chatRef.current = null;
    inputRef.current?.focus();
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  if (!available && demo)
    return (
      <>
        {!open && (
          <div className="chat-bubble fixed bottom-5 right-5 z-40">
            <button ref={bubbleRef} type="button" onClick={() => show(true)} aria-haspopup="dialog" className="flex items-center gap-2.5 rounded-full border border-line bg-surface/90 py-2 pl-2 pr-5 text-sm font-medium text-ink shadow-[0_18px_50px_-12px_rgb(0_0_0/0.8)] backdrop-blur-lg transition-transform hover:-translate-y-0.5">
              <Orb size={36} />
              <span className="leading-tight">
                <span className="block text-left">Ask Lumen</span>
                <span className="block text-left text-[11px] font-normal text-muted">AI receptionist · offline</span>
              </span>
            </button>
          </div>
        )}
        {open && (
          <section role="dialog" aria-label="About RonyBot" className="fixed inset-x-3 bottom-3 z-50 animate-rise rounded-[28px] border border-line bg-surface/95 p-6 shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]">
            <div className="flex items-start gap-3">
              <Orb size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[17px]">RonyBot is switched off</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><span className="size-1.5 rounded-full bg-warn" /> Needs a Claude API key on the server</p>
              </div>
              <button type="button" onClick={() => show(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full text-muted hover:bg-white/5 hover:text-ink">×</button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              When it&apos;s on, customers chat here in their own words. RonyBot finds real open times, then books, moves or cancels.
              Nothing changes until the customer taps Confirm.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#book" onClick={() => show(false)} className="btn-brand px-4 py-2 text-xs">Book online instead</a>
              <a href="/demo" className="btn-ghost px-4 py-2 text-xs">See its owner pages →</a>
            </div>
          </section>
        )}
      </>
    );

  if (!available)
    return (
      <a href="#book" className="chat-bubble btn-brand fixed bottom-5 right-5 z-40 py-3 pl-4 pr-5 shadow-2xl">
        <Orb size={22} /> Book online
      </a>
    );

  const last = msgs[msgs.length - 1];

  return (
    <>
      {!open && (
        <div className="chat-bubble fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
          {teaser && (
            <div className="relative max-w-[250px] animate-rise rounded-2xl rounded-br-md border border-line bg-surface/95 px-4 py-3 text-sm shadow-2xl backdrop-blur-lg">
              <button type="button" onClick={() => setTeaser(false)} aria-label="Dismiss" className="absolute -left-2 -top-2 grid size-6 place-items-center rounded-full border border-line bg-surface-2 text-xs text-muted hover:text-ink">×</button>
              <p className="text-ink">Looking for a time?</p>
              <p className="mt-0.5 text-muted">Ask me in your own words. I&apos;ll find one and book it.</p>
            </div>
          )}
          <button
            ref={bubbleRef}
            type="button"
            onClick={() => show(true)}
            aria-haspopup="dialog"
            className="group flex items-center gap-2.5 rounded-full border border-brand/30 bg-surface/90 py-2 pl-2 pr-5 text-sm font-medium text-ink shadow-[0_18px_50px_-12px_rgb(0_0_0/0.8)] backdrop-blur-lg transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/60"
          >
            <Orb size={36} live />
            <span className="leading-tight">
              <span className="block text-left">Ask Lumen</span>
              <span className="block text-left text-[11px] font-normal text-muted">AI receptionist · 24/7</span>
            </span>
          </button>
        </div>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Chat with Lumen's AI receptionist"
          className="fixed inset-0 z-50 flex animate-rise flex-col overflow-hidden bg-paper sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(680px,calc(100svh-2.5rem))] sm:w-[400px] sm:rounded-[28px] sm:border sm:border-line sm:bg-surface/95 sm:shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9)] sm:backdrop-blur-xl"
        >
          {/* header */}
          <header className="relative flex items-center gap-3 border-b border-line px-4 py-3.5">
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(120% 140% at 0% 0%, rgb(232 196 140 / 0.16), transparent 60%)" }} />
            <Orb size={40} live />
            <div className="relative min-w-0 flex-1 leading-tight">
              <p className="font-display text-[17px] font-semibold tracking-tight">Lumen assistant</p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <span className="size-1.5 rounded-full bg-ok" /> Online · books real times
              </p>
            </div>
            {msgs.length > 0 && (
              <button type="button" onClick={reset} disabled={busy} className="relative rounded-full px-3 py-1.5 text-xs text-muted transition-colors hover:bg-white/5 hover:text-ink disabled:opacity-40">
                New chat
              </button>
            )}
            <button type="button" onClick={() => show(false)} aria-label="Close chat" className="relative grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/5 hover:text-ink">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>

          {/* messages */}
          <div ref={listRef} role="log" aria-live="polite" aria-busy={busy} className="scroll-thin flex-1 space-y-4 overflow-y-auto px-4 py-5">
            <BotBubble text={greeting} />
            {msgs.length === 0 && (
              <div className="flex flex-wrap gap-2 pl-9">
                {STARTERS.map((c) => (
                  <ChipButton key={c.label} chip={c} onClick={() => send(c.message)} />
                ))}
              </div>
            )}
            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[82%] animate-fade whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-sm leading-relaxed text-on-brand">{m.text}</p>
                </div>
              ) : (
                <div key={m.id} className="space-y-3">
                  {(m.text || (!busy && !m.cards?.length)) && <BotBubble text={m.text || "…"} error={m.error} />}
                  {m.cards?.map((c) => (
                    <div key={c.card.id} className="pl-9">
                      <ConfirmCard c={c} onConfirm={() => confirm(m.id, c.card.id)} onDismiss={() => dismiss(m.id, c.card.id)} />
                    </div>
                  ))}
                  {m.chips && m.id === last?.id && !busy && (
                    <div className="flex flex-wrap gap-2 pl-9" role="group" aria-label="Suggested times">
                      {m.chips.map((c) => (
                        <ChipButton key={c.label} chip={c} onClick={() => send(c.message)} time />
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
            {busy && status && (
              <div className="flex items-center gap-3 pl-9 text-xs text-muted" aria-live="off">
                <span className="flex gap-1" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size-1.5 animate-pulse-soft rounded-full bg-brand" style={{ animationDelay: `${i * 0.18}s` }} />
                  ))}
                </span>
                {status}…
              </div>
            )}
          </div>

          {/* composer */}
          <form onSubmit={onSubmit} className="border-t border-line px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface-2 p-1.5 pl-3.5 transition-colors focus-within:border-brand/60">
              <label htmlFor="ronybot-input" className="sr-only">Message</label>
              <textarea
                id="ronybot-input"
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={1000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKey}
                placeholder="Ask about times, prices, parking…"
                className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm text-ink outline-none focus-visible:outline-none placeholder:text-faint [field-sizing:content]"
              />
              <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-on-brand transition-[filter,opacity] hover:brightness-110 disabled:opacity-30">
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
              </button>
            </div>
            <p className="mt-2 text-center text-[10.5px] text-faint">AI can make mistakes. Nothing is booked until you tap Confirm.</p>
          </form>
        </section>
      )}
    </>
  );
}

function Orb({ size, live }: { size: number; live?: boolean }) {
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <span className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 140deg, #e8c48c, #f4ede4, #c98b5a, #e8c48c)" }} />
      <span className="absolute inset-[1.5px] rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, #2a211a, #0c0a09 70%)" }} />
      <svg viewBox="0 0 24 24" className="relative text-brand" style={{ width: size * 0.5, height: size * 0.5 }} fill="currentColor">
        <path d="M12 2.5c.5 3.9 2.1 5.5 6 6-3.9.5-5.5 2.1-6 6-.5-3.9-2.1-5.5-6-6 3.9-.5 5.5-2.1 6-6Z" />
        <path d="M18.5 14.5c.25 1.9 1 2.7 3 3-2 .25-2.75 1-3 3-.25-2-1-2.75-3-3 2-.3 2.75-1.1 3-3Z" opacity=".7" />
      </svg>
      {live && <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-ok" />}
    </span>
  );
}

function BotBubble({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className="flex animate-fade items-end gap-2">
      <Orb size={28} />
      <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-sm leading-relaxed ${error ? "border-bad/30 bg-bad/10 text-ink" : "border-line bg-surface-2 text-ink"}`}>
        {text}
      </p>
    </div>
  );
}

function ChipButton({ chip, onClick, time }: { chip: Chip; onClick: () => void; time?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`animate-fade rounded-full border px-3 py-1.5 text-xs transition-colors ${time ? "border-brand/35 bg-brand/[0.07] font-medium text-brand-ink hover:border-brand hover:bg-brand/15" : "border-line bg-surface-2 text-ink hover:border-brand/50"}`}
    >
      {chip.label}
    </button>
  );
}

function ConfirmCard({ c, onConfirm, onDismiss }: { c: CardState; onConfirm: () => void; onDismiss: () => void }) {
  const { card } = c;
  const head =
    card.kind === "book" ? { eyebrow: "New booking", title: card.service, cta: "Confirm booking" }
    : card.kind === "cancel" ? { eyebrow: "Cancel booking", title: card.service, cta: "Yes, cancel it" }
    : { eyebrow: "Move booking", title: card.service, cta: "Confirm new time" };
  const rows: [string, string][] =
    card.kind === "book"
      ? [["With", card.staff], ["When", `${card.date} · ${card.time}`], ["Length", card.duration], ["Price", card.price], ...(card.deposit ? ([["Deposit now", `${card.deposit}, paid online`]] as [string, string][]) : [])]
      : card.kind === "cancel"
        ? [["With", card.staff], ["When", `${card.date} · ${card.time}`], ["Code", card.code], ...(card.refund ? ([["Refund", `${card.refund} to your card`]] as [string, string][]) : [])]
        : [["With", card.staff], ["From", card.from], ["To", card.to], ["Code", card.code]];
  const pay = c.href && !c.href.startsWith("/b/");

  return (
    <div className={`animate-rise overflow-hidden rounded-2xl border bg-surface ${c.state === "done" ? "border-ok/40" : "border-brand/30"} ${c.state === "dismissed" ? "opacity-50" : ""}`}>
      <div className="relative px-4 pb-3 pt-3.5" style={{ background: "linear-gradient(135deg, rgb(232 196 140 / 0.14), transparent 70%)" }}>
        <p className="eyebrow text-[10px]">{head.eyebrow}</p>
        <p className="mt-1 font-display text-lg leading-tight">{head.title}</p>
      </div>
      <dl className="space-y-1.5 border-t border-dashed border-line px-4 py-3 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className={`text-right font-medium ${k === "To" ? "text-brand-ink" : "text-ink"}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-line px-4 py-3">
        {c.state === "open" || c.state === "busy" ? (
          <div className="flex gap-2">
            <button type="button" onClick={onConfirm} disabled={c.state === "busy"} className="btn-brand flex-1 px-4 py-2 text-xs">
              {c.state === "busy" ? "Working…" : head.cta}
            </button>
            <button type="button" onClick={onDismiss} disabled={c.state === "busy"} className="btn-ghost px-3 py-2 text-xs">Not now</button>
          </div>
        ) : c.state === "dismissed" ? (
          <p className="text-xs text-muted">Not confirmed. Nothing changed.</p>
        ) : (
          <div className="space-y-2.5">
            <p className={`flex gap-2 text-xs leading-relaxed ${c.state === "done" ? "text-ink" : "text-bad"}`}>
              <span aria-hidden className={c.state === "done" ? "text-ok" : ""}>{c.state === "done" ? "✓" : "!"}</span>
              {c.message}
            </p>
            {c.state === "done" && c.href && (
              <a href={c.href} className="btn-brand w-full px-4 py-2 text-xs">
                {pay ? "Pay deposit to secure it →" : "View booking →"}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
