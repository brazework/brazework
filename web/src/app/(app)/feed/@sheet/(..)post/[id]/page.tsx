import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { PostView } from "../../../../post/[id]/view";
import { PostSheet } from "../../../post-sheet";

// A post opened from the feed: the same page, over it. A link to it, a reload or a new tab gives the page itself.
export default function OpenPost({ params }: { params: Promise<{ id: string }> }) {
  return <PostSheet><Suspense fallback={<><Skeleton className="h-72" /><Skeleton className="mt-4 h-40" /></>}><PostView params={params} /></Suspense></PostSheet>;
}
