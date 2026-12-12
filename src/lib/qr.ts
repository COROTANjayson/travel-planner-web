import { toQR } from "toqr";

/** The dark modules of a QR code as one SVG path in module units, plus the grid size. */
export function qrPath(text: string) {
  const modules = toQR(text);
  const size = Math.round(Math.sqrt(modules.length));
  let d = "";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (modules[y * size + x]) d += `M${x} ${y}h1v1h-1z`;
  return { size, d };
}

const margin = 2;

/** Standalone SVG markup, for display and for saving the code as an image. */
export function qrSvg(text: string, ink = "#123c40") {
  const { size, d } = qrPath(text);
  const box = size + margin * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-margin} ${-margin} ${box} ${box}" shape-rendering="crispEdges"><rect x="${-margin}" y="${-margin}" width="${box}" height="${box}" fill="#fff"/><path d="${d}" fill="${ink}"/></svg>`;
}

/**
 * Renders the code to a PNG blob at least `pixels` square. Modules are drawn onto
 * the canvas directly in whole pixels: no SVG-as-image, which Firefox will not draw
 * without an explicit width and height, and no blurry edges.
 */
export function qrPng(text: string, pixels = 1024, ink = "#123c40") {
  const modules = toQR(text);
  const size = Math.round(Math.sqrt(modules.length));
  const cells = size + margin * 2;
  const scale = Math.ceil(pixels / cells);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = cells * scale;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("Canvas is unavailable."));
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = ink;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (modules[y * size + x])
        context.fillRect(
          (x + margin) * scale,
          (y + margin) * scale,
          scale,
          scale,
        );
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Export failed."))),
      "image/png",
    ),
  );
}
