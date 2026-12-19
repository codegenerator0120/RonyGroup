/** The demo business RonyBook runs for. Change these to set it up for a real salon or clinic. */
export const BUSINESS = {
  name: "Lumen Studio",
  tagline: "Hair, beard & skin care",
  address: "214 Market Street",
  phone: "(555) 014-2290",
  timeZone: process.env.BUSINESS_TZ || "America/New_York",
  currency: "USD",
  /** Slot grid in minutes. */
  step: 15,
  /** How many days ahead customers can book. */
  windowDays: 21,
  /** Minimum notice before an appointment, in minutes. */
  noticeMin: 60,
  /** Customers can cancel online until this many minutes before the start. */
  cancelCutoffMin: 120,
} as const;

export function money(cents: number): string {
  if (cents === 0) return "Free";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: BUSINESS.currency, maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
