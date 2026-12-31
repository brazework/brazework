import { cn } from "@/lib/forge";

// Where a newcomer is on the way in, the same on every step. The way in is build-first (the
// Product Hunt launch, docs/superpowers/specs/2026-11-19-product-hunt-launch-design.md): Account →
// About you → Your build → Proof → Who saw it, for students and professionals alike. Someone who
// hasn't built anything yet can set up their profile instead: Account → About you → Your work →
// Your club (students only; a club's officers verify their work). Server- and client-renderable.
export type SignupStep = "account" | "about" | "build" | "proof" | "signer" | "work" | "club" | "company";
export type SignupPath = "build" | "profile" | "hiring";
const LABEL: Record<SignupStep, string> = {
  account: "Account", about: "About you", build: "Your build", proof: "Proof", signer: "Who saw it", work: "Your work", club: "Your club", company: "Your company",
};

export function signupSteps(path: SignupPath = "build", student = true): { id: SignupStep; label: string }[] {
  // Someone hiring: Account → About you → Your company.
  const ids: SignupStep[] = path === "hiring" ? ["account", "about", "company"] : path === "build" ? ["account", "about", "build", "proof", "signer"] : ["account", "about", "work", ...(student ? (["club"] as const) : [])];
  return ids.map((id) => ({ id, label: LABEL[id] }));
}

export function SignupSteps({ at, path = "build", student = true, className }: { at: SignupStep; path?: SignupPath; student?: boolean; className?: string }) {
  const steps = signupSteps(path, student);
  const i = Math.max(0, steps.findIndex((s) => s.id === at));
  // No counter and no bar (Josh, 2026-12-31: no step trackers): the step's name, and what comes next for a screen reader.
  return (
    <p className={cn("text-[max(13px,0.875rem)] font-medium text-text-2", className)}>
      {steps[i].label}
      <span className="sr-only">. {i + 1 < steps.length ? `Next: ${steps[i + 1].label}.` : "The last step."}</span>
    </p>
  );
}
