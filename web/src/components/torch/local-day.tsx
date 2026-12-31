"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};
const show = (d: Date, timeZone?: string) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone });

/** The day it was where the reader is. The server only knows UTC, so an evening card said tomorrow. */
export function LocalDay({ at, day }: { at?: string; day?: string }) {
  const iso = at ?? (day ? `${day}T12:00:00Z` : "");
  const text = useSyncExternalStore(never, () => (iso ? show(new Date(iso)) : ""), () => (iso ? show(new Date(iso), "UTC") : ""));
  return iso ? <time dateTime={iso}>{text}</time> : null;
}
