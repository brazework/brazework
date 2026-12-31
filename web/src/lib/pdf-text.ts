"use client";
/** The words of a PDF (a résumé, a LinkedIn profile saved as PDF), read here with pdf.js: up to the first six pages. */
export async function pdfText(bytes: ArrayBuffer, pages = 6): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerPort) pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
  try {
    const out: string[] = [];
    for (let i = 1; i <= Math.min(pages, doc.numPages); i++) {
      const page = await doc.getPage(i), c = await page.getTextContent();
      let line = "", lastY: number | null = null;
      for (const it of c.items) {
        if (!("str" in it)) continue;
        const y = it.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line.trim()); line = ""; }
        line += it.str + (it.hasEOL ? "\n" : " "); lastY = y;
      }
      out.push(line.trim());
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  } finally { void doc.destroy(); }
}
