"use client";
import { useEffect } from "react";

// Liquid glass, the part CSS can't do by itself (liquid.css has the rest). One listener for the whole site: the card under the
// pointer learns where the pointer is, so its light follows; and the bars bend what passes behind their edges, where the
// browser can draw that (an SVG lens in backdrop-filter; Chrome and Edge). Everywhere else they are ordinary clear glass.
const LENSED = [".bw-bar", ".dock-field", ".glass-tabs"], EDGE = 22;

/** A picture of how far each point of a rounded slab bends the light: none in the middle, most at the rim. */
function lens(w: number, h: number, r: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); if (!g) return "";
  const im = g.createImageData(w, h), d = im.data; r = Math.min(r, w / 2, h / 2);
  const e = Math.min(EDGE, h / 2.2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r), qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r), ox = Math.max(qx, 0), oy = Math.max(qy, 0), far = Math.hypot(ox, oy);
    const inside = r - (far + Math.min(Math.max(qx, qy), 0)), k = Math.max(0, 1 - inside / e) ** 2;
    const nx = far ? ox / far : qx > qy ? 1 : 0, ny = far ? oy / far : qx > qy ? 0 : 1, i = (y * w + x) * 4;
    d[i] = 128 - Math.sign(x - w / 2) * nx * k * 127; d[i + 1] = 128 - Math.sign(y - h / 2) * ny * k * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}

export function Liquid() {
  useEffect(() => {
    let raf = 0, x = 0, y = 0, at: HTMLElement | null = null, was: EventTarget | null = null;
    const light = () => { raf = 0; if (!at) return; const q = at.getBoundingClientRect(); at.style.setProperty("--lx", `${Math.round(x - q.left)}px`); at.style.setProperty("--ly", `${Math.round(y - q.top)}px`); };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      // A card says it's glass with --lq (liquid.css), so no list of class names is kept here.
      let n = e.target instanceof Element ? (e.target as HTMLElement) : null; x = e.clientX; y = e.clientY;
      if (e.target !== was && !at?.contains(n)) { while (n && !(n instanceof HTMLElement && getComputedStyle(n).getPropertyValue("--lq-here").trim() === "1")) n = n.parentElement; if (n !== at) { at?.style.removeProperty("--lx"); at?.style.removeProperty("--ly"); at = n; } }
      was = e.target;
      if (at && !raf) raf = requestAnimationFrame(light);
    };
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm) addEventListener("pointermove", move, { passive: true });

    const ua = navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } };
    const bends = !!ua.userAgentData?.brands.some((b) => b.brand === "Chromium") && !matchMedia("(prefers-reduced-transparency: reduce)").matches;
    if (!bends) return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
    // The lens goes on by a rule in a stylesheet, never on the element, so the page React made is left as it is.
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), rules = document.createElement("style"), had = new Map<string, { el: Element; size: string; rule: string }>(); let n = 0, soon = 0, due = 0;
    svg.setAttribute("aria-hidden", "true"); svg.style.cssText = "position:absolute;width:0;height:0"; document.body.append(svg); document.head.append(rules);
    const attrs = (e: Element, a: Record<string, string>) => { for (const k in a) e.setAttribute(k, a[k]); return e; };
    const look = () => {
      let changed = false;
      for (const sel of LENSED) {
        const el = document.querySelector<HTMLElement>(sel), was = had.get(sel); if (!el) continue;
        const w = el.offsetWidth, h = el.offsetHeight, size = `${w}x${h}`; if (!w || !h) continue;
        if (was?.el !== el) { if (was) ro.unobserve(was.el); ro.observe(el); }
        if (was?.size === size) { was.el = el; continue; }
        const id = `lens-${++n}`, f = attrs(document.createElementNS(NS, "filter"), { id, x: "0", y: "0", width: `${w}`, height: `${h}`, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
        f.append(attrs(document.createElementNS(NS, "feImage"), { href: lens(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16), x: "0", y: "0", width: `${w}`, height: `${h}`, result: "m" }), attrs(document.createElementNS(NS, "feDisplacementMap"), { in: "SourceGraphic", in2: "m", scale: "46", xChannelSelector: "R", yChannelSelector: "G" }));
        svg.append(f); if (was) svg.querySelector(was.rule.match(/#[\w-]+/)![0])?.remove();
        had.set(sel, { el, size, rule: `${sel} { --lens: url(#${id}); }` }); changed = true;
      }
      if (changed) rules.textContent = [...had.values()].map((v) => v.rule).join("\n");
    };
    const ro = new ResizeObserver(() => { clearTimeout(soon); soon = window.setTimeout(look, 150); });
    // Bars come and go with pages, so look again when the page changes, at most a few times a second.
    const mo = new MutationObserver(() => { if (!due) due = window.setTimeout(() => { due = 0; look(); }, 300); });
    look(); mo.observe(document.body, { childList: true, subtree: true });
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect(); clearTimeout(due); clearTimeout(soon); svg.remove(); rules.remove(); };
  }, []);
  return null;
}
