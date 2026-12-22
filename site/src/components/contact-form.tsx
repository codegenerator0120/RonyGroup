"use client";

import { useState } from "react";
import { divisions, site } from "@/data/site";

/** No server: the form fills in a message in the visitor's own email app. */
export function ContactForm() {
  const [opened, setOpened] = useState(false);
  const topics = [...divisions.map((d) => d.name), "Not sure yet"];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = `[${f.get("topic")}] From ${f.get("name")}`;
    const body = `${f.get("message")}\n\n${f.get("name")} (${f.get("email")})`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }

  const field =
    "mt-1.5 w-full rounded-md font-normal border border-line bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-faint focus:border-ink focus:outline-none";

  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <label className="text-sm font-medium">
        Your name
        <input name="name" required autoComplete="name" className={field} />
      </label>
      <label className="text-sm font-medium">
        Your email
        <input name="email" type="email" required autoComplete="email" className={field} />
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        It&apos;s about
        <select name="topic" defaultValue="Not sure yet" className={field}>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        Message
        <textarea name="message" required rows={5} className={field} placeholder="What are you working on, and where are you stuck?" />
      </label>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2">
        <button type="submit" className="rounded-md bg-ink px-5 py-2.5 text-[15px] font-medium text-paper hover:bg-[#2b2b2b]">
          Write the email
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {opened ? "Your email app should be open now. {`If not, write to ${site.email}.`}" : "Opens your email app with this filled in."}
        </p>
      </div>
    </form>
  );
}
