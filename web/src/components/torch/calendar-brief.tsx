"use client";
import { CalendarPlus } from "lucide-react";
import { calendarFile, calendarFileName } from "@/lib/events";

/** The interview as a calendar file, with the questions in the invite. Opens in Google, Outlook and Apple calendars. It's
 *  made in the browser, so what's in the brief goes nowhere until the person adds it. */
export function CalendarBrief({ id, title, text, at }: { id: string; title: string; text: string; at: string }) {
  const save = () => {
    const file = calendarFile({ id, title, description: text, link: window.location.href, starts_at: at, ends_at: new Date(new Date(at).getTime() + 45 * 60_000).toISOString(), format: "Online", location: "" }, Date.now());
    const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" })), a = Object.assign(document.createElement("a"), { href: url, download: calendarFileName(title) });
    a.click(); URL.revokeObjectURL(url);
  };
  return <button type="button" onClick={save} className="bench-s inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline"><CalendarPlus className="size-4" aria-hidden="true" />Add to calendar</button>;
}
