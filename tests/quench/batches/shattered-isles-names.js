import { requireSystemActive } from "../helpers.js";

const ROLLTABLE_PACK = "blades68.shattered-isles-names";
const MACRO_PACK = "blades68.shattered-isles-names-macro";
const EXPECTED_TABLE_COUNT = 26;
const EXPECTED_MACRO_COUNT = 27;

// Family-name tables roll 1d100; every other table rolls 1d36.
const tableSize = (table) => (table.name.endsWith("Family Name") ? 100 : 36);

const NAMER_CALL = /applyRandomName\("([\w-]+)", "(male|female)", "(actor|token)"\)/;
const NON_NAMERS = new Set([
  "Reset Token Name",
  "NPC Flavor Assigner: Trait/Interest/Goal/Look/Method",
  "Random NPC",
]);

export default function register(quench) {
  quench.registerBatch(
    "blades68.shattered-isles-names",
    (context) => {
      const { describe, it, assert, before } = context;

      let tables;
      let macros;

      describe("Shattered Isles Names", function () {
        before(async function () {
          requireSystemActive();
          const tablePack = game.packs.get(ROLLTABLE_PACK);
          assert.isOk(tablePack, `${ROLLTABLE_PACK} pack should exist`);
          tables = await tablePack.getDocuments();

          const macroPack = game.packs.get(MACRO_PACK);
          assert.isOk(macroPack, `${MACRO_PACK} pack should exist`);
          macros = await macroPack.getDocuments();
        });

        it(`ships ${EXPECTED_TABLE_COUNT} fully populated roll tables (1d100 family names, 1d36 the rest)`, function () {
          assert.lengthOf(
            tables,
            EXPECTED_TABLE_COUNT,
            `expected ${EXPECTED_TABLE_COUNT} tables, got ${tables.length}: ${tables.map((t) => t.name).join(", ")}`,
          );

          for (const table of tables) {
            const size = tableSize(table);
            assert.equal(table.formula, `1d${size}`, `${table.name} should roll 1d${size}`);
            assert.isTrue(table.replacement, `${table.name} should draw with replacement`);
            assert.lengthOf(table.results, size, `${table.name} should have ${size} results`);

            const seenNumbers = new Set();
            for (const result of table.results) {
              assert.equal(result.type, "text", `${table.name} result should be a text entry`);
              assert.isNotEmpty(result.text, `${table.name} result should not be blank`);
              assert.equal(
                result.weight,
                1,
                `${table.name} result "${result.text}" should have weight 1`,
              );
              const [low, high] = result.range;
              assert.equal(
                low,
                high,
                `${table.name} result "${result.text}" should be a single-number range`,
              );
              assert.isFalse(seenNumbers.has(low), `${table.name} should not repeat range ${low}`);
              seenNumbers.add(low);
            }
            assert.deepEqual(
              [...seenNumbers].sort((a, b) => a - b),
              Array.from({ length: size }, (_, i) => i + 1),
              `${table.name} should cover ranges 1-${size} with no gaps`,
            );
          }
        });

        it(`ships ${EXPECTED_MACRO_COUNT} macros (24 namers + reset + flavor + random NPC)`, function () {
          assert.lengthOf(
            macros,
            EXPECTED_MACRO_COUNT,
            `expected ${EXPECTED_MACRO_COUNT} macros, got ${macros.length}: ${macros.map((m) => m.name).join(", ")}`,
          );
          for (const macro of macros) {
            assert.equal(macro.type, "script", `${macro.name} should be a script macro`);
            assert.equal(macro.scope, "global", `${macro.name} should have global scope`);
            assert.isNotEmpty(macro.command, `${macro.name} should have a command`);
          }
        });

        it("every namer macro calls applyRandomName with a known culture", function () {
          const { CULTURES } = game.blades.names;
          const namers = macros.filter((m) => !NON_NAMERS.has(m.name));
          assert.lengthOf(namers, 24, "expected 24 actor/token namer macros");

          for (const macro of namers) {
            const match = macro.command.match(NAMER_CALL);
            assert.isOk(match, `${macro.name} should call game.blades.names.applyRandomName`);
            const [, culture, gender, target] = match;
            assert.property(CULTURES, culture, `${macro.name} uses unknown culture "${culture}"`);
            const kind = macro.name.startsWith("Actor Namer") ? "actor" : "token";
            assert.equal(target, kind, `${macro.name} should target ${kind}`);
            const label = gender === "female" ? "Female" : "Male";
            assert.include(macro.name, `: ${label} `, `${macro.name} should roll ${gender} names`);
          }
        });

        it("every table the namer API uses exists in the roll table pack", function () {
          const { CULTURES, FLAVOR_TABLES } = game.blades.names;
          const tableIds = new Set(tables.map((t) => t.id));
          const ids = [
            ...Object.values(CULTURES).flatMap((c) => [c.male, c.female, c.family]),
            ...FLAVOR_TABLES.map((f) => f.id),
          ];
          for (const id of ids) {
            assert.isTrue(tableIds.has(id), `RollTable "${id}" is missing from ${ROLLTABLE_PACK}`);
          }
        });

        it("reset-token-name macro carries no roll table references", function () {
          const reset = macros.find((m) => m.name === "Reset Token Name");
          assert.isOk(reset, "Reset Token Name macro should exist");
          assert.notInclude(reset.command, ROLLTABLE_PACK);
          assert.include(reset.command, "canvas.tokens.controlled");
        });
      });
    },
    { displayName: "Shattered Isles names & macros" },
  );
}
