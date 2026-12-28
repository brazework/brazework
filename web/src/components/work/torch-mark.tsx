import { Ember } from "@/components/ember/ember";

// Torch's mark (local preview): the orb, Torch's glass sphere with light moving inside (ember.tsx). Every
// place Torch does something (matching, drafting, routing a signer) carries it, so people learn what
// Torch touched. While Torch works, the orb thinks.
export function TorchMark({ size = 28, className, live }: { size?: number; className?: string; live?: boolean }) {
  return <Ember size={size} mood={live ? "thinking" : "idle"} className={className} />;
}
