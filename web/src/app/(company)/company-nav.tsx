"use client";
import { Briefcase, Building2, ClipboardCheck, LogOut, ReceiptText, Search, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/forge";
import { onPage } from "@/lib/nav-match";
import { rememberSide } from "@/lib/signup-path";

// The company's menu: a sidebar on a wide screen, a top bar and four tabs on a phone.
export function CompanyShell({ company, verified, interviews, checks, email }: { company: string | null; verified: boolean; interviews: boolean; checks: boolean; email: string }) {
  const path = usePathname();
  const on = (href: string) => (onPage(path, href) && !(href === "/org" && onPage(path, "/org/checks") && !interviews)) || (href === "/employers/roles" && onPage(path, "/employers/interviews"));
  const links = company
    ? [
        // Only what this company can use: interviews and cards once they're on, work checks until then.
        ...(interviews ? [{ href: "/employers/roles", label: "Interviews", icon: Briefcase }, { href: "/employers/receipts", label: "Cards sent to you", short: "Cards", icon: ReceiptText }]
          : checks ? [{ href: "/org/checks", label: "Work checks", short: "Checks", icon: ClipboardCheck }] : []),
        ...(verified ? [{ href: "/talent", label: "Find builders", short: "Find", icon: Search }] : []),
        { href: "/org", label: "Company page", short: "Company", icon: Building2 },
      ]
    : [];
  const home = !company ? "/feed" : interviews ? "/employers/roles" : "/org";
  return (
    <>
      <aside className="hidden border-r border-line md:sticky md:top-0 md:block md:h-dvh md:w-60 md:shrink-0">
        <nav aria-label="Company" className="flex h-full flex-col px-3 py-5">
          <div className="flex items-center justify-between px-2"><Link href={home} aria-label="Brazework"><Logo /></Link><ThemeToggle /></div>
          {company && <p className="mt-6 truncate px-2.5 text-[13px] text-muted">{company}</p>}
          <div className="mt-2 flex flex-col gap-0.5">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={on(l.href) ? "page" : undefined} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition", on(l.href) ? "nav-pill font-medium text-text" : "text-text-2 hover:bg-hover hover:text-text")}>
                <l.icon className="size-4 shrink-0" aria-hidden="true" />{l.label}
              </Link>
            ))}
          </div>
          <div className="mt-auto border-t border-line pt-3">
            <Link href="/feed" onClick={() => rememberSide("person")} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text-2 transition hover:bg-hover hover:text-text"><User className="size-4 shrink-0" aria-hidden="true" />Your own side</Link>
            {email && (
              <form action="/auth/signout" method="post" className="mt-1 flex items-center gap-2 px-2.5 py-1">
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted" title={email}>{email}</span>
                <button type="submit" aria-label="Sign out" title="Sign out" className="shrink-0 rounded-md p-1.5 text-muted transition hover:bg-hover hover:text-text"><LogOut className="size-4" /></button>
              </form>
            )}
          </div>
        </nav>
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-bg/85 px-4 pt-[calc(env(safe-area-inset-top)+0.6rem)] pb-2.5 backdrop-blur-md md:hidden">
        <Link href={home} aria-label="Brazework"><Logo /></Link>
        <Link href="/feed" onClick={() => rememberSide("person")} className="ml-auto rounded-lg px-2 py-1.5 text-[13px] text-text-2">Your own side</Link>
        <ThemeToggle />
      </header>
      {links.length > 0 && (
        <nav aria-label="Company pages" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-bg/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={on(l.href) ? "page" : undefined} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px]", on(l.href) ? "font-medium text-text" : "text-muted")}>
              <l.icon className="size-5" aria-hidden="true" />{l.short ?? l.label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
