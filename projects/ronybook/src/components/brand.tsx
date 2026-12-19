/** RonyBook mark: a calendar page with a check, in Rony Studio blue. */
export function RonyBookMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none">
      <rect x="3" y="4.5" width="18" height="16" rx="4" fill="#4F7CFF" />
      <rect x="3" y="4.5" width="18" height="5" rx="2.5" fill="#2F56D6" />
      <path d="M8 3v3M16 3v3" stroke="#16171C" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m8.5 14.5 2.3 2.3 4.7-4.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PoweredBy() {
  return (
    <a
      href="https://github.com/codegenerator0120/RonyGroup/tree/main/projects/ronybook"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
    >
      <RonyBookMark size={14} /> Powered by <span className="font-medium text-ink">RonyBook</span>
    </a>
  );
}

/** Lumen Studio's own mark for the demo business. */
export function LumenMark() {
  return (
    <span aria-hidden className="grid size-9 place-items-center rounded-full bg-ink font-display text-lg italic text-paper">
      L
    </span>
  );
}
