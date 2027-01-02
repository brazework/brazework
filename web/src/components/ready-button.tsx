"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The button of a form whose server action comes back to the same page. Pressed before the page's scripts arrive, the browser sends the
 *  form itself and the page that comes back is blank (2027-01-02), so it waits, disabled, for the moment it takes them to. */
export function ReadyButton(props: React.ComponentProps<"button">) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  return <button {...props} disabled={!ready || props.disabled} />;
}
