// Tests for the Blades '68 PDF parsers in module/pdf-import/.
//
// The fixtures below are made-up text laid out like the book pages; nothing
// from the books is in this repo. If you have the PDFs in the repo root
// (gitignored), the "real PDF" tests also run against them; otherwise they skip.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { splitList, parseGrid, parsePeopleTables } from "../module/pdf-import/b68-people-tables.js";
import { parseBlueFactions } from "../module/pdf-import/b68-blue-factions.js";
import { groupLines, joinItems } from "../module/pdf-import/pdf-text.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** A fake pdf.js document: pages of [str, x, y, w?] text items. */
function fakePdf(pages) {
  return {
    numPages: Math.max(...Object.keys(pages).map(Number)),
    async getPage(n) {
      const rows = pages[n] ?? [];
      return {
        async getTextContent() {
          return {
            items: rows.map(([str, x, y, w]) => ({
              str,
              transform: [1, 0, 0, 1, x, y],
              width: w ?? str.length * 4,
              height: 8,
            })),
          };
        },
      };
    },
  };
}

const item = (str, x, y, w) => ({ str, x, y, w: w ?? str.length * 4, h: 8, page: 1 });

test("splitList splits on commas outside quotes", () => {
  assert.deepEqual(splitList("Ada, Bo,  Cy"), ["Ada", "Bo", "Cy"]);
  assert.deepEqual(splitList("Unit 1, Model “Runner,” Crate B"), [
    "Unit 1",
    "Model “Runner”",
    "Crate B",
  ]);
  assert.deepEqual(splitList("Lone"), ["Lone"]);
});

test("joinItems only adds a space where there is a gap", () => {
  assert.equal(joinItems([item("smil", 10, 0, 16), item("e).", 26, 0, 8)]), "smile).");
  assert.equal(joinItems([item("Bo", 10, 0, 8), item("(lead,", 22, 0, 20)]), "Bo (lead,");
});

test("groupLines merges items within 2pt of each other", () => {
  const lines = groupLines([
    item("Turf", 66, 100),
    item("A place.", 103, 101),
    item("Next", 103, 90),
  ]);
  assert.deepEqual(
    lines.map((l) => l.text),
    ["Turf A place.", "Next"],
  );
});

test("parseGrid reads a 6x6 grid in row-major order, joining wrapped cells", () => {
  const cols = [80, 140, 200, 260, 320, 380];
  const rows = [160, 142, 124, 106, 88, 70];
  const items = [item("Hats", 36, 196)];
  cols.forEach((x, c) => items.push(item(String(c + 1), x, 178, 4)));
  rows.forEach((y, r) => {
    items.push(item(String(r + 1), 38, y, 4));
    cols.forEach((x, c) => {
      if (r === 3 && c === 3) {
        items.push(item("Two line", x - 16, y + 4, 32), item("cell", x - 8, y - 7, 16));
      } else {
        items.push(item(`H${r + 1}${c + 1}`, x - 6, y, 12));
      }
    });
  });
  const grid = parseGrid(items, "Hats");
  assert.equal(grid.length, 36);
  assert.equal(grid[0], "H11");
  assert.equal(grid[5], "H16");
  assert.equal(grid[6], "H21");
  assert.equal(grid[21], "Two line cell");
  assert.equal(grid[35], "H66");
});

test("parsePeopleTables finds the page by its headings and reads the name lists", async () => {
  const page = [
    ["People", 26, 591],
    ["1–2: Masculine", 36, 563],
    ["Abe, Bert,", 36, 544],
    ["Cal", 36, 533],
    ["3–4: Feminine", 36, 495],
    ["Dee, Eve", 36, 476],
    ["5–6: Ambiguous", 36, 427],
    ["Fox, Gil", 36, 408],
    ["Family Names", 31, 349],
    ["Hale, Ives,", 31, 333],
    ["Jost", 31, 323],
    ["Kerr, Lund", 127, 348],
    ["Hull Designations", 319, 349],
    ["Unit A, Unit B", 319, 333],
    ["Looks", 36, 197],
  ];
  const result = await parsePeopleTables(fakePdf({ 3: page }), { pageHint: 2 });
  assert.deepEqual(result.pages, [3]);
  assert.deepEqual(result.masculine, ["Abe", "Bert", "Cal"]);
  assert.deepEqual(result.feminine, ["Dee", "Eve"]);
  assert.deepEqual(result.ambiguous, ["Fox", "Gil"]);
  assert.deepEqual(result.family, ["Hale", "Ives", "Jost", "Kerr", "Lund"]);
  assert.deepEqual(result.hull, ["Unit A", "Unit B"]);
});

