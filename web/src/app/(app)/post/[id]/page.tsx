import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { Skeleton } from "@/components/app/page-ui";
import { PostView } from "./view";

export const metadata: Metadata = { title: "Post" };


// One post with its comments: /post/<id>. Notifications link here.
export default function PostPage({ params }: PageProps<"/post/[id]">) {
  return (
    <div className="mx-auto max-w-2xl xl:max-w-3xl">
      <LiveRefresh tables={["posts", "comments"]} />
      <Link href="/feed" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text max-md:-mt-2.5 max-md:mb-2.5 max-md:py-2.5"><ArrowLeft className="size-4" /> Home</Link>
      <Suspense fallback={<><Skeleton className="h-56" /><Skeleton className="mt-4 h-40" /></>}>
        <PostView params={params} />
      </Suspense>
    </div>
  );
}
