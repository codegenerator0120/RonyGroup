import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

// Set NEXT_PUBLIC_SITE_URL to the real domain when launching (Vercel's production URL is used automatically).
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const title = "Rony Group: web apps, AI tools and products of our own";
const description =
  "Six developers building software as one team. See five projects, what each one does, the hard part, and who built what.";
const ogImage = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Rony Group: screenshots of RonyBook, Huddle, Pixel Pact, RonyBoard and DocuMind",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "Rony Group",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Rony Group", locale: "en_US", title, description, images: [ogImage] },
  twitter: { card: "summary_large_image", title, description, images: [ogImage] },
};

export const viewport: Viewport = {
  themeColor: "#fbfbf9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
