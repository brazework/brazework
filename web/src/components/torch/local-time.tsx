"use client";
import { useSyncExternalStore } from "react";

const none = () => () => {};
/** A day and time in the reader's own time zone; nothing until the browser knows it. */
export function LocalTime({ at, timeOnly = false, dateOnly = false }: { at: string; /** Just the date, for something already done. */ dateOnly?: boolean; /** Just the clock time, when the day is already said. */ timeOnly?: boolean }) {
  const text = useSyncExternalStore(none, () => new Date(at).toLocaleString("en-US", dateOnly ? { month: "long", day: "numeric", year: "numeric" } : timeOnly ? { hour: "numeric", minute: "2-digit" } : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), () => "");
  return <time dateTime={at}>{text}</time>;
}
