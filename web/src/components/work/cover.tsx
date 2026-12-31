import "./cover.css";

/** Work with no photo yet: a cover with its name and what happened, in the person's own words. Never a stand-in picture. */
export function WorkCover({ title, line = "", big = false, seed = title }: { /** What picks its colour, when the name is said elsewhere. */ seed?: string; title: string; line?: string; big?: boolean }) {
  // The same project keeps the same colour everywhere.
  const ink = [...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 4;
  return <span className="cv" data-ink={ink} data-big={big || undefined}>{title && <b>{title}</b>}{line && <span>{line}</span>}</span>;
}
