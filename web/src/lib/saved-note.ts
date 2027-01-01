// Settings keeps a change as you make it: this says so, with a way to take it back (settings-shell.tsx draws it).
export const SAVED = "settings:saved";
export type Saved = { text: string; undo?: () => void };
export const saidSaved = (text: string, undo?: () => void) => { window.dispatchEvent(new CustomEvent<Saved>(SAVED, { detail: { text, undo } })); };
