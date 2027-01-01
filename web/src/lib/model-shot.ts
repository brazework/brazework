// A small picture of a 3D part, taken the first time its viewer draws it (components/projects/model-viewer.tsx) and kept
// on this device, so a row of work can show the part itself without downloading it again.
const key = (src: string) => `brazework-shot:${src.split("?")[0].split("/").slice(-3).join("/")}`;
export const readShot = (src: string): string => { try { return localStorage.getItem(key(src)) ?? ""; } catch { return ""; } };
export const keepShot = (src: string, picture: string) => { try { localStorage.setItem(key(src), picture); } catch { /* full, or a private window */ } };
