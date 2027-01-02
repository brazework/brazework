// The one-tap things in Torch's composer (components/copilot/composer.tsx). Each is something Torch
// really does with its tools (lib/copilot-agent.ts) and ends in a card the member confirms. An action
// with `finish` starts the sentence and waits for the member to add the rest; the others ask at once.
// Worded for who's asking: a student's work is verified by their club, someone who works asks a
// person who saw it. Pure, so the wording is unit-tested (tests/ember-actions.test.ts).
// BRA-65: a few that fit, not all eight. With work on the record, the ones that get it verified and use
// it; with nothing yet, the ones that start a record (asking to verify or for résumé bullets from an
// empty record could only fail).

export type EmberAction = { id: "log" | "post" | "github" | "sign" | "review" | "story" | "event" | "people"; label: string; text: string; finish?: string };

export function emberActions({ field, student, hasWork = true }: { field?: string | null; student: boolean; hasWork?: boolean }): EmberAction[] {
  const all = allActions(field, student);
  const pick = (ids: EmberAction["id"][]) => ids.map((id) => all.find((a) => a.id === id)!);
  return hasWork ? pick(["log", "sign", "review", "github", "story"]) : pick(["log", "github", "post", "people"]);
}

function allActions(field: string | null | undefined, student: boolean): EmberAction[] {
  const f = field?.trim();
  return [
    { id: "log", label: "Log what I did", text: "Today I ", finish: "Say what you finished, with a number if you have one. Torch turns it into a milestone for you to check." },
    { id: "post", label: "Write a post", text: "Turn these notes into a post: ", finish: "Paste your notes. Torch writes the post and shows it to you first." },
    { id: "github", label: "Add from GitHub", text: "Add my GitHub repo to my record: github.com/", finish: "Finish the address. Torch reads the README and drafts the project." },
    student
      ? { id: "sign", label: "Get it verified", text: "Help me get my latest milestone verified by my club." }
      : { id: "sign", label: "Get it verified", text: "Help me ask someone who saw my latest milestone to sign it." },
    // From the record itself (Torch's my_record): only work someone stood behind goes in.
    student
      ? { id: "review", label: "Résumé bullets", text: "Write résumé bullets from my verified work." }
      : { id: "review", label: "Prep my review", text: "Write my self-review for the last six months from my signed work." },
    { id: "story", label: "Tell my story", text: "Tell the story of my record so far, year by year." },
    { id: "event", label: "Find an event", text: "Find an event this week that fits me and RSVP me." },
    { id: "people", label: "Meet people", text: `Find someone in ${f || "my field"} worth meeting and draft an intro message.` },
  ];
}

/** The greeting on a new chat. */
export const emberGreeting = (first: string) => (first.trim() ? `Hi ${first.trim()}, what are we getting done?` : "What are we getting done?");
