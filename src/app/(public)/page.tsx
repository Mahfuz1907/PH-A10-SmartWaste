import { CtaBannerSection } from "@/components/home/CtaBannerSection";
import { HeroSection } from "@/components/home/HeroSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { ImpactStatsSection } from "@/components/home/ImpactStatsSection";
import { RecyclingAwarenessSection } from "@/components/home/RecyclingAwarenessSection";
import { WhyChooseUsSection } from "@/components/home/WhyChooseUsSection";

export default function HomePage() {
  return (
    <>
      {/* Section 1: Hero */}
      <HeroSection />

      {/* Section 2: placeholder (to be implemented) */}

      {/* Section 3: Why Choose Us */}
      <WhyChooseUsSection />

      {/* Section 4: How It Works */}
      <HowItWorksSection />

      {/* Section 5: Recycling Awareness */}
      <RecyclingAwarenessSection />

      {/* Section 6: Impact / Stats Counter */}
      <ImpactStatsSection />

      {/* Section 6: Final CTA Banner */}
      <CtaBannerSection />
    </>
  );
}
