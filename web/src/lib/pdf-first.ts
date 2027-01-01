"use client";
/** A PDF's first page as a picture, drawn here with pdf.js (the worker ships with the app). */
export async function firstPage(bytes: ArrayBuffer, width = 900): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerPort) pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
  try {
    const page = await doc.getPage(1), vp = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width }), canvas = document.createElement("canvas");
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { void doc.destroy(); }
}
