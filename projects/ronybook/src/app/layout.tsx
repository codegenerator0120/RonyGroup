import type { Metadata } from "next";
import { Archivo, Inter, Space_Grotesk } from "next/font/google";
import { BUSINESS } from "@/lib/business";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: `Book at ${BUSINESS.name}`, template: `%s · ${BUSINESS.name}` },
  description: `${BUSINESS.tagline}. Book your appointment online in under a minute. Powered by RonyBook.`,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${archivo.variable} ${space.variable}`}>
      <body className="min-h-svh font-sans">{children}</body>
    </html>
  );
}
