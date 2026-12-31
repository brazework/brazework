// Home's feed, with room for a post opened over it (@sheet): the feed stays where you left it underneath.
export default function FeedLayout({ children, sheet }: { children: React.ReactNode; sheet: React.ReactNode }) {
  return <>{children}{sheet}</>;
}
