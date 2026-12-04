// The landing page's examples (redesign 2026-12). Engineering-led, for the first schools to buy:
// class builds, capstones with a sponsor, research, clubs and competitions, internships and jobs.
// The record is the same for any work someone saw and can vouch for. Every piece, name and place
// here is an example, and the page says so. Never put a real student's work here (FERPA, AGENTS.md).

export type Kind = {
  id: string;
  name: string;
  // Where the work happened.
  where: string;
  work: string;
  // The files or links that prove it.
  proof: [string, string];
  signer: string;
  role: string;
  date: string;
};

export const KINDS: Kind[] = [
  { id: "class", name: "Class builds", where: "CS 485 Mobile Robotics, Fall 2026",
    work: "The rover's planner reached 48 of 50 goals in a cluttered yard, with no collisions",
    proof: ["yard-run-12.mcap", "github.com/mchen/rover-nav"], signer: "Prof. Iyer", role: "CS 485 professor", date: "Nov 14, 2026" },
  { id: "capstone", name: "Capstones", where: "Formula SAE capstone, sponsored by Halden Motorsport",
    work: "The chassis tested 12% stiffer than its target, and 0.4 kg under weight",
    proof: ["torsion-rig-test.xlsx", "fsae-27-frame.step"], signer: "J. Park", role: "Sponsor engineer, Halden Motorsport", date: "Dec 4, 2026" },
  { id: "research", name: "Research", where: "Additive Manufacturing Lab, undergraduate research",
    work: "Tested 40 printed lattice samples and found the infill that carries 30% more load",
    proof: ["compression-tests.csv", "lattice-poster.pdf"], signer: "Dr. Sora Kwan", role: "Principal investigator", date: "Apr 18, 2026" },
  { id: "club", name: "Clubs and competitions", where: "Robotics team, regional championship",
    work: "Designed the intake that scored 70% of the team's points at regionals",
    proof: ["intake-cad.step", "match-data.csv"], signer: "M. Diaz", role: "Team captain", date: "Mar 22, 2026" },
  { id: "internship", name: "Internships", where: "Northwind Aero, summer internship",
    work: "Cut the build pipeline from 22 to 9 minutes for 40 engineers",
    proof: ["pull-request-812", "before-after.png"], signer: "R. Okoro", role: "Staff engineer", date: "Aug 22, 2026" },
  { id: "job", name: "Jobs", where: "Riverside Energy, controls team",
    work: "Shipped the sensor dashboard three plant teams now run every shift",
    proof: ["dashboard-demo.mp4", "rollout-notes.pdf"], signer: "Kofi Osei", role: "Engineering manager", date: "Oct 9, 2026" },
];
