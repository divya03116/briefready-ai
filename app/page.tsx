import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Marquee } from "@/components/landing/Marquee";
import { Story } from "@/components/landing/Story";
import { Verdicts } from "@/components/landing/Verdicts";
import { Workflow } from "@/components/landing/Workflow";
import { LiveDemo } from "@/components/landing/LiveDemo";
import { Features } from "@/components/landing/Features";
import { Roadmap } from "@/components/landing/Roadmap";
import { AllFeatures } from "@/components/landing/AllFeatures";
import { Team } from "@/components/landing/Team";
import { CallToAction, Faq, Footer } from "@/components/landing/Closing";
import { Preloader } from "@/components/fx/Preloader";

export default function Home() {
  return (
    <main className="bg-aurora min-h-dvh overflow-x-clip">
      <Preloader />
      <Nav />
      <Hero />
      <Marquee />
      <Story />
      <Verdicts />
      <Workflow />
      <LiveDemo />
      <Features />
      <Roadmap />
      <AllFeatures />
      <Team />
      <Faq />
      <CallToAction />
      <Footer />
    </main>
  );
}
