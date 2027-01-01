// "Log work", wherever it's pressed, leads to the one box you say it in: the Torch box above every page
// (components/ember/ask-bar.tsx), larger on Home. Links from elsewhere use LOG_HREF: Home opens with the box
// ready to type in.
export const LOG_HASH = "#log";
/** Torch's page, already on the next step it would offer. */
export const NEXT_HASH = "#next";
export const LOG_HREF = `/copilot${LOG_HASH}`;

/** Put the cursor in the box if this page has one. */
export function focusLogBox(): boolean {
  const box = [...document.querySelectorAll<HTMLElement>("#torch-box, #forge-search")].find((el) => el.offsetParent !== null);
  if (!box) return false;
  box.scrollIntoView({ block: "center" });
  box.focus();
  return true;
}

/** On Torch's page, logging work starts a conversation of its own (components/torch/chat/room.tsx answers this). */
export const HOME_LOG = "home:log";
/** Opens the box over the page; its detail can hand it words, files or a project. */
export const LOG_OPEN = "log:open";
export function openLogBox(go: (href: string) => void) {
  // Torch's page starts a new conversation for it; anywhere else the box opens over the page (components/work/log-anywhere.tsx).
  if (window.dispatchEvent(new Event(HOME_LOG, { cancelable: true })) && window.dispatchEvent(new CustomEvent(LOG_OPEN, { cancelable: true }))) go(LOG_HREF);
}
