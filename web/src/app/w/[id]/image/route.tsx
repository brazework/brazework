import { cardArt } from "@/lib/card-art";
import { env } from "@/lib/env";

// The card as a tall picture with a code that opens it, for saving, printing or posting.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return cardArt(id, true, `${env.siteUrl.replace(/\/$/, "")}/w/${encodeURIComponent(id)}`);
}
