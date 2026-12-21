// Progress kept in this browser: the best move count for each finished level.
const KEY = "pixelpact.progress.v1";

export type Progress = Record<string, number>;

export function load(): Progress {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function record(id: string, moves: number): { best: number; improved: boolean } {
  const p = load();
  const prev = p[id];
  const improved = prev === undefined || moves < prev;
  if (improved) p[id] = moves;
  localStorage.setItem(KEY, JSON.stringify(p));
  return { best: improved ? moves : prev, improved };
}
