/* global Folder, Item, RollTable, foundry, game, ui */
import { GRID_TABLES, NAME_LISTS, parsePeopleTables } from "./b68-people-tables.js";
import { parseBlueFactions } from "./b68-blue-factions.js";
import { findImageBoxes } from "./pdf-text.js";

/**
 * Import content from the GM's own Blades '68 PDFs into the world:
 *  - Rulebook (blades68_v1.0.1_digital.pdf): the "People" roll tables.
 *  - The BLUE Files (b68_BLUEfiles_v1.2_digital.pdf): the "Freedom on Their
 *    Terms" factions, with their logo art.
 *
 * Nothing from the books ships with the system. The PDFs are read in the
 * browser; tables and items are made in this world only.
 */

const SYSTEM_ID = "blades68";
export const PEOPLE_FOLDER = "Blades '68 People";
export const BLUE_FACTION_FOLDER = "The BLUE Files Factions";
const FACTION_ART_SUBDIR = "factions";

/** Flag on each imported RollTable: which people table it is. */
export const PEOPLE_FLAG = "people";
/** Flag on each imported faction Item: a slug of its name. */
export const BLUE_FACTION_FLAG = "blueFaction";

export const PEOPLE_TABLES = [
  ...NAME_LISTS.map((l) => ({ key: l.key, name: `${l.label} Names` })),
  { key: "family", name: "Family Names" },
  { key: "hull", name: "Hull Designations" },
  ...GRID_TABLES.map((g) => ({ key: g.key, name: g.label })),
];

const slug = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

async function ensureFolder(name, type) {
  const existing = game.folders.find((f) => f.type === type && f.name === name);
  if (existing) return existing;
  return Folder.implementation.create({ name, type });
}

/** The imported world RollTable for a people key, if any. */
export function getPeopleTable(key) {
  return game.tables.find((t) => t.getFlag(SYSTEM_ID, PEOPLE_FLAG) === key) ?? null;
}

/**
 * Create or refresh the people RollTables from parsed data.
 * @param {Record<string, string[]>} data output of parsePeopleTables
 * @returns {Promise<RollTable[]>}
 */
export async function importPeopleTablesFromData(data) {
  const folder = await ensureFolder(PEOPLE_FOLDER, "RollTable");
  const tables = [];
  for (const def of PEOPLE_TABLES) {
    const entries = data[def.key];
    if (!Array.isArray(entries) || !entries.length) continue;
    const results = entries.map((value, i) => ({
      type: "text",
      name: value,
      description: value,
      weight: 1,
      range: [i + 1, i + 1],
      drawn: false,
    }));
    const tableData = {
      name: def.name,
      formula: `1d${entries.length}`,
      replacement: true,
      displayRoll: true,
      folder: folder.id,
      flags: { [SYSTEM_ID]: { [PEOPLE_FLAG]: def.key } },
    };
    let table = getPeopleTable(def.key);
    if (table) {
      await table.deleteEmbeddedDocuments(
        "TableResult",
        table.results.map((r) => r.id),
      );
      await table.update(tableData);
      await table.createEmbeddedDocuments("TableResult", results);
    } else {
      table = await RollTable.implementation.create({ ...tableData, results });
    }
    tables.push(table);
  }
  return tables;
}

function factionSystemData(faction) {
  const [goal1, goal2] = faction.clocks ?? [];
  return {
    tier: faction.tier,
    "hold.value": faction.hold === "S" ? 2 : 1,
    goal_1: goal1?.name ?? "",
    goal_1_clock_max: goal1?.max ?? 0,
    goal_2: goal2?.name ?? "",
    goal_2_clock_max: goal2?.max ?? 0,
    turf: faction.turf,
    notables: faction.notables,
    assets: faction.assets,
    quirks: faction.quirks,
    allies: faction.allies,
    enemies: faction.enemies,
    situation: faction.situation,
    prestige_ability: faction.prestige_ability,
    notes: faction.description,
  };
}

/** The imported world faction Item for a faction name, if any. */
export function getBlueFaction(name) {
  const key = slug(name);
  return game.items.find((i) => i.getFlag(SYSTEM_ID, BLUE_FACTION_FLAG) === key) ?? null;
}

/**
 * Create or refresh faction Items from parsed data.
 * @param {object[]} factions output of parseBlueFactions, each optionally with `img`
 * @returns {Promise<Item[]>}
 */
