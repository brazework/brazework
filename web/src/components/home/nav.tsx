"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/forge";

// The landing page's bar and its chapter rail (redesign 2026-12). The bar turns light text over the
// ink scenes (data-tone="ink") and dark over the paper ones, and the braid's colours fill under it as
// you read. The rail on wide screens marks each chapter of the page; the one you're in is lit.
const LINKS = [
  { href: "#build", label: "The work" },
  { href: "#how", label: "How it works" },
  { href: "/companies", label: "For companies" },
  { href: "/pricing", label: "Pricing" },
];

export const CHAPTERS = [
  { id: "top", label: "Start" },
  { id: "what", label: "What it is" },
  { id: "build", label: "Build it" }, { id: "how", label: "Prove it" }, { id: "work", label: "Own it" },
  { id: "torch", label: "Torch" },
  { id: "for", label: "Who it's for" },
  { id: "compare", label: "Why it counts" },
  { id: "faq", label: "Questions" },
  { id: "start", label: "Begin" },
];

function useReading() {
  const [ink, setInk] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [here, setHere] = useState("top");
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const y = 36;
      setScrolled(scrollY > 24);
      setInk([...document.querySelectorAll<HTMLElement>("main [data-tone=ink], footer[data-tone=ink]")].some((el) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
      const line = innerHeight / 3;
      const now = CHAPTERS.map((c) => document.getElementById(c.id)).filter((el): el is HTMLElement => !!el).filter((el) => el.getBoundingClientRect().top <= line).pop();
      setHere(now?.id ?? "top");
      // The reading line under the bar and the rail's fill (BRA-80): set on those two elements only.
      // On the root, a changing custom property restyles the whole page every frame, which was most of
      // the landing page's scroll cost on a phone.
      const max = document.documentElement.scrollHeight - innerHeight;
      const read = (max > 0 ? scrollY / max : 0).toFixed(4);
      for (const el of document.querySelectorAll<HTMLElement>(".bw-bar-read, .bw-rail-fill")) el.style.setProperty("--read", read);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
  }, []);
  // The notch strip and Safari's bar follow the tone under the bar (theme-chrome.tsx, BRA-80). Only when
  // it changes, and cleared when the page goes.
  useEffect(() => {
    const d = document.documentElement;
    if (ink) d.dataset.chrome = "ink"; else delete d.dataset.chrome;
  }, [ink]);
  useEffect(() => () => { delete document.documentElement.dataset.chrome; }, []);
  return { ink, scrolled, here };
}

// `home`: on the landing page the bar's first links jump within it and the chapter rail shows; on the
// pages around it they lead back to it, and the page you're on is marked.
export function HomeNav({ home = true }: { home?: boolean }) {
  const { ink, scrolled, here } = useReading();
  const path = usePathname();
  const links = LINKS.map((l) => (!home && l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l));
  const current = (href: string) => (home ? href === `#${here}` : href === path);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <header data-home-nav className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-4">
        <nav aria-label="Main" data-tone={ink && !open ? "ink" : "paper"} data-float={scrolled || open || undefined} className="bw-bar relative flex w-full max-w-6xl flex-wrap items-center gap-x-2 rounded-[1.1rem] px-3 py-2 sm:px-4">
          <span aria-hidden="true" className="bw-bar-read" />
          <Link href="/" aria-label="Brazework home" className="rounded-lg px-1 py-1"><Logo /></Link>
          <ul className="ml-2 hidden items-center gap-0.5 min-[840px]:flex lg:ml-5">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} aria-current={current(l.href) ? (home ? "location" : "page") : undefined} className="bw-bar-link rounded-lg px-2 py-1.5 text-[14px] whitespace-nowrap lg:px-3">{l.label}</a>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-1">
            <span className="hidden sm:contents"><ThemeToggle /></span>
            <a href="/login" className="bw-bar-link hidden rounded-lg px-3 py-1.5 text-[14px] sm:inline-flex">Log in</a>
            <a href="/signup" className="bw-btn bw-btn-sm">Get started</a>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="bw-menu" aria-label={open ? "Close menu" : "Open menu"} className="bw-bar-link grid size-10 place-items-center rounded-lg min-[840px]:hidden">
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
          {open && (
            <ul id="bw-menu" className="bw-menu w-full pt-2 pb-1 min-[840px]:hidden">
              {[...links, { href: "/for/students", label: "For students" }, { href: "/for/professionals", label: "For professionals" }, { href: "/for/clubs", label: "For clubs" }, { href: "/login", label: "Log in" }].map((l) => (
                <li key={l.href}><a href={l.href} onClick={() => setOpen(false)} className="bw-bar-link block rounded-xl px-2 py-3 text-[16px]">{l.label}</a></li>
              ))}
              <li className="flex items-center justify-between px-2 py-2 text-[16px]">Theme <ThemeToggle /></li>
            </ul>
          )}
        </nav>
      </header>
      {home && <Rail here={here} ink={ink} />}
    </>
  );
}

function Rail({ here, ink }: { here: string; ink: boolean }) {
  const at = Math.max(0, CHAPTERS.findIndex((c) => c.id === here));
  return (
    <nav aria-label="Chapters" data-tone={ink ? "ink" : "paper"} className="bw-rail fixed top-1/2 left-5 z-40 hidden -translate-y-1/2 2xl:block">
      <span aria-hidden="true" className="bw-rail-track"><span className="bw-rail-fill" /></span>
      <ol className="relative flex flex-col gap-5">
        {CHAPTERS.map((c, i) => (
          <li key={c.id}>
            <a href={`#${c.id}`} aria-current={i === at ? "location" : undefined} data-past={i < at || undefined} className={cn("bw-rail-mark group flex items-center gap-3")}>
              <span aria-hidden="true" className="bw-rail-dot" />
              <span className="bw-rail-label text-[13px]">{c.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
