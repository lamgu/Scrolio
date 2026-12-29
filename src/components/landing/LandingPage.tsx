import { LandingNavbar } from "./LandingNavbar";
import { HeroSection } from "./HeroSection";
import { ConceptSection } from "./ConceptSection";
import { CompetenciesPinnedSection } from "./CompetenciesPinnedSection";
import { GamificationSection } from "./GamificationSection";
import { RankShowcaseSection } from "./RankShowcaseSection";
import { FinalCtaSection } from "./FinalCtaSection";
import { LandingFooter } from "./LandingFooter";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-pure-white text-deep-charcoal flex flex-col">
      <LandingNavbar />
      <main className="flex-1">
        <HeroSection />
        <ConceptSection />
        <CompetenciesPinnedSection />
        <GamificationSection />
        <RankShowcaseSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
