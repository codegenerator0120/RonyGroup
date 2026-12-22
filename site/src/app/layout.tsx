import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"] });

// Set NEXT_PUBLIC_SITE_URL to the real domain when launching (Vercel's production URL is used automatically).
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const title = "Rony Group: Many minds. One build.";
const description =
  "Rony Group is a software team that builds together: web apps for businesses, AI that automates work, and products of our own.";
const ogImage = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Three glowing spheres in blue, violet and coral converging into one bright center: the Rony Group mark of three teams becoming one.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "Rony Group",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Rony Group",
    locale: "en_US",
    title,
    description: "A software team that builds together. Build. Automate. Create.",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: "A software team that builds together. Build. Automate. Create.",
    images: [ogImage],
  },
};

export const viewport: Viewport = {
  themeColor: "#07080d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} antialiased`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
