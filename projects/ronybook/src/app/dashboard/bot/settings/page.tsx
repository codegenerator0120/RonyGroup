import { botConfigured, MODEL } from "@/bot/agent";
import { LIMITS } from "@/bot/limits";
import { getSettings } from "@/bot/store";
import { BotSettingsForm } from "@/components/bot-settings-form";
import { requireStaff } from "@/lib/auth";

export default async function BotSettingsPage() {
  await requireStaff();
  const settings = await getSettings();
  const live = botConfigured();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">RonyBot · AI receptionist</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl">Bot settings</h1>
        <p className="mt-1 text-sm text-muted">
          What RonyBot says and knows. Prices, hours, team and open times always come live from RonyBook, so there&apos;s nothing to keep in sync.
        </p>
      </div>
      <BotSettingsForm settings={settings} />
      <section className="panel grid gap-4 p-6 text-sm sm:grid-cols-2">
        <div>
          <h2 className="font-medium">Connection</h2>
          <p className="mt-1 text-muted">
            {live
              ? `Connected to Claude (${MODEL}, low effort, automatic fallback if a reply is declined).`
              : "Not connected. Set ANTHROPIC_API_KEY on the server to turn the chat on; until then visitors see “Book online”."}
          </p>
        </div>
        <div>
          <h2 className="font-medium">Guard rails</h2>
          <ul className="mt-1 space-y-1 text-muted">
            <li>Bookings, cancellations and moves need the customer&apos;s Confirm tap.</li>
            <li>{LIMITS.turnsPerChat} messages per chat, {LIMITS.chatsPerHour} new chats per hour per visitor.</li>
            <li>Spend cap ${(LIMITS.costPerChat / 1_000_000).toFixed(2)} per chat; transcripts kept 30 days.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
