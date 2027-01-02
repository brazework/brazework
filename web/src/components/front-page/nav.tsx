"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";

// The landing page's bar (redesign 2026-12; the chapter rail at the side went on 2027-01-01). Every section stands on one
// ground (2026-12-29), so the bar keeps the theme's colours all the way down, and a line fills under it as you read.
const LINKS = [
  { href: "#openings", label: "Opportunities" },
  { href: "/companies", label: "For companies" },
  { href: "#torch", label: "Torch" },
  { href: "/pricing", label: "Pricing" },
];

export const CHAPTERS = [
  { id: "top", label: "Start" },
  { id: "openings", label: "Opportunities" },
  { id: "companies", label: "Hiring" },
  { id: "compare", label: "Why it counts" },
  { id: "builders", label: "Builders" },
  { id: "torch", label: "Torch" },
  { id: "kinds", label: "Any work" },
  { id: "hiring", label: "Companies" },
  { id: "for", label: "Who it's for" },
  { id: "faq", label: "Questions" },
  { id: "finale", label: "Begin" },
];

function useReading() {
  const [scrolled, setScrolled] = useState(false);
  const [here, setHere] = useState("top");
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      setScrolled(scrollY > 24);
      const line = innerHeight / 3;
      const now = CHAPTERS.map((c) => document.getElementById(c.id)).filter((el): el is HTMLElement => !!el).filter((el) => el.getBoundingClientRect().top <= line).pop();
      setHere(now?.id ?? "top");
      // The reading line under the bar (BRA-80): set on that element only.
      // On the root, a changing custom property restyles the whole page every frame, which was most of
      // the landing page's scroll cost on a phone.
      const max = document.documentElement.scrollHeight - innerHeight;
      const read = (max > 0 ? scrollY / max : 0).toFixed(4);
      for (const el of document.querySelectorAll<HTMLElement>(".bw-bar-read")) el.style.setProperty("--read", read);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
  }, []);
  return { scrolled, here };
}

// `home`: on the landing page the bar's first links jump within it; on the
// pages around it they lead back to it, and the page you're on is marked.
export function HomeNav({ home = true }: { home?: boolean }) {
  const { scrolled, here } = useReading();
  const path = usePathname();
  const links = LINKS.map((l) => (!home && l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l));
  const current = (href: string) => (home ? href === `#${here}` : href === path);
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  // The menu gets out of the way as soon as you go back to the page: a scroll, a touch outside it, or Escape.
  useEffect(() => {
    if (!open) return;
    const from = scrollY, shut = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && shut(), onScroll = () => { if (Math.abs(scrollY - from) > 12) shut(); }, onDown = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) shut(); };
    addEventListener("keydown", onKey); addEventListener("scroll", onScroll, { passive: true }); addEventListener("pointerdown", onDown);
    return () => { removeEventListener("keydown", onKey); removeEventListener("scroll", onScroll); removeEventListener("pointerdown", onDown); };
  }, [open]);
  return (
    <>
      <header data-home-nav className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-4">
        <nav ref={bar} aria-label="Main" data-float={scrolled || open || undefined} className="bw-bar relative flex w-full max-w-[78rem] flex-wrap items-center gap-x-2 rounded-[1.1rem] px-3 py-2 sm:px-4">
          <span aria-hidden="true" className="bw-bar-read" />
          <Link href="/" aria-label="Brazework home" className="rounded-lg px-1 py-1"><Logo /></Link>
          <ul className="ml-2 hidden items-center gap-0.5 min-[840px]:flex lg:ml-5">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} aria-current={current(l.href) ? (home ? "location" : "page") : undefined} className="bw-bar-link rounded-lg px-2 py-1.5 text-[max(13px,0.875rem)] whitespace-nowrap lg:px-3">{l.label}</a>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-1">
            <span className="hidden sm:contents"><ThemeToggle /></span>
            <a href="/login" className="bw-bar-link hidden rounded-lg px-3 py-1.5 text-[max(13px,0.875rem)] sm:inline-flex">Log in</a>
            <a href="/signup" className="bw-btn bw-btn-sm">Get started</a>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="bw-menu" aria-label={open ? "Close menu" : "Open menu"} className="bw-bar-link grid size-10 place-items-center rounded-lg min-[840px]:hidden">
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
          {open && (
            <ul id="bw-menu" className="bw-menu w-full pt-2 pb-1 min-[840px]:hidden">
              {[...links, { href: "/login", label: "Log in" }].map((l) => (
                <li key={l.href}><a href={l.href} onClick={() => setOpen(false)} className="bw-bar-link block rounded-xl px-2 py-3 text-[1rem]">{l.label}</a></li>
              ))}
              <li className="flex items-center justify-between px-2 py-2 text-[1rem]">Theme <ThemeToggle /></li>
            </ul>
          )}
        </nav>
      </header>
    </>
  );
}
