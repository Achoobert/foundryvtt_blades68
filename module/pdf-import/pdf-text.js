/**
 * Small helpers over pdf.js text and operator lists. Pure: they only use the
 * pdfDoc / page objects pdf.js hands back, so they run in the browser and in
 * Node (scripts/test-rulebook-parser.mjs).
 */

const SAME_LINE_TOLERANCE = 2;
const WORD_GAP = 1;

/**
 * Text items on a page as { str, x, y, w, h }, PDF user space (y up).
 * Blank items are dropped.
 */
export async function getPageItems(pdfDoc, pageNumber) {
  const page = await pdfDoc.getPage(pageNumber);
  const content = await page.getTextContent();
  return content.items
    .filter((item) => item.str && item.str.trim())
    .map((item) => ({
      str: item.str,
      x: item.transform[4],
      y: item.transform[5],
      w: item.width,
      h: item.height,
      page: pageNumber,
    }));
}

/** Join items left to right, adding a space only where pdf.js left a gap. */
export function joinItems(items) {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  let text = "";
  let end = null;
  for (const item of sorted) {
    if (
      end !== null &&
      item.x - end > WORD_GAP &&
      !text.endsWith(" ") &&
      !item.str.startsWith(" ")
    ) {
      text += " ";
    }
    text += item.str;
    end = item.x + item.w;
  }
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Group items into lines, top of the page first.
 * @returns {{ y: number, x: number, text: string, items: object[], page: number }[]}
 */
export function groupLines(items) {
  const lines = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= SAME_LINE_TOLERANCE);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item], page: item.page });
  }
  for (const line of lines) {
    line.x = Math.min(...line.items.map((i) => i.x));
    line.text = joinItems(line.items);
  }
  return lines.sort((a, b) => b.y - a.y);
}

function multiply(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/**
 * Bounding boxes of the raster images drawn on a page, PDF user space.
 * Tracks the transform matrix through save/restore/transform and form
 * XObjects; an image paints into the unit square of the current matrix.
 * @param {object} page pdf.js PDFPageProxy
 * @param {object} OPS pdf.js OPS enum
 * @returns {Promise<{ x0: number, y0: number, x1: number, y1: number, width: number, height: number }[]>}
 */
export async function findImageBoxes(page, OPS) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const stack = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  const boxes = [];
  const toArray = (m) => Array.from({ length: 6 }, (_, i) => Number(m[i]));
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.transform) ctm = multiply(ctm, args);
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(ctm);
      if (args?.[0]) ctm = multiply(ctm, toArray(args[0]));
    } else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const corners = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].map(([u, v]) => [ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]]);
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      const box = {
        x0: Math.min(...xs),
        y0: Math.min(...ys),
        x1: Math.max(...xs),
        y1: Math.max(...ys),
      };
      box.width = box.x1 - box.x0;
      box.height = box.y1 - box.y0;
      boxes.push(box);
    }
  }
  return boxes;
}