export async function importBlueFactionsFromData(factions) {
  const folder = await ensureFolder(BLUE_FACTION_FOLDER, "Item");
  const items = [];
  for (const faction of factions) {
    const system = foundry.utils.expandObject(factionSystemData(faction));
    const existing = getBlueFaction(faction.name);
    const update = { name: faction.name, folder: folder.id, system };
    if (faction.img) update.img = faction.img;
    if (existing) {
      await existing.update(update);
      items.push(existing);
    } else {
      items.push(
        await Item.implementation.create({
          ...update,
          type: "faction",
          img: faction.img ?? "icons/svg/city.svg",
          flags: { [SYSTEM_ID]: { [BLUE_FACTION_FLAG]: slug(faction.name) } },
        }),
      );
    }
  }
  return items;
}

async function extractFactionArt(pdfDoc, factions) {
  const { OPS } = await (await import("./pdf-loader.js")).getPdfJs();
  const { renderPdfRegion, uploadImageBlob } = await import("./card-image-extractor.js");
  for (const faction of factions) {
    try {
      const page = await pdfDoc.getPage(faction.page);
      const [box] = (await findImageBoxes(page, OPS)).sort(
        (a, b) => b.width * b.height - a.width * a.height,
      );
      if (!box) continue;
      const image = await renderPdfRegion(pdfDoc, faction.page, box);
      if (image.blob?.type !== "image/webp") continue;
      faction.img = await uploadImageBlob(
        image.blob,
        `${slug(faction.name)}.webp`,
        FACTION_ART_SUBDIR,
      );
    } catch (err) {
      console.warn(`${SYSTEM_ID} | No art for ${faction.name}`, err);
    }
  }
}

async function importRulebookPdf(file) {
  const { loadPdfDocument } = await import("./pdf-loader.js");
  const pdfDoc = await loadPdfDocument(file);
  const data = await parsePeopleTables(pdfDoc);
  if (!data) {
    ui.notifications.error("Could not find the People tables in that rulebook PDF.");
    return 0;
  }
  return (await importPeopleTablesFromData(data)).length;
}

async function importBlueFilesPdf(file) {
  const { loadPdfDocument } = await import("./pdf-loader.js");
  const pdfDoc = await loadPdfDocument(file);
  const factions = await parseBlueFactions(pdfDoc);
  if (!factions.length) {
    ui.notifications.error("Could not find the factions in that BLUE Files PDF.");
    return 0;
  }
  await extractFactionArt(pdfDoc, factions);
  return (await importBlueFactionsFromData(factions)).length;
}

/** Macro entry point: ask for the PDFs, import what was given. */
export async function importRulebook() {
  if (!game.user.isGM) {
    ui.notifications.warn("Only a GM can import the rulebook.");
    return;
  }
  const { openFormDialog } = await import("../lib/dialog-compat.js");
  const result = await openFormDialog({
    title: "Import Blades '68 Rulebook",
    content: `
      <form>
        <p>Select your own copies of the Blades '68 books. This system does not
        include the books or anything from them. The PDFs are read entirely in
        your browser. Either file may be left empty.</p>
        <div class="form-group">
          <label>Rulebook PDF (<code>blades68_v1.0.1_digital.pdf</code>)</label>
          <input type="file" name="rulebookFile" accept="application/pdf">
        </div>
        <div class="form-group">
          <label>The BLUE Files PDF (<code>b68_BLUEfiles_v1.2_digital.pdf</code>)</label>
          <input type="file" name="blueFile" accept="application/pdf">
        </div>
      </form>
    `,
    okLabel: "Import",
    cancelLabel: "Cancel",
  });
  if (!result) return;

  const usable = (file) => Boolean(file) && typeof file.arrayBuffer === "function" && file.size > 0;
  if (!usable(result.rulebookFile) && !usable(result.blueFile)) {
    ui.notifications.warn("No PDF was selected.");
    return;
  }

  const done = [];
  if (usable(result.rulebookFile)) {
    ui.notifications.info("Reading the rulebook...");
    try {
      const count = await importRulebookPdf(result.rulebookFile);
      if (count) done.push(`${count} tables in "${PEOPLE_FOLDER}"`);
    } catch (err) {
      console.error(err);
      ui.notifications.error(`Could not read the rulebook: ${err.message}`);
    }
  }
  if (usable(result.blueFile)) {
    ui.notifications.info("Reading The BLUE Files - rendering faction art can take a minute...");
    try {
      const count = await importBlueFilesPdf(result.blueFile);
      if (count) done.push(`${count} factions in "${BLUE_FACTION_FOLDER}"`);
    } catch (err) {
      console.error(err);
      ui.notifications.error(`Could not read The BLUE Files: ${err.message}`);
    }
  }
  if (done.length) ui.notifications.info(`Imported ${done.join(" and ")}.`);
}
