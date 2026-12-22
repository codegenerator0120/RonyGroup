import lease from "./lease.ts";
import report from "./report.ts";
import meeting from "./meeting.ts";

export type Sample = { id: string; title: string; kind: string; blurb: string; questions: string[]; text: string };
export const SAMPLES: Sample[] = [meeting, lease, report];
