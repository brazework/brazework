// Messages you sent that are still on their way, for the chat threads (direct and group). Pure, and
// tested (tests/chat-pending.test.ts).

/**
 * Which messages you sent are still on their way. Each one remembers how many copies of the same text
 * from you were already in the thread when you sent it, and stays "Sending…" until one more arrives.
 * (Matching on the text alone hid a second "ok" the moment you'd ever said "ok" before.)
 */
export function stillSending<P extends { body: string; base: number }>(pending: P[], msgs: { sender_id: string; body: string }[], me: string): P[] {
  const have = new Map<string, number>();
  for (const m of msgs) if (m.sender_id === me) have.set(m.body, (have.get(m.body) ?? 0) + 1);
  return pending.filter((p) => (have.get(p.body) ?? 0) <= p.base);
}

/** How many copies of this text from you are in the thread or on their way: a new message's `base`. */
export function copiesOf(body: string, msgs: { sender_id: string; body: string }[], pending: { body: string }[], me: string): number {
  return msgs.filter((m) => m.sender_id === me && m.body === body).length + pending.filter((p) => p.body === body).length;
}
