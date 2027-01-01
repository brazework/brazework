import { BrandLogo, type BrandMark } from "@/components/brand-logos";

// Under the hero (BRA-118): where the work comes from, as two rails that drift sideways. The tools
// people build in (real marks where we may show them, names otherwise), then the clubs, labs and
// classes the work happens in. It's a strip you can also swipe or scroll sideways yourself; it holds
// while you point at it, and stands still for people who'd rather nothing moved. No school names:
// we never imply a school uses Brazework.
const TOOLS: { name: string; mark?: BrandMark }[] = [
  { name: "GitHub", mark: "github" }, { name: "Claude Code", mark: "claudecode" }, { name: "Cursor", mark: "cursor" },
  { name: "Onshape" }, { name: "SolidWorks" }, { name: "Fusion" }, { name: "Codex" }, { name: "Windsurf", mark: "windsurf" },
  { name: "Zed", mark: "zed" }, { name: "Jupyter" }, { name: "MATLAB" }, { name: "KiCad" }, { name: "Arduino" },
  { name: "ROS 2" }, { name: "Figma" }, { name: "GitHub Actions", mark: "githubactions" },
];
const WHERE = ["Rocketry clubs", "Robotics teams", "Formula SAE", "Research labs", "Senior capstones", "Hackathons", "Solar car teams",
  "Design studios", "Bioengineering labs", "Internships", "Concrete canoe", "Class projects", "Startup weekends", "Maker spaces"];

export function WorksWith() {
  return (
    <section id="with" aria-labelledby="with-h" className="bw-with">
      <div className="mx-auto max-w-6xl px-5 text-center sm:px-6">
        <h2 id="with-h" className="text-[max(12px,0.8125rem)] font-medium tracking-[0.01em] text-[var(--bw-muted)]">From the tools you build in, wherever you build</h2>
      </div>
      <div className="bw-marquee mt-6" tabIndex={0} aria-label="Tools people build in">
        <ul className="bw-marquee-track">
          {[...TOOLS, ...TOOLS].map((t, i) => (
            <li key={i} aria-hidden={i >= TOOLS.length || undefined} className="bw-tool-pill" data-plain={!t.mark || undefined}>
              {t.mark && <span className="bw-tool-mark"><BrandLogo mark={t.mark} className="size-4" /></span>}
              {t.name}
            </li>
          ))}
        </ul>
      </div>
      <div className="bw-marquee bw-marquee-back mt-3" tabIndex={0} aria-label="Where the work happens">
        <ul className="bw-marquee-track">
          {[...WHERE, ...WHERE].map((w, i) => <li key={i} aria-hidden={i >= WHERE.length || undefined} className="bw-where-pill">{w}</li>)}
        </ul>
      </div>
    </section>
  );
}
