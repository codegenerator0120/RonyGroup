import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { SHOP } from "@/lib/demo";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", axes: ["opsz", "wdth"] });
const sans = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: `RonyBoard · ${SHOP.name}`, template: `%s · RonyBoard` },
  description: "Sales and stock for small shops, readable in five seconds. A Rony Studio product.",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#f3eee6" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-svh font-sans text-ink">{children}</body>
    </html>
  );
}
