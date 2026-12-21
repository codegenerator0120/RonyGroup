import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { JoinForm } from "@/components/forms";
import { Avatar, Mark } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { currentViewer } from "@/lib/server";
import { PROJECT, TEAM, TEAM_NAME } from "@/lib/team";

export const metadata: Metadata = { title: "Join" };

export default async function JoinPage() {
  await connection();
  if (await currentViewer()) redirect("/");
  const demo = isDemo();
  return (
    <main className="grid min-h-svh place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.02em]">
          <Mark size={30} /> Huddle
        </div>
        <div className="card p-6 sm:p-7">
          <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em]">Skip the stand-up meeting.</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Post what you did, what you're doing and what's in your way. Your team reads it in their own morning.
          </p>
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-paper p-3">
            <span className="flex -space-x-2">
              {TEAM.slice(0, 5).map((m) => (
                <Avatar key={m.key} name={m.name} color={m.color} size={30} ring />
              ))}
            </span>
            <p className="text-[13px] leading-snug text-muted">
              <span className="font-medium text-ink">{TEAM_NAME}</span> is shipping {PROJECT} from {new Set(TEAM.map((m) => m.tz)).size} time zones.
            </p>
          </div>
          <div className="mt-6">
            <JoinForm needsCode={!demo} />
          </div>
          {demo && <p className="mt-4 text-xs leading-relaxed text-faint">This is a demo team. What you post is private to this browser and deleted after a week away.</p>}
        </div>
        <p className="mt-5 text-center text-xs text-faint">Huddle · a Rony Originals product</p>
      </div>
    </main>
  );
}
