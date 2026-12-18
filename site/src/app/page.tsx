import { CursorGlow, ScrollThread } from "@/components/effects";
import { ThreadsBackground } from "@/components/threads/threads-background";
import { Header } from "@/components/sections/header";
import { Hero } from "@/components/sections/hero";
import { Manifesto } from "@/components/sections/manifesto";
import { Divisions } from "@/components/sections/divisions";
import { Projects } from "@/components/sections/projects";
import { Process } from "@/components/sections/process";
import { Team } from "@/components/sections/team";
import { Contact, Footer, TechStack } from "@/components/sections/closing";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-bg"
      >
        Skip to content
      </a>
      <ThreadsBackground />
      <ScrollThread />
      <CursorGlow />
      <Header />
      {/* clip: elements sliding in from the side must never widen the page on phones */}
      <main id="main" tabIndex={-1} className="relative z-10 overflow-x-clip outline-none">
        <Hero />
        <Manifesto />
        <Divisions />
        <Projects />
        <Process />
        <Team />
        <TechStack />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
