import { cardArt } from "@/lib/card-art";

export const alt = "A piece of work on Brazework, and who signed it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CardPreview({ params }: { params: Promise<{ id: string }> }) { return cardArt((await params).id, false); }
