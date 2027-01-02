// When the fire, the sparks and the drifting light hold still: someone asked for less motion, or the computer has no graphics
// card to draw them with. There the processor would draw every frame, which took one to three cores a page and made the whole
// site slow (measured 2027-01-01). The pages look the same, only still, and the bars
// are solid instead of glass, because blurring what's behind them is drawn again on every scroll. liquid.css reads data-calm.
let soft: boolean | undefined;
/** No graphics card. Most browsers say so when asked for a surface that must be fast; some only name the software that draws. */
export function slowToDraw(): boolean {
  if (soft !== undefined) return soft;
  const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
  const who = gl?.getExtension("WEBGL_debug_renderer_info");
  soft = !gl || (!!who && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(who.UNMASKED_RENDERER_WEBGL))));
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  if (soft) document.documentElement.dataset.calm = "";
  return soft;
}
export const calm = (): boolean => slowToDraw() || matchMedia("(prefers-reduced-motion: reduce)").matches;
