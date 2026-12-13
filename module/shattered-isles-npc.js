/* global Actor, Folder, CONST, canvas, foundry, fromUuid, game, ui */

/**
 * Shattered Isles namer and random NPC maker.
 *
 * The namer macros in the shattered-isles-names-macro pack call into this.
 * With tokens selected they rename them. The Actor Namer with nothing
 * selected makes a new linked NPC actor instead, and the Random NPC macro
 * does the same with a random culture and gender.
 *
 * Once the GM has run "Import Blades '68 Rulebook", the world has the
 * Blades '68 People tables. Then Random NPC rolls '68 names, and every new NPC
 * gets '68 flavor (look, style, profession, trait, interest).
 */
import { getPeopleTable } from "./pdf-import/rulebook-import.js";

export const ROLLTABLE_PACK = "blades68.shattered-isles-names";
export const NPC_FOLDER_NAME = "Random Basic NPC";
const FOLDER_COLOR = "#75844c";
const NPC_IMG = "icons/svg/mystery-man.svg";

/** RollTable ids per culture, from yml_source/blades_in_the_dark/names/shattered-isles-names. */
export const CULTURES = {
  akoros: { male: "TgvfLmlGAHGR38KM", female: "T6U4gJAq1u8wIWWc", family: "kTB3iNfhMu9pVk6F" },
  "dagger-isles": {
    male: "IIGDPTDE3IYNVaSb",
    female: "7d5dH7eoKHC8bnbC",
    family: "1TYQKM7UOrcwYg9q",
  },
  iruvia: { male: "OeYbu1B1SBgR8koM", female: "e3eeFlZy4FzdYkav", family: "2cSUPoMMitjygBWh" },
  severos: { male: "RDOmnrqHVCXYand3", female: "5w1I9CV4jBceqxnj", family: "H451grtMnISRbakv" },
  skovlan: { male: "Yg5iOpzDnWsizlD2", female: "7gBIlPQoYEVzU7Z9", family: "GUpbQZbDMaSnErQD" },
  tycheros: { male: "IR145RFH9Sgel4Yu", female: "ssPSR1IXakk0mcFW", family: "P7zyLV5FtkmnoCIt" },
};

/** Same tables and labels as the NPC Flavor Assigner macro. */
export const FLAVOR_TABLES = [
  { label: "Trait", id: "GsJhPDxXSYxLMYas" },
  { label: "Interest", id: "qbqM7nVBF7MIEFhI" },
  { label: "Goal", id: "QHEkZ3G3uPa7TjVx" },
  { label: "Look", id: "1i1Xbu5tutUzalRC" },
  { label: "Method", id: "kJ6BeQz4pQ4zmY0J" },
];

/** Pseudo-culture for the imported Blades '68 People tables. */
export const B68_CULTURE = "blades68";
const B68_GIVEN = { male: "masculine", female: "feminine", ambiguous: "ambiguous" };
export const B68_FLAVOR_TABLES = [
  { label: "Look", key: "looks" },
  { label: "Style", key: "styles" },
  { label: "Profession", key: "professions" },
  { label: "Trait", key: "traits" },
  { label: "Interest", key: "interests" },
];

/** True when the '68 name tables have been imported into this world. */
export function hasB68Names() {
  return [...Object.values(B68_GIVEN), "family"].every((key) => getPeopleTable(key));
}

/** True when the '68 flavor tables have been imported into this world. */
export function hasB68Flavor() {
  return B68_FLAVOR_TABLES.every((t) => getPeopleTable(t.key));
}

