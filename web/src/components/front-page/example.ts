// The one example the homepage follows from its first screen to the company's brief (Josh, 2027-01-01: no gearbox, real
// life, not NASA photos): a hand on someone's floor that copies a glove, and the loose wire that made two fingers twitch.
// The work, names and answers are made up, and the page says so. The photos are somebody's real build, credited with their
// licence wherever they show (public/front/CREDITS.txt); whoever took them isn't a member and signed nothing.
export const PHOTO = {
  href: "https://commons.wikimedia.org/wiki/File:%D0%A0%D0%BE%D0%B1%D0%BE%D1%82%D1%81%D0%BA%D0%B0_%D1%80%D0%B0%D0%BA%D0%B0_(1).jpg",
  by: "Photo: Луната1999, CC BY-SA 4.0",
  licence: "https://creativecommons.org/licenses/by-sa/4.0",
};
export const HAND = { src: "/front/glove-hand.jpg", alt: "A homemade black robot hand on a wooden floor, wired through a breadboard to a glove with sensors on every finger" };
export const WIRES = { src: "/front/glove-wires.jpg", alt: "An Arduino and a breadboard under a tangle of coloured wires on a wooden floor" };
export const WORK = "I built a hand that copies my glove. Two fingers twitched until I found one loose wire";
export const FILES = ["glove.ino", "all-five-fingers.mp4"] as const;
export const SIGNER = "Dana Ruiz";
export const ASKED = "How did you work out it was the wire and not the code?";
/** What the opening can show: something on a floor, and something in production (2027-01-01: most of what gets built has no photo). */
export const KINDS = [
  { id: "hand", label: "Robotics", work: WORK, files: FILES, signer: SIGNER, saw: "watched it move", asked: ASKED },
  { id: "platform", label: "Platform", work: "I cut our deploys from 40 minutes to 6. The slow part was a test cache nobody was using", files: ["pull request 412", "deploy-times.csv"], signer: "Ray Okoro", saw: "runs the team that ships on it", asked: "What broke the first time you turned the cache on?" },
] as const;
