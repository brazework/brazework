"use client";
import { useSyncExternalStore } from "react";

const none = () => () => {};
/** A day and time in the reader's own time zone; nothing until the browser knows it. */
export function LocalTime({ at }: { at: string }) {
  const text = useSyncExternalStore(none, () => new Date(at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), () => "");
  return <time dateTime={at}>{text}</time>;
}
