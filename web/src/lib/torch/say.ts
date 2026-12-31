// What Torch says when it asks: first what it heard (or noticed), then the question. Saved as one turn with a blank line
// between, so the record reads as it was said; pages show the first part quietly over the second.

export const say = (heard: string, ask: string) => (heard ? `${heard}\n\n${ask}` : ask);

export function said(body: string): { heard: string; ask: string } {
  const at = body.indexOf("\n\n");
  return at < 0 ? { heard: "", ask: body } : { heard: body.slice(0, at), ask: body.slice(at + 2) };
}
