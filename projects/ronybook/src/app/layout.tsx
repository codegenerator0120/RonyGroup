import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { BUSINESS } from "@/lib/business";
import "./globals.css";

// one family: normal width for reading, the condensed end of the width axis for signage
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: `Book at ${BUSINESS.name}`, template: `%s · ${BUSINESS.name}` },
  description: `${BUSINESS.tagline}. Book your appointment online in under a minute. Powered by RonyBook.`,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-svh font-sans">{children}</body>
    </html>
  );
}
