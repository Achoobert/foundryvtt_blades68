import { getPageItems, groupLines, joinItems } from "./pdf-text.js";

/**
 * Parse the "Freedom on Their Terms" factions from The BLUE Files PDF
 * (b68_BLUEfiles_v1.2_digital.pdf, PDF p.197-204).
 *
 * Nothing from the book ships with the system; this reads the GM's own copy
 * in the browser at import time.
 */

export const BLUE_FACTION_PAGES = { first: 197, last: 204 };

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
const TIER_LINE = /^Tier\s+([IVX]+)\s*\((S|W)\)$/;
const FIELDS = {
  Turf: "turf",
  NPCs: "notables",
  Assets: "assets",
  Quirks: "quirks",
  Allies: "allies",
  Enemies: "enemies",
  Situation: "situation",
};
const FIELD_LINE = new RegExp(`^(${Object.keys(FIELDS).join("|")})\\b\\s*(.*)$`);

/** Running headers, page numbers and bylines are not faction text. */
function isNoise(line) {
  const t = line.text;
  return (
    (/^\d{1,3}$/.test(t) && line.y < 45) ||
    /^BY\s+[A-Z .'-]+$/.test(t) ||
    /^FACTIONS\s+BY\s+/.test(t)
  );
}

function appendText(base, more) {
  if (!base) return more;
  if (/-$/.test(base)) return base + more;
  return `${base} ${more}`;
}

/**
 * Clocks sit in a box between the blurb and "Turf": label text, then the
 * clock size as a bare number to its right. Two clocks can share a row.
 */
function parseClocks(lines) {
  const items = lines.flatMap((l) => l.items);
  const numbers = items.filter((i) => /^\d{1,2}$/.test(i.str.trim())).sort((a, b) => a.x - b.x);
  const clocks = [];
  let left = -Infinity;
  for (const number of numbers) {
    const label = items
      .filter((i) => !numbers.includes(i) && i.x < number.x && i.x >= left)
      .sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = new Map();
    for (const item of label) {
      const key = Math.round(item.y / 3);
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push(item);
    }
    const text = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, row]) => joinItems(row))
      .join(" ")
      .trim();
    if (text) clocks.push({ name: text, max: Number(number.str.trim()) });
    left = number.x + number.w;
  }
  return clocks;
}

/**
 * @returns {Promise<{ name: string, page: number, tier: number, hold: "S"|"W", description: string,
 *   clocks: { name: string, max: number }[], turf: string, notables: string, assets: string,
 *   quirks: string, allies: string, enemies: string, situation: string, prestige_ability: string }[]>}
 */
export async function parseBlueFactions(pdfDoc, { first, last } = BLUE_FACTION_PAGES) {
  const lines = [];
  for (let page = first; page <= Math.min(last, pdfDoc.numPages); page++) {
    const items = (await getPageItems(pdfDoc, page)).filter((i) => i.str.trim() !== "Life in 68");
    for (const line of groupLines(items)) {
      if (!isNoise(line)) lines.push(line);
    }
  }

  const factions = [];
  let faction = null;
  let mode = null; // "description" | "clocks" | field key | "prestige"
  let clockLines = [];
  let lastDescriptionY = null;
  let nameX = null;

  const finishClocks = () => {
    if (faction && clockLines.length) faction.clocks = parseClocks(clockLines);
    clockLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const tier = lines[i + 1]?.text.match(TIER_LINE);
    if (tier && lines[i + 1].page === line.page) {
      finishClocks();
      faction = {
        name: line.text.replace(/\s+BY\s+[A-Z .'-]+$/, ""),
        page: line.page,
        tier: ROMAN[tier[1]] ?? 0,
        hold: tier[2],
        description: "",
        clocks: [],
        turf: "",
        notables: "",
        assets: "",
        quirks: "",
        allies: "",
        enemies: "",
        situation: "",
        prestige_ability: "",
      };
      factions.push(faction);
      mode = "description";
      lastDescriptionY = lines[i + 1].y;
      nameX = line.x;
      i++;
      continue;
    }
    if (!faction) continue;

    const field = line.text.match(FIELD_LINE);
    if (field && line.x < 80) {
      if (mode === "clocks" || mode === "description") finishClocks();
      mode = FIELDS[field[1]];
      faction[mode] = appendText(faction[mode], field[2]);
      continue;
    }
    if (line.text === "Prestige Ability") {
      mode = "prestige";
      continue;
    }

    if (mode === "description") {
      // The blurb is flush with the name; the clock box below it is indented.
      const indented = Math.abs(line.x - nameX) > 4;
      if (indented || line.y < lastDescriptionY - 25 || /\s\d{1,2}$/.test(line.text)) {
        mode = "clocks";
        clockLines.push(line);
      } else {
        faction.description = appendText(faction.description, line.text);
        lastDescriptionY = line.y;
      }
    } else if (mode === "clocks") {
      clockLines.push(line);
    } else if (mode === "prestige") {
      faction.prestige_ability = appendText(faction.prestige_ability, line.text);
    } else if (mode) {
      faction[mode] = appendText(faction[mode], line.text);
    }
  }
  finishClocks();
  return factions;
}
