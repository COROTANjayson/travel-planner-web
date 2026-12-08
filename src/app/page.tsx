import { LandingOpening } from "@/components/features/landing/landing-opening";
import { LandingChapters } from "@/components/features/landing/landing-chapters";
import { LandingMotion } from "@/components/features/landing/landing-motion";

export default function Home() {
  return (
    <LandingMotion>
      <LandingOpening>
        <LandingChapters />
      </LandingOpening>
    </LandingMotion>
  );
}
