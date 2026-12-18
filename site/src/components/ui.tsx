"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { DUR, EASE, DIVISION_COLOR } from "@/lib/motion";
import type { DivisionId, Member } from "@/data/site";
import { blurProps } from "@/lib/images";

type From = "up" | "left" | "right" | "none";
const OFFSET: Record<From, { x?: number; y?: number }> = {
  up: { y: 28 },
  left: { x: -40 },
  right: { x: 40 },
  none: {},
};

/** Elements arrive by moving toward the center, never randomly. */
export function Reveal({
  from = "up",
  delay = 0,
  className,
  children,
}: {
  from?: From;
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, ...OFFSET[from] }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: DUR.base, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({
  chapter,
  eyebrow,
  title,
  sub,
  align = "left",
}: {
  chapter: string;
  eyebrow: string;
  title: React.ReactNode;
  sub?: string;
  align?: "left" | "center";
}) {
  const center = align === "center";
  return (
    <Reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className={`mb-4 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.25em] text-muted ${center ? "justify-center" : ""}`}>
        <span className="text-converge font-semibold">{chapter}</span>
        <span className="h-px w-8 bg-line" />
        {eyebrow}
      </p>
      <h2 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h2>
      {sub && <p className="mt-5 text-lg leading-relaxed text-muted text-pretty">{sub}</p>}
    </Reveal>
  );
}

/** The Rony mark: three division circles overlapping into one bright center. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden style={{ isolation: "isolate" }}>
      <circle cx="18" cy="19" r="11" fill={DIVISION_COLOR.studio} style={{ mixBlendMode: "screen" }} />
      <circle cx="30" cy="19" r="11" fill={DIVISION_COLOR.ai} style={{ mixBlendMode: "screen" }} />
      <circle cx="24" cy="29.5" r="11" fill={DIVISION_COLOR.originals} style={{ mixBlendMode: "screen" }} />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className ?? ""}`}>
      <LogoMark size={30} />
      <span className="font-display text-[15px] font-semibold tracking-[0.18em]">
        RONY<span className="text-muted"> GROUP</span>
      </span>
    </span>
  );
}

export function Avatar({
  member,
  size = 40,
  ring = true,
  eager = false,
  decorative = false,
  className,
}: {
  member: Member;
  size?: number;
  ring?: boolean;
  /** Load immediately (only for avatars visible on first screen). */
  eager?: boolean;
  /** The name is already shown next to it: hide the picture from screen readers. */
  decorative?: boolean;
  className?: string;
}) {
  const ZOOM = 1.4; // crop in on the face
  const color = DIVISION_COLOR[member.division];
  const initials = member.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      title={decorative ? undefined : member.name}
      aria-hidden={decorative || undefined}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold text-white ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `radial-gradient(circle at 30% 25%, color-mix(in oklab, ${color} 85%, white), ${color} 45%, color-mix(in oklab, ${color} 40%, black))`,
        boxShadow: ring ? `0 0 0 2px var(--color-bg), 0 0 0 3px color-mix(in oklab, ${color} 50%, transparent)` : undefined,
      }}
    >
      {member.image ? (
        <Image
          src={member.image}
          alt={decorative ? "" : member.name}
          fill
          sizes={`${Math.ceil(size * ZOOM)}px`}
          loading={eager ? "eager" : "lazy"}
          className="origin-[50%_32%] object-cover"
          style={{ scale: ZOOM }}
          {...blurProps(member.image)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function DivisionTag({ division, label }: { division: DivisionId; label: string }) {
  const color = DIVISION_COLOR[division];
  return (
    <span
      className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

export function DivisionIcon({ division, className }: { division: DivisionId; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (division === "studio")
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden {...common}>
        <rect x="3" y="4" width="18" height="16" rx="2.5" />
        <path d="M3 8.5h18M6 6.3h.01M8.3 6.3h.01M7 13l-2 2 2 2M12 12.5l-1.5 5M15.5 13l2 2-2 2" />
      </svg>
    );
  if (division === "ai")
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden {...common}>
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...common}>
      <path d="M6.5 8h11a4 4 0 0 1 3.9 4.9l-1 4.3a2.3 2.3 0 0 1-4 .9L14.6 16H9.4l-1.8 2.1a2.3 2.3 0 0 1-4-.9l-1-4.3A4 4 0 0 1 6.5 8Z" />
      <path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />
    </svg>
  );
}

export function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}
