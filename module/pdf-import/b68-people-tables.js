import { getPageItems, joinItems } from "./pdf-text.js";

/**
 * Parse the "People" tables from the Blades '68 rulebook PDF
 * (blades68_v1.0.1_digital.pdf, printed p.434-435, PDF p.444-445).
 *
 * Nothing from the book ships with the system; this reads the GM's own copy
 * in the browser at import time.
 */

export const PEOPLE_PAGE_HINT = 444;

export const NAME_LISTS = [
  { key: "masculine", label: "Masculine" },
  { key: "feminine", label: "Feminine" },
  { key: "ambiguous", label: "Ambiguous" },
];

export const GRID_TABLES = [
  { key: "looks", label: "Looks" },
  { key: "styles", label: "Styles" },
  { key: "professions", label: "Professions" },
  { key: "traits", label: "Traits" },
  { key: "interests", label: "Interests" },
];

const DIGIT = /^[1-6]$/;

/**
 * Split "A, B, Series 4-A “Courier,” C" on commas that are not inside quotes.
 * A comma just before a closing quote is the list separator (US style), so
 * the entry ends after the quote: "Series 4-A “Courier”".
 */
export function splitList(text) {
  const out = [];
  let current = "";
  let quoted = false;
  for (const ch of text) {
    if (ch === "“" || (ch === '"' && !quoted)) quoted = true;
    else if (ch === "”" || (ch === '"' && quoted)) {
      quoted = false;
      if (/,\s*$/.test(current)) {
        out.push(current.replace(/,\s*$/, "") + ch);
        current = "";
        continue;
      }
    }
    if (ch === "," && !quoted) {
      out.push(current);
      current = "";
    } else current += ch;
  }
  out.push(current);
  return out.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function hasPeopleHeadings(items) {
  const text = items.map((i) => i.str).join(" ");
  return /Masculine/.test(text) && /Family Names/.test(text) && /Looks/.test(text);
}

async function findPeoplePage(pdfDoc, hint) {
  const order = [hint];
  for (let p = 1; p <= pdfDoc.numPages; p++) if (p !== hint) order.push(p);
  for (const pageNumber of order) {
    if (pageNumber < 1 || pageNumber > pdfDoc.numPages) continue;
    const items = await getPageItems(pdfDoc, pageNumber);
    if (hasPeopleHeadings(items)) return { pageNumber, items };
  }
  return null;
}

/** Items between two y values (exclusive), top first. */
const between = (items, top, bottom) => items.filter((i) => i.y < top && i.y > bottom);

function columnText(items) {
  return [...items]
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((i) => i.str)
    .join(" ");
}

function parseNameLists(items) {
  const headings = NAME_LISTS.map((list) => {
    const item = items.find((i) => i.str.trim().endsWith(`: ${list.label}`));
    return item ? { ...list, y: item.y } : null;
  });
  const familyHeading = items.find((i) => i.str.trim() === "Family Names");
  const result = {};
  headings.forEach((heading, index) => {
    if (!heading) return;
    const next = headings[index + 1]?.y ?? familyHeading?.y ?? -Infinity;
    const lines = between(items, heading.y - 2, next + 2);
    result[heading.key] = splitList(
      columnText(lines.filter((i) => !/^\d$|^–$/.test(i.str.trim()))),
    );
  });
  return result;
}

function parseFamilyAndHull(items) {
  const family = items.find((i) => i.str.trim() === "Family Names");
  const hull = items.find((i) => i.str.trim() === "Hull Designations");
  const looks = items.find((i) => i.str.trim() === "Looks");
  if (!family || !looks) return {};
  const region = between(items, family.y + 3, looks.y + 5).filter(
    (i) => i !== family && i !== hull && i.y < family.y + 3,
  );
  const hullItems = hull ? region.filter((i) => i.x >= hull.x - 5) : [];
  const familyItems = region.filter((i) => !hullItems.includes(i));
  const columns = new Map();
  for (const item of familyItems) {
    const key = Math.round(item.x / 10);
    if (!columns.has(key)) columns.set(key, []);
    columns.get(key).push(item);
  }
  const familyText = [...columns.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, col]) => columnText(col))
    // A column may or may not end with a comma; splitList drops the empty entry.
    .join(", ");
  return {
    family: splitList(familyText),
    hull: splitList(columnText(hullItems)),
  };
}

/**
 * Parse a 6x6 grid under a heading. Returns 36 strings, row-major, so entry
 * (row r, column c) is index (r-1)*6 + (c-1), which is d66 order.
 */
export function parseGrid(items, label) {
  const heading = items.find((i) => i.str.trim() === label);
  if (!heading) return null;
  const colHeaders = items
    .filter((i) => DIGIT.test(i.str.trim()) && i.y < heading.y && i.y > heading.y - 30)
    .filter((i) => i.x > heading.x + 20)
    .sort((a, b) => a.x - b.x);
  if (colHeaders.length !== 6) return null;
  const headerY = colHeaders[0].y;
  const rowLabels = items
    .filter((i) => DIGIT.test(i.str.trim()) && Math.abs(i.x - heading.x) < 15 && i.y < headerY - 3)
    .sort((a, b) => b.y - a.y)
    .slice(0, 6);
  if (rowLabels.length !== 6) return null;
  const spacing = (rowLabels[0].y - rowLabels[5].y) / 5;
  const cells = [];
  rowLabels.forEach((row, r) => {
    const top = r === 0 ? headerY - 3 : (rowLabels[r - 1].y + row.y) / 2;
    const bottom = r === 5 ? row.y - spacing / 2 : (row.y + rowLabels[r + 1].y) / 2;
    const rowItems = between(items, top, bottom).filter(
      (i) => i.x > row.x + 8 && !(DIGIT.test(i.str.trim()) && Math.abs(i.x - row.x) < 5),
    );
    const byColumn = colHeaders.map(() => []);
    for (const item of rowItems) {
      const center = item.x + item.w / 2;
      let best = 0;
      colHeaders.forEach((h, c) => {
        if (Math.abs(h.x - center) < Math.abs(colHeaders[best].x - center)) best = c;
      });
      byColumn[best].push(item);
    }
    for (const col of byColumn) {
      const lines = new Map();
      for (const item of col) {
        const key = Math.round(item.y);
        if (!lines.has(key)) lines.set(key, []);
        lines.get(key).push(item);
      }
      cells.push(
        [...lines.entries()]
          .sort((a, b) => b[0] - a[0])
          .map(([, line]) => joinItems(line))
          .join(" ")
          .trim(),
      );
    }
  });
  return cells;
}

/**
 * @returns {Promise<{ pages: number[], masculine: string[], feminine: string[], ambiguous: string[],
 *   family: string[], hull: string[], looks: string[], styles: string[], professions: string[],
 *   traits: string[], interests: string[] } | null>}
 */
export async function parsePeopleTables(pdfDoc, { pageHint = PEOPLE_PAGE_HINT } = {}) {
  const found = await findPeoplePage(pdfDoc, pageHint);
  if (!found) return null;
  const pages = [found.pageNumber];
  let items = found.items;
  if (found.pageNumber < pdfDoc.numPages) {
    pages.push(found.pageNumber + 1);
    items = items.concat(
      (await getPageItems(pdfDoc, found.pageNumber + 1)).map((i) => ({ ...i, y: i.y - 10000 })),
    );
  }
  const result = { pages, ...parseNameLists(found.items), ...parseFamilyAndHull(found.items) };
  for (const grid of GRID_TABLES) result[grid.key] = parseGrid(items, grid.label);
  return result;
}
