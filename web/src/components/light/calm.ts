// When the fire, the sparks and the drifting light hold still: someone asked for less motion, or the computer has no graphics
// card to draw them with. There the processor would draw every frame, which took one to three cores a page and made the whole
// site slow (measured 2027-01-01). The pages look the same, only still. light.css and liquid.css read data-calm.
let soft: boolean | undefined;
/** No graphics card: the browser says so when it's asked for a drawing surface that must be fast. */
function slowToDraw(): boolean {
  if (soft !== undefined) return soft;
  const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
  soft = !gl;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  if (soft) document.documentElement.dataset.calm = "";
  return soft;
}
export const calm = (): boolean => slowToDraw() || matchMedia("(prefers-reduced-motion: reduce)").matches;
