"use client";
import "./home.css"; // the card looks the same wherever it's used
import { AnimatePresence, motion } from "motion/react";
import { reportThis } from "@/components/report/report-dialog";
import { ArrowRight, ArrowUp, BadgeCheck, Bookmark, Check, FolderGit2, Heart, Link2, Loader2, Lock, MessageSquare, Pencil, Trash2, Flag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { cardMark, markCard } from "@/lib/card-marks";
import { Avatar } from "@/components/ui";
import { POST_KINDS, cn, timeAgo, type Post, type PostProject } from "@/lib/forge";
import { MediaGrid } from "@/components/media/media-grid";
import { ProjectFiles, type ProjectFileItem } from "@/components/projects/project-files";
import { avatarSrc } from "@/lib/media";
import { addComment, deletePost } from "@/lib/posts";
import { EditPost } from "./edit-post";
import { SendPost } from "@/components/share/send-post";
import { MentionText } from "@/components/mentions/mention-text";
import { hashtagParts } from "@/lib/hashtags";
import { toggleLike, toggleSaved } from "./actions";
import { FollowButton } from "./follow-button";
import type { Look } from "./look";
import { Scrub } from "./scrub";
import { Stage } from "./stage";
import type { Take } from "./takes";
import { FeedComment } from "./feed-comment";

type Opt = { liked: boolean; saved: boolean };

// The thread fields arrive once step 53/54 have run (supabase/comment-threads.sql, feed-comment-threads.sql).
export type ReplyPreview = { id: string; author_id: string; author_first: string; author_last: string; body: string; created_at: string; parent_id?: string | null; edited_at?: string | null; like_count?: number; liked?: boolean; photo?: string | null };
// Links in a card don't prefetch: every one scrolling past cost a server render and a sign-in check;
// a feed is browsed, not clicked through in bulk (Linear FIX-77). A tap still opens it at once.
const KIND_DOT: Record<string, string> = { result: "bg-ok", question: "bg-amber-500", project: "bg-sky-500" };

// showFiles: the card draws what's attached (FIX-259); the project page draws an update's files itself.
// sheet: on a phone the card is a full-width sheet (Home's feed); elsewhere it stays a hairline-ruled row.
export function PostCard({ post, liked, own = false, index, project = null, reason = "", replies = [], viewer, showFiles = true, sheet = false, saved, follow = false, look = null, takes }: { /** Every time this project was shown, first to latest. */ takes?: Take[]; /** Whether you kept it; left out where the page doesn't know. */ saved?: boolean; /** Offer to follow them. */ follow?: boolean; /** What its project looks like, for a post with nothing attached. */ look?: Look | null; post: Post & { community_name?: string | null }; liked: boolean; own?: boolean; index: number; project?: PostProject | null; reason?: string; replies?: ReplyPreview[]; viewer?: { id: string; first: string; last: string; photo?: string | null }; showFiles?: boolean; sheet?: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [error, setError] = useState("");
  // What you did here this session survives the card scrolling out of the (virtualized) feed and back.
  const mark = cardMark(post.id);
  const [gone, setGoneState] = useState(Boolean(mark.gone));
  const setGone = (g: boolean) => { setGoneState(g); markCard(post.id, { gone: g }); };
  const [editing, setEditing] = useState(false);
  // Shown right after an edit, before the page's data refreshes.
  const [edited, setEditedState] = useState<{ body: string; tags: string[] } | null>(mark.edited ?? null);
  const setEdited = (e: { body: string; tags: string[] }) => { setEditedState(e); markCard(post.id, { edited: e }); };
  const body = edited?.body ?? post.body;
  // What's attached: from the page, or (right after Edit added some) fresh from the database.
  const [freshFiles, setFreshFiles] = useState<ProjectFileItem[] | null>(null);
  const files: ProjectFileItem[] = freshFiles ?? [
    ...(post.project_files ?? []).map((f) => ({ ...f, source: "project" as const })),
    ...(post.post_files ?? []).map((f) => ({ ...f, source: "post" as const })),
  ];
  const tags = edited?.tags ?? post.tags;
  const inline = new Set(hashtagParts(body).flatMap((p) => (typeof p === "string" ? [] : [p.tag])));
  const extraTags = tags.filter((t) => !inline.has(t));
  // Your like, held here (not re-fetched): the count is the server's, moved by your own change.
  const [opt, setOptState] = useState<Opt>({ liked: mark.liked ?? liked, saved: mark.saved ?? !!saved });
  const setOpt = (next: Partial<Opt>) => { setOptState((cur) => ({ ...cur, ...next })); markCard(post.id, next); };
  const likeCount = Math.max(0, post.like_count + Number(opt.liked) - Number(liked));
  const kind = POST_KINDS.find((k) => k.id === post.kind)?.label ?? "Update";
  const question = post.kind === "question";
  // Replies right in the feed: the latest two, plus yours as you post them.
  const [mine, setMineState] = useState<ReplyPreview[]>(mark.replies ?? []);
  const setMine = (f: (m: ReplyPreview[]) => ReplyPreview[]) => setMineState((m) => { const next = f(m); markCard(post.id, { replies: next }); return next; });
  const [replyOpen, setReplyOpen] = useState(false);
  // Replying to a comment (its thread and who), or to the post when null.
  const [replyTo, setReplyTo] = useState<{ parent: string; name: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  // Yours stay "pending" only until the server's copy arrives with the refreshed feed.
  const pending = mine.filter((m) => !replies.some((r) => r.author_id === m.author_id && r.body === m.body));
  const shown = [...replies, ...pending];
  const replyCount = post.comment_count + pending.length;
  const sendReply = async () => {
    const text = draft.trim();
    if (!text || sending || !viewer) return;
    setSending(true); setError("");
    const r = await addComment(post.id, text, replyTo?.parent).catch(() => ({ ok: false, message: "Couldn't send that. Check your connection." }));
    setSending(false);
    if (!r.ok) { setError(r.message); return; }
    setMine((m) => [...m, { id: `me-${Date.now()}`, author_id: viewer.id, author_first: viewer.first, author_last: viewer.last, photo: viewer.photo ?? null, body: text, created_at: new Date().toISOString(), parent_id: replyTo?.parent ?? null }]);
    setDraft("");
    setReplyTo(null);
  };

  // Shown at once; put back if the server says no.
  const act = (next: Partial<Opt>, fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      setError("");
      const before = opt;
      setOpt(next);
      const res = await fn().catch(() => ({ ok: false, message: "Couldn't save that. Check your connection." }));
      if (!res.ok) { setError(res.message); setOpt(before); }
    });

  // Likes celebrate: a burst around the heart, and a big heart when you double-click the post.
  const [burst, setBurst] = useState(0);
  const [bigHeart, setBigHeart] = useState(0);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const long = body.length > 420 || body.split("\n").length > 7;
  const like = (next: boolean) => {
    if (next) setBurst((n) => n + 1);
    act({ liked: next }, () => toggleLike(post.id, next));
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/post/${post.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Couldn't copy the link.");
    }
  };

  // Nothing to look at and not much to read: the words are the post, so they're set large.
  const seen = Boolean(post.media?.length || (showFiles && files.length));
  const says = !seen && !look && body.length < 170 && !body.includes("\n");
  // In the feed the work comes first and the words sit on glass over it, opening with the first thing they said.
  const lead = sheet && !says ? /^[^\n]{12,140}?[.!?](?=\s|$)/.exec(body)?.[0] ?? "" : "";
  const slides = sheet && takes && takes.length > 1 && post.media?.length === 1 && takes.some((t) => t.post === post.id) ? takes : null;
  const head = <>
      <header className="pc-top">
        <Link prefetch={false} href={`/u/${post.author_id}`} aria-hidden="true" tabIndex={-1} className="shrink-0 rounded-full"><Avatar first={post.author_first} last={post.author_last} size={44} src={avatarSrc(post.author)} /></Link>
        <div className="min-w-0">
          <Link prefetch={false} href={`/u/${post.author_id}`} className="-my-[3px] inline-block py-[3px] text-[0.9375rem] font-semibold tracking-[-0.01em] hover:underline">{post.author_first} {post.author_last}</Link>
          {/* Time and provenance first: on a phone the line truncates, and the headline is what can go. */}
          <div className="pc-meta truncate">
            <Link prefetch={false} suppressHydrationWarning href={`/post/${post.id}`} className="-my-1 inline-block min-w-6 py-1 hover:underline">{timeAgo(post.created_at)}</Link>
            {(edited || post.edited_at) && <span title={post.edited_at ? `Edited ${new Date(post.edited_at).toLocaleString()}` : "Edited just now"}> · Edited</span>}
            {post.via && <span title={post.via === "Torch" ? `Drafted with Torch and posted by ${post.author_first}` : `Posted for ${post.author_first} by ${post.via}, which they connected in Settings → Your tools`}> · {post.via === "Torch" ? "with Torch" : `via ${post.via}`}</span>}
            {post.community_name && <> · {post.community_name}</>}
            {post.author_headline && <> · {post.author_headline}</>}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {post.kind !== "update" && (
            <span className="pc-kind">
              <span className={cn("size-1.5 rounded-full", KIND_DOT[post.kind])} /> {kind}
              {question && replyCount === 0 && <span className="text-[var(--wait)]">· Unanswered</span>}
            </span>
          )}
          {(follow || mark.following) && !own && <FollowButton id={post.author_id} name={post.author_first} following={mark.following} onChange={(f) => markCard(post.id, { following: f })} />}
        </div>
      </header>
  </>;
  const words = <>
      {editing ? (
        <EditPost
          postId={post.id}
          body={body}
          tags={tags}
          projectId={post.project_id ?? null}
          canAttach={!!post.project_id || Array.isArray(post.post_files)}
          onFiles={(next) => setFreshFiles(next)}
          onCancel={() => setEditing(false)}
          onSaved={(next) => { setEdited(next); setEditing(false); }}
        />
      ) : body.trim() ? (
        <p className={cn("pc-says", long && !expanded && "line-clamp-6")} onClick={sheet ? (e) => { if (!(e.target as Element).closest("a,button") && !window.getSelection()?.toString()) router.push(`/post/${post.id}`, { scroll: false }); } : undefined}>{lead && <b className="sc-lead"><MentionText body={lead} mentions={post.mentions} tags={tags} project={project} /></b>}<MentionText body={lead ? body.slice(lead.length).trimStart() : body} mentions={post.mentions} tags={tags} project={project} /></p>
      ) : null}
      {!editing && long && <button type="button" onClick={() => setExpanded((v) => !v)} className="pc-more">{expanded ? "Show less" : "Show more"}</button>}
  </>;
  const tagLine = <>
      {/* Tags written inline are already coloured in the text; only the rest get a line of their own. */}
      {!editing && extraTags.length > 0 && (
        <p className="pc-tags">
          {extraTags.map((t) => <Link prefetch={false} key={t} href={`/feed?tag=${encodeURIComponent(t)}`} className="text-muted transition hover:text-text">#{t}</Link>)}
        </p>
      )}
  </>;
  const visual = <>
      {post.media && post.media.length > 0 && <div className="pc-media" data-one={post.media.length === 1 && post.media[0].type === "image" || undefined}>{slides ? <Scrub takes={slides} at={post.id} alt={project?.title ?? body.slice(0, 60)} /> : <MediaGrid media={post.media} alt={`Shared by ${post.author_first} ${post.author_last}`} />}</div>}
      {showFiles && files.length > 0 && <div className="pc-files"><ProjectFiles projectId={post.project_id ?? null} items={files} me={own ? post.author_id : viewer?.id ?? ""} ownerId={post.author_id} variant="update" /></div>}
      {!seen && look && !editing && <Stage look={look} alt={project?.title ?? body} />}
  </>;
  const acts = <>
      <footer className="pc-acts">
        <button onClick={() => like(!opt.liked)} aria-pressed={opt.liked} aria-label={`${opt.liked ? "Unlike" : "Like"}${likeCount > 0 ? `, ${likeCount}` : ""}`} className="tap inline-flex h-9 items-center gap-1.5 rounded-lg px-3 transition hover:bg-hover hover:text-text active:scale-90">
          <motion.span className="relative" animate={opt.liked ? { scale: [1, 1.35, 1] } : {}} transition={{ duration: 0.35 }}>
            {burst > 0 && <HeartBurst key={burst} />}
            <Heart className={cn("size-[18px] transition", opt.liked && "fill-[var(--accent)] text-accent")} />
          </motion.span>
          {likeCount > 0 && <RollingCount n={likeCount} className={cn(opt.liked && "text-accent")} />}
        </button>
        {viewer ? (
          <button type="button" onClick={() => { setReplyTo(null); setReplyOpen((v) => !v); requestAnimationFrame(() => replyRef.current?.focus()); }} aria-expanded={replyOpen} aria-label={`${question ? "Answer" : "Reply"} (${replyCount})`} className="tap inline-flex h-9 items-center gap-1.5 rounded-lg px-3 transition hover:bg-hover hover:text-text">
            <MessageSquare className="size-[18px]" /> {replyCount > 0 && <span className="tabular-nums">{replyCount}</span>}
            {question && <span className="font-medium text-text">Answer</span>}
          </button>
        ) : (
          <Link prefetch={false} href={`/post/${post.id}`} aria-label={`${replyCount} comments`} className="tap inline-flex h-9 items-center gap-1.5 rounded-lg px-3 transition hover:bg-hover hover:text-text">
            <MessageSquare className="size-[18px]" /> {replyCount > 0 && <span className="tabular-nums">{replyCount}</span>}
          </Link>
        )}
        <SendPost postId={post.id} />
        <button type="button" onClick={share} aria-label={copied ? "Link copied" : "Copy link"} className="tap inline-flex h-9 items-center gap-1.5 rounded-lg px-3 transition hover:bg-hover hover:text-text">
          {copied ? <Check className="size-[18px] text-ok" /> : <Link2 className="size-[18px]" />}
          <AnimatePresence>{copied && <motion.span initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="text-xs text-ok">Copied</motion.span>}</AnimatePresence>
        </button>
        <span className="ml-auto" aria-hidden="true" />
          {/* The less-used actions, quiet until you hover the post (always there on touch). */}
          {!editing && (
            <span className="flex items-center opacity-0 transition-opacity duration-200 group-focus-within/post:opacity-100 group-hover/post:opacity-100 [@media(hover:none)]:opacity-100">
              {own ? (
                <>
                  <QuietAction label="Edit post" icon={Pencil} onClick={() => setEditing(true)} />
                  <QuietAction label="Delete post" icon={Trash2} danger onClick={() => { if (confirm("Delete this post? Its likes and comments go too.")) start(async () => { const r = await deletePost(post.id); if (r.ok) setGone(true); else setError(r.message); }); }} />
                </>
              ) : (
                <QuietAction label="Report post" icon={Flag} onClick={() => reportThis({ kind: "post", id: post.id, label: "this post" })} />
              )}
            </span>
          )}
        {saved !== undefined && <button type="button" onClick={() => act({ saved: !opt.saved }, () => toggleSaved(post.id, !opt.saved))} aria-pressed={opt.saved} aria-label={opt.saved ? "Remove from saved" : "Save post"} className="tap inline-flex h-9 items-center rounded-lg px-3 transition hover:bg-hover hover:text-text active:scale-90"><Bookmark className={cn("size-[18px] transition", opt.saved && "fill-current text-text")} /></button>}
        {error && <span role="alert" className="ml-auto text-xs text-danger">{error}</span>}
      </footer>
      <AnimatePresence initial={false}>
      {(shown.length > 0 || replyOpen) && (
        <motion.div key="replies" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
        <div className="mt-2 space-y-2.5 border-t border-line pt-3">
          {replyCount > shown.length && <Link prefetch={false} scroll={false} href={`/post/${post.id}`} className="block text-xs font-medium text-muted hover:text-text max-md:-my-2.5 max-md:py-2.5">View all {replyCount} replies</Link>}
          {shown.map((c) => (
            <FeedComment key={c.id} postId={post.id} c={c} me={viewer?.id} postIsMine={own}
              onReply={viewer ? (r) => { setReplyTo({ parent: r.parent_id ?? r.id, name: r.author_first || "them" }); setReplyOpen(true); requestAnimationFrame(() => replyRef.current?.focus()); } : undefined} />
          ))}
          {replyOpen && viewer && (
            <form onSubmit={(e) => { e.preventDefault(); void sendReply(); }} className="flex items-end gap-2.5">
              <Avatar first={viewer.first} last={viewer.last} src={viewer.photo} size={28} className="mb-1.5" />
              <textarea
                ref={replyRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendReply(); } if (e.key === "Escape") setReplyTo(null); }}
                rows={1}
                maxLength={1000}
                aria-label={replyTo ? `Reply to ${replyTo.name}` : question ? "Write an answer" : "Write a reply"}
                placeholder={replyTo ? `Reply to ${replyTo.name}…` : question ? "Write an answer…" : "Write a reply…"}
                className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-line bg-surface px-3.5 py-2 text-sm outline-none focus:border-line-strong"
              />
              <button type="submit" disabled={!draft.trim() || sending} aria-label="Send reply" className="bg-accent-grad grid size-10 shrink-0 place-items-center rounded-full text-on-accent transition active:scale-90 disabled:opacity-40">
                {sending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
              </button>
            </form>
          )}
        </div>
        </motion.div>
      )}
      </AnimatePresence>
  </>;
  if (gone) return null;
  return (
    <motion.article
      initial={mark.seen ? false : { opacity: 0, y: 16 }}
      onAnimationComplete={() => markCard(post.id, { seen: true })}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.04, ease: [0.16, 1, 0.3, 1] }}
      className={cn("group/post relative", sheet ? "sc" : "pc feed-card pc-row")}
      data-kind={post.kind} data-says={says || undefined}
      onDoubleClick={(e) => {
        if ((e.target as Element).closest("a,button,video,input,textarea")) return;
        window.getSelection()?.removeAllRanges();
        setBigHeart((n) => n + 1);
        if (!opt.liked) like(true);
      }}
    >
      <AnimatePresence>
        {bigHeart > 0 && (
          <motion.span
            key={bigHeart}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.25, 1, 1.1], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.9, times: [0, 0.3, 0.6, 1] }}
            className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
            aria-hidden="true"
          >
            <Heart className="size-24 fill-[var(--accent)] text-accent drop-shadow-xl" />
          </motion.span>
        )}
      </AnimatePresence>
      {reason && <p className="post-reason mb-3 text-xs text-faint">{reason}</p>}
      {sheet ? <>
        {!editing && visual}
        <div className={cn("sc-card", seen || look ? "glass-over" : "pane")}>{head}{words}{project && <FromProject project={project} own={own} />}{acts}</div>
      </> : <>{head}{words}{tagLine}{visual}{project && <BuildStrip project={project} own={own} />}{acts}</>}
    </motion.article>
  );
}