export function tableUuid(tableId) {
  return `Compendium.${ROLLTABLE_PACK}.RollTable.${tableId}`;
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

async function drawFrom(table) {
  if (!table) return undefined;
  const result = await table.draw({ displayChat: false });
  const drawn = result.results[0];
  return drawn?.description || drawn?.name || "";
}

async function drawOne(tableId) {
  return drawFrom(await fromUuid(tableUuid(tableId)));
}

async function drawB68Name(gender) {
  const given = await drawFrom(getPeopleTable(B68_GIVEN[gender] ?? B68_GIVEN.male));
  if (given === undefined) {
    ui.notifications.error("Blades '68 People tables not found. Run Import Blades '68 Rulebook.");
    return null;
  }
  if (!given) return null;
  const family = await drawFrom(getPeopleTable("family"));
  return family ? `${given} ${family}` : given;
}

/**
 * @param {string} culture key of CULTURES, or B68_CULTURE
 * @param {"male"|"female"|"ambiguous"} gender
 * @returns {Promise<string|null>}
 */
export async function drawFullName(culture, gender) {
  if (culture === B68_CULTURE) return drawB68Name(gender);
  const tables = CULTURES[culture];
  if (!tables) {
    ui.notifications.error(`Unknown culture: ${culture}`);
    return null;
  }
  const given = await drawOne(gender === "female" ? tables.female : tables.male);
  if (given === undefined) {
    ui.notifications.error("Compendium table not found!");
    return null;
  }
  if (!given) return null;
  const family = await drawOne(tables.family);
  return family ? `${given} ${family}` : given;
}

/**
 * '68 tables when imported, else the Shattered Isles ones.
 * @returns {Promise<string>} "Look: ...\nStyle: ..."
 */
export async function drawFlavor() {
  const lines = [];
  if (hasB68Flavor()) {
    for (const field of B68_FLAVOR_TABLES) {
      const value = await drawFrom(getPeopleTable(field.key));
      if (value) lines.push(`${field.label}: ${value}`);
    }
    return lines.join("\n");
  }
  for (const field of FLAVOR_TABLES) {
    const value = await drawOne(field.id);
    if (value === undefined) {
      ui.notifications.error(`Compendium table not found: ${field.label}`);
      continue;
    }
    if (value) lines.push(`${field.label}: ${value}`);
  }
  return lines.join("\n");
}

export async function ensureNpcFolder() {
  const existing = game.folders.find((f) => f.type === "Actor" && f.name === NPC_FOLDER_NAME);
  if (existing) return existing;
  return Folder.implementation.create({
    name: NPC_FOLDER_NAME,
    type: "Actor",
    color: FOLDER_COLOR,
  });
}

async function placeToken(actor) {
  if (!canvas?.scene) return null;
  const center = canvas.stage.pivot;
  const point = canvas.grid.getSnappedPoint(
    { x: center.x, y: center.y },
    { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_VERTEX },
  );
  const tokenDoc = await actor.getTokenDocument({ x: point.x, y: point.y });
  const [token] = await canvas.scene.createEmbeddedDocuments("Token", [tokenDoc.toObject()]);
  return token ?? null;
}

/**
 * Make a linked NPC actor with a rolled name and flavor notes, in the
 * "Random Basic NPC" folder, and drop a token in the middle of the view.
 * @param {{culture: string, gender: "male"|"female", placeOnScene?: boolean, render?: boolean}} options
 * @returns {Promise<Actor|null>}
 */
export async function createBasicNpc({ culture, gender, placeOnScene = true, render = true }) {
  const name = await drawFullName(culture, gender);
  if (!name) return null;
  const notes = await drawFlavor();
  const folder = await ensureNpcFolder();

  const actor = await Actor.implementation.create({
    name,
    type: "npc",
    img: NPC_IMG,
    folder: folder.id,
    system: { notes },
    prototypeToken: {
      name,
      actorLink: true,
      disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE,
      texture: { src: NPC_IMG },
    },
  });
  if (!actor) return null;
  if (placeOnScene) await placeToken(actor);
  if (render) actor.sheet?.render(true);
  ui.notifications.info(`Created NPC ${name}.`);
  return actor;
}

/**
 * Imported '68 names if present, else random Shattered Isles culture
 * (even odds) and gender.
 * @param {object} [options] passed to createBasicNpc
 */
export async function createRandomNpc(options = {}) {
  if (hasB68Names()) {
    // Rulebook: 1-2 masculine, 3-4 feminine, 5-6 ambiguous.
    const gender = randomItem(["male", "female", "ambiguous"]);
    return createBasicNpc({ ...options, culture: B68_CULTURE, gender });
  }
  const culture = randomItem(Object.keys(CULTURES));
  const gender = randomItem(["male", "female"]);
  return createBasicNpc({ ...options, culture, gender });
}

/**
 * Rename the selected tokens. With target "actor" the actor and its
 * prototype token are renamed too.
 */
export async function renameSelected(culture, gender, target) {
  const tokens = canvas?.tokens?.controlled ?? [];
  if (!tokens.length) {
    ui.notifications.warn("No tokens were selected");
    return;
  }
  const tokenUpdates = [];
  const actorUpdates = [];
  for (const token of tokens) {
    const name = await drawFullName(culture, gender);
    if (!name) continue;
    tokenUpdates.push({ _id: token.id, name });
    if (target === "actor" && token.actor) {
      actorUpdates.push({ _id: token.actor.id, name, prototypeToken: { name } });
    }
  }
  if (actorUpdates.length) await Actor.implementation.updateDocuments(actorUpdates);
  if (tokenUpdates.length) await canvas.scene.updateEmbeddedDocuments("Token", tokenUpdates);
  const noun = target === "actor" ? "actor" : "token";
  ui.notifications.info(`Named ${tokenUpdates.length} ${noun}(s).`);
}

/**
 * Macro entry point. Actor target with no token selected makes a new NPC;
 * everything else renames the selected tokens.
 * @param {string} culture
 * @param {"male"|"female"} gender
 * @param {"token"|"actor"} target
 */
export async function applyRandomName(culture, gender, target) {
  if (target === "actor" && !canvas?.tokens?.controlled?.length) {
    return createBasicNpc({ culture, gender });
  }
  return renameSelected(culture, gender, target);
}

export const shatteredIslesNames = {
  CULTURES,
  FLAVOR_TABLES,
  B68_CULTURE,
  B68_FLAVOR_TABLES,
  hasB68Names,
  hasB68Flavor,
  NPC_FOLDER_NAME,
  drawFullName,
  drawFlavor,
  createBasicNpc,
  createRandomNpc,
  applyRandomName,
};
