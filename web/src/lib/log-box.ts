// "Log work", wherever it's pressed, leads to the one box you say it in: the Torch box above every page
// (components/ember/ask-bar.tsx), or, for someone with no project yet, the first-build box that stands in
// for it on Home (app/(app)/feed/first-build.tsx). Links from elsewhere use LOG_HREF: Home opens with the
// box ready to type in.
export const LOG_HASH = "#log";
export const LOG_HREF = `/feed${LOG_HASH}`;

/** Put the cursor in the box if this page has one. */
export function focusLogBox(): boolean {
  const box = [...document.querySelectorAll<HTMLElement>("#first-build, #forge-search")].find((el) => el.offsetParent !== null);
  if (!box) return false;
  box.scrollIntoView({ block: "center" });
  box.focus();
  return true;
}

export function openLogBox(go: (href: string) => void) {
  if (!focusLogBox()) go(LOG_HREF);
}