// Six sparks that fly out of the heart when you like something.
function HeartBurst() {
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{ x: Math.cos(a) * 18, y: Math.sin(a) * 18, scale: 0, opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="bg-accent-grad absolute top-1/2 left-1/2 -mt-[3px] -ml-[3px] size-1.5 rounded-full"
          />
        );
      })}
    </span>
  );
}

// A small icon button for the less-used actions (edit, delete, report), shown in the post's header.
function QuietAction({ label, icon: Icon, onClick, danger = false }: { label: string; icon: typeof Heart; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn("tap grid size-8 place-items-center rounded-full text-faint transition hover:bg-hover active:scale-90", danger ? "hover:text-danger" : "hover:text-text")}>
      <Icon className="size-4" />
    </button>
  );
}

// The like count rolls to its new number instead of jumping.
function RollingCount({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex overflow-hidden tabular-nums", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={n} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>{n}</motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Which project it's from, and whether anyone has signed it. */
function FromProject({ project, own }: { project: PostProject; own: boolean }) {
  const v = project.verified ?? { n: 0, clubs: [] };
  return (
    <p className="sc-from"><Link prefetch={false} href={`/projects/${project.id}`}>{project.title}</Link>
      {v.n > 0 ? <span data-ok><BadgeCheck aria-hidden="true" /> {v.n === 1 ? "Signed" : `${v.n} signed results`}</span> : own && !project.private ? <Link prefetch={false} href={`/projects/${project.id}#proof`} className="sc-ask">Ask someone who saw it to sign it</Link> : null}</p>
  );
}

// Under the photos and video: the work itself. Which project, how far along, its club-verified proof,
// what it's built with and its headline specs; the author gets a nudge to have it verified.
function BuildStrip({ project, own }: { project: PostProject; own: boolean }) {
  const v = project.verified ?? { n: 0, clubs: [] };
  const tools = project.tools ?? [];
  const specs = project.specs ?? [];
  return (
    <div className="pc-proj">
      {/* The verified badge sits beside the title when there's room, and drops under it on a phone. */}
      <Link prefetch={false} href={`/projects/${project.id}`} className="group/proj flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-raised text-muted transition group-hover/proj:text-text"><FolderGit2 className="size-[18px]" /></span>
        <span className="min-w-[min(100%,14rem)] flex-1 basis-0">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className="truncate">{project.title}</span>
            {project.private && <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[10px] text-muted"><Lock className="size-3" /> Private</span>}
          </span>
          <span suppressHydrationWarning className="block text-xs text-faint">{project.status === "completed" ? `Completed${project.year ? ` ${project.year}` : ""}` : `In progress · updated ${timeAgo(project.updated_at)}`}</span>
        </span>
        {v.n > 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] px-2.5 py-1 text-xs font-medium text-ok" title={`Verified by ${v.clubs.join(", ")}`}>
            <BadgeCheck className="size-3.5" /> {v.n} verified{v.clubs[0] ? ` · ${v.clubs[0]}${v.clubs.length > 1 ? ` +${v.clubs.length - 1}` : ""}` : ""}
          </span>
        ) : (
          <ArrowRight className="size-4 shrink-0 text-faint transition group-hover/proj:translate-x-0.5 group-hover/proj:text-text" />
        )}
      </Link>
      {(tools.length > 0 || specs.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {specs.map((x) => <span key={x.label} className="inline-flex items-baseline gap-1 rounded-lg bg-surface px-2 py-1 text-xs"><span className="text-faint">{x.label}</span><span className="font-medium text-text">{x.value}</span></span>)}
          {tools.map((t) => <span key={t} className="rounded-lg border border-line px-2 py-1 font-mono text-[11px] text-muted">{t}</span>)}
        </div>
      )}
      {own && v.n === 0 && !project.private && (
        <Link prefetch={false} href={`/projects/${project.id}#proof`} className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5 text-xs font-medium text-text-2 transition hover:text-text">
          <BadgeCheck className="size-3.5 text-accent" /> Ask someone who saw it to sign it <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
