/* global game */
import { requireSystemActive } from "../helpers.js";

// Made-up data shaped like the parser output; nothing from the books.
const PEOPLE = {
  masculine: ["Testo"],
  feminine: ["Testa"],
  ambiguous: ["Testy"],
  family: ["Quenchworth"],
  hull: ["Unit T-1", "Unit T-2"],
  looks: Array.from({ length: 36 }, (_, i) => `Look ${i + 1}`),
  styles: Array.from({ length: 36 }, (_, i) => `Style ${i + 1}`),
  professions: Array.from({ length: 36 }, (_, i) => `Job ${i + 1}`),
  traits: Array.from({ length: 36 }, (_, i) => `Trait ${i + 1}`),
  interests: Array.from({ length: 36 }, (_, i) => `Interest ${i + 1}`),
};

const FACTION = {
  name: "Quench Test Collective",
  page: 1,
  tier: 2,
  hold: "S",
  description: "A made-up faction for tests.",
  clocks: [
    { name: "Pass every test", max: 6 },
    { name: "Stay green", max: 8 },
  ],
  turf: "The test runner.",
  notables: "Mocha (boss, fast).",
  assets: "Assertions.",
  quirks: "Never flaky.",
  allies: "Chai.",
  enemies: "Timeouts.",
  situation: "Waiting on CI.",
  prestige_ability: "Green Run: all good.",
};

export default function register(quench) {
  quench.registerBatch(
    "blades68.rulebook-import",
    (context) => {
      const { describe, it, assert, before, after } = context;
      let api;
      let names;
      let createdTables = [];
      let createdItems = [];
      const createdActors = [];

      before(function () {
        requireSystemActive();
        api = game.blades.rulebook;
        names = game.blades.names;
      });

      after(async function () {
        for (const actor of createdActors) {
          await actor.sheet?.close();
          await actor.delete();
        }
        for (const item of createdItems) await item?.delete();
        for (const table of createdTables) await table?.delete();
        for (const [name, type] of [
          [api.PEOPLE_FOLDER, "RollTable"],
          [api.BLUE_FACTION_FOLDER, "Item"],
        ]) {
          const folder = game.folders.find((f) => f.type === type && f.name === name);
          if (folder && !folder.contents.length) await folder.delete();
        }
      });

      describe("Import Blades '68 Rulebook", function () {
        it("ships the import macro", async function () {
          const docs = await game.packs.get("blades68.blades68_macros").getDocuments();
          const macro = docs.find((d) => d.name === "Import Blades '68 Rulebook");
          assert.isOk(macro, "macro should be in blades68_macros");
          assert.include(macro.command, "game.blades.rulebook.importRulebook");
        });

        describe("People tables", function () {
          before(function () {
            // Never overwrite a world's real imported tables.
            if (api.PEOPLE_TABLES.some((t) => api.getPeopleTable(t.key))) this.skip();
          });

          it("creates one world RollTable per list, flagged, in the People folder", async function () {
            createdTables = await api.importPeopleTablesFromData(PEOPLE);
            assert.lengthOf(createdTables, api.PEOPLE_TABLES.length);
            const looks = api.getPeopleTable("looks");
            assert.isOk(looks);
            assert.equal(looks.folder?.name, api.PEOPLE_FOLDER);
            assert.equal(looks.formula, "1d36");
            assert.lengthOf(looks.results, 36);
            assert.equal(api.getPeopleTable("hull").formula, "1d2");
          });

          it("re-import refreshes the same tables instead of adding new ones", async function () {
            const before = game.tables.size;
            const changed = { ...PEOPLE, hull: ["Unit T-9"] };
            await api.importPeopleTablesFromData(changed);
            assert.equal(game.tables.size, before);
            const hull = api.getPeopleTable("hull");
            assert.lengthOf(hull.results, 1);
            assert.equal(hull.formula, "1d1");
          });

          it("Random NPC uses the '68 names and flavor once imported", async function () {
            assert.isTrue(names.hasB68Names());
            assert.isTrue(names.hasB68Flavor());
            const actor = await names.createRandomNpc({ render: false, placeOnScene: false });
            createdActors.push(actor);
            assert.match(actor.name, /^Test[oay] Quenchworth$/);
            assert.match(actor.system.notes, /Style: Style \d+/);
            assert.match(actor.system.notes, /Profession: Job \d+/);
          });

          it("Actor Namer keeps its culture names but gets '68 flavor", async function () {
            const actor = await names.createBasicNpc({
              culture: "akoros",
              gender: "male",
              render: false,
              placeOnScene: false,
            });
            createdActors.push(actor);
            assert.notInclude(actor.name, "Quenchworth");
            assert.match(actor.system.notes, /Look: Look \d+/);
          });
        });

        describe("BLUE Files factions", function () {
          it("creates a flagged faction item with its fields and clocks", async function () {
            createdItems = await api.importBlueFactionsFromData([FACTION]);
            const item = api.getBlueFaction(FACTION.name);
            assert.isOk(item);
            assert.equal(item.type, "faction");
            assert.equal(item.folder?.name, api.BLUE_FACTION_FOLDER);
            assert.equal(Number(item.system.tier), 2);
            assert.equal(Number(item.system.hold.value), 2, "(S) is Strong hold");
            assert.equal(item.system.goal_1, "Pass every test");
            assert.equal(item.system.goal_1_clock_max, 6);
            assert.equal(item.system.goal_2_clock_max, 8);
            assert.equal(item.system.notables, FACTION.notables);
            assert.equal(item.system.prestige_ability, FACTION.prestige_ability);
            assert.equal(item.system.notes, FACTION.description);
          });

          it("re-import updates the same item", async function () {
            const before = game.items.size;
            await api.importBlueFactionsFromData([{ ...FACTION, hold: "W", turf: "Elsewhere." }]);
            assert.equal(game.items.size, before);
            const item = api.getBlueFaction(FACTION.name);
            assert.equal(Number(item.system.hold.value), 1, "(W) is Weak hold");
            assert.equal(item.system.turf, "Elsewhere.");
          });
        });
      });
    },
    { displayName: "Blades '68 rulebook import" },
  );
}
