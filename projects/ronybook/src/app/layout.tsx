import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import { BUSINESS } from "@/lib/business";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: `Book at ${BUSINESS.name}`, template: `%s · ${BUSINESS.name}` },
  description: `${BUSINESS.tagline}. Book your appointment online in under a minute. Powered by RonyBook.`,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-svh font-sans">{children}</body>
    </html>
  );
}