test("parseBlueFactions reads fields, clocks and a faction that spans pages", async () => {
  const pdf = fakePdf({
    1: [
      ["Intro heading", 61, 577],
      ["Life in 68", 421, 493],
      ["Red Herons BY SOME WRITER", 61, 480],
      ["Tier II (S)", 61, 456],
      ["Bird watchers with", 61, 439],
      ["a secret.", 61, 428],
      ["Watch the docks", 70, 355],
      ["6", 198, 353, 6],
      ["Turf", 66, 329, 16],
      ["The pier.", 103, 329],
      ["NPCs", 66, 306, 16],
      ["Ada (boss, calm).", 103, 307],
      ["Allies", 66, 211, 20],
      ["Gulls.", 103, 211],
      ["Situation", 66, 166, 32],
      ["They want the", 103, 167],
      ["187", 396, 30, 12],
    ],
    2: [
      ["harbor.", 103, 560],
      ["Prestige Ability", 71, 115],
      ["Wings: Fly once.", 71, 101],
      ["Blue Owls", 61, 382],
      ["Tier I (W)", 61, 358],
      ["Night birds.", 61, 341],
      ["Hoot", 70, 300],
      ["Sneak in", 230, 300],
      ["4", 198, 298, 4],
      ["8", 356, 298, 4],
      ["Turf", 66, 270, 16],
      ["A barn.", 103, 270],
    ],
  });
  const factions = await parseBlueFactions(pdf, { first: 1, last: 2 });
  assert.equal(factions.length, 2);
  const [herons, owls] = factions;
  assert.equal(herons.name, "Red Herons");
  assert.equal(herons.page, 1);
  assert.equal(herons.tier, 2);
  assert.equal(herons.hold, "S");
  assert.equal(herons.description, "Bird watchers with a secret.");
  assert.deepEqual(herons.clocks, [{ name: "Watch the docks", max: 6 }]);
  assert.equal(herons.turf, "The pier.");
  assert.equal(herons.notables, "Ada (boss, calm).");
  assert.equal(herons.allies, "Gulls.");
  assert.equal(herons.situation, "They want the harbor.");
  assert.equal(owls.name, "Blue Owls");
  assert.equal(owls.page, 2);
  assert.equal(owls.hold, "W");
  assert.deepEqual(owls.clocks, [
    { name: "Hoot", max: 4 },
    { name: "Sneak in", max: 8 },
  ]);
  assert.equal(owls.turf, "A barn.");
});

async function loadRealPdf(file) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) return null;
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return getDocument({ data: new Uint8Array(fs.readFileSync(full)), verbosity: 0 }).promise;
}

test("real rulebook PDF: People tables", async (t) => {
  const pdf = await loadRealPdf("blades68_v1.0.1_digital.pdf");
  if (!pdf) return t.skip("blades68_v1.0.1_digital.pdf not in repo root");
  const r = await parsePeopleTables(pdf);
  assert.deepEqual(r.pages, [444, 445]);
  assert.equal(r.masculine.length, 42);
  assert.equal(r.feminine.length, 39);
  assert.equal(r.ambiguous.length, 53);
  assert.equal(r.family.length, 77);
  assert.equal(r.hull.length, 10);
  for (const key of ["looks", "styles", "professions", "traits", "interests"]) {
    assert.equal(r[key]?.length, 36, `${key} should have 36 entries`);
    assert.ok(r[key].every(Boolean), `${key} should have no blank cells`);
  }
  assert.equal(r.looks[21], "Facial hair or long hair");
});

test("real BLUE Files PDF: factions", async (t) => {
  const pdf = await loadRealPdf("b68_BLUEfiles_v1.2_digital.pdf");
  if (!pdf) return t.skip("b68_BLUEfiles_v1.2_digital.pdf not in repo root");
  const factions = await parseBlueFactions(pdf);
  assert.equal(factions.length, 7);
  for (const f of factions) {
    assert.ok(f.tier >= 1, `${f.name} tier`);
    assert.ok(f.description, `${f.name} description`);
    assert.ok(f.clocks.length >= 1, `${f.name} clocks`);
    assert.ok(f.turf && f.notables && f.situation && f.prestige_ability, `${f.name} fields`);
    assert.doesNotMatch(f.name, /\bBY\b/, `${f.name} should not include the byline`);
  }
});
