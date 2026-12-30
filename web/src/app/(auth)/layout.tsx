import { WayIn } from "@/components/auth/way-panel";

// Log in, sign up, forgot, reset and verify: the first scenes of the way in (components/auth/way-panel.tsx), which
// goes on through app/onboarding.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <WayIn>{children}</WayIn>;
}
