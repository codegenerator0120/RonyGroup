import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "Huddle", template: "%s · Huddle" },
  description: "Async stand-ups for remote teams: done, doing, blocked, in 30 seconds a day. A Rony Originals project.",
  robots: { index: false },
  appleWebApp: { capable: true, title: "Huddle", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f4f5f7", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={instrument.variable}>
      <body className="min-h-svh font-sans">{children}</body>
    </html>
  );
}
