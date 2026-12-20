import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SHOP } from "@/lib/demo";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: `RonyBoard · ${SHOP.name}`, template: `%s · RonyBoard` },
  description: "Sales and stock for small shops, readable in five seconds. A Rony Studio product.",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#f6f7f9" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-svh font-sans text-ink">{children}</body>
    </html>
  );
}
