"use client";
import { BadgeCheck, CalendarPlus, Link2, Search, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/forge";

const ENGINEER = [
  { href: "/work", label: "This week", icon: CalendarPlus },
  { href: "/work/record", label: "My record", icon: BadgeCheck },
  { href: "/work/share", label: "Share", icon: Link2 },
  { href: "/work/settings", label: "Settings", icon: Settings },
];
const COMPANY = [{ href: "/employers/search", label: "Find engineers", icon: Search }];

export function WorkNavLinks({ company }: { company: boolean }) {
  const path = usePathname();
  const row = (l: (typeof ENGINEER)[number]) => {
    const active = l.href === "/work" ? path === "/work" : path.startsWith(l.href);
    return (
      <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}
        className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition", active ? "bg-surface font-medium text-text shadow-sm" : "text-text-2 hover:bg-hover hover:text-text")}>
        <l.icon className="size-4" /> {l.label}
      </Link>
    );
  };
  return (
    <nav aria-label="Work record" className="flex flex-row flex-wrap gap-1 md:flex-col">
      {ENGINEER.map(row)}
      {company && <div className="mt-4 hidden px-2.5 pb-1 text-xs text-faint md:block">Hiring</div>}
      {company && COMPANY.map(row)}
    </nav>
  );
}
