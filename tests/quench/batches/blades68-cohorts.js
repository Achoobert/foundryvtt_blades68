/* global game, foundry, Item */
import { createdDocsTracker, requireSystemActive } from "../helpers.js";
import { applyB68CohortLabels } from "/systems/blades68/module/blades68-cohort.js";

const B68_EDGES = ["Fearsome", "Independent", "Loyal", "Resourceful", "Tenacious", "Vigilant"];
const B68_FLAWS = [
  "Clumsy",
  "Hedonistic",
  "Panicky",
  "Principled",
  "Ruthless",
  "Superstitious",
  "Mutinous",
];

/** Run `fn` with Blades68Mode temporarily set to `mode`. */
async function withMode(mode, fn) {
  const priorMode = game.settings.get("blades68", "Blades68Mode");
  await game.settings.set("blades68", "Blades68Mode", mode);
  try {
    return await fn();
  } finally {
    await game.settings.set("blades68", "Blades68Mode", priorMode);
  }
}

export default function register(quench) {
  quench.registerBatch(
    "blades68.cohorts",
    (context) => {
      const { describe, it, assert, after } = context;
      const docs = createdDocsTracker();
      after(() => docs.cleanup());

      describe("Blades '68 cohort labels", function () {
        it("renames BitD gang types to Blades '68 gang types", function () {
          requireSystemActive();
          const i18n = { translations: foundry.utils.deepClone(game.i18n.translations) };
          applyB68CohortLabels(i18n);
          const get = (key) => foundry.utils.getProperty(i18n.translations, key);
          assert.equal(get("BITD.GangTypeAdepts"), "Eggheads");
          assert.equal(get("BITD.GangTypeRooks"), "Hustlers");
          assert.equal(get("BITD.GangTypeRovers"), "Runners");
          assert.equal(get("BITD.GangTypeSkulks"), "Infiltrators");
          assert.equal(get("BITD.GangTypeThugs"), "Muscle");
          assert.equal(
            get("BITD.GangTypeAdeptsDescription"),
            "Scholars, scientists, and tinkerers.",
          );
        });

        it("matches the live gang labels to the current mode", function () {
          requireSystemActive();
          const b68 = game.settings.get("blades68", "Blades68Mode") === "blades68";
          assert.equal(game.i18n.localize("BITD.GangTypeAdepts"), b68 ? "Eggheads" : "Adepts");
        });
      });

      describe("Blades '68 cohort edges and flaws", function () {
        it("uses the p.94 edges and flaws in blades68 mode", async function () {
          requireSystemActive();
          await withMode("blades68", async () => {
            const item = docs.track(await Item.create({ name: "Q B68 Cohort", type: "cohort" }));
            item.prepareData();
            assert.sameMembers(Object.keys(item.system.edges_list), B68_EDGES);
            assert.sameMembers(Object.keys(item.system.flaws_list), B68_FLAWS);
            for (const key of B68_FLAWS) {
              assert.isString(game.i18n.localize(item.system.flaws_list[key].description));
              assert.notEqual(
                game.i18n.localize(item.system.flaws_list[key].label),
                item.system.flaws_list[key].label,
                `${key} label should be translated`,
              );
            }
          });
        });

        it("keeps a new B68 pick and an old BitD pick", async function () {
          requireSystemActive();
          await withMode("blades68", async () => {
            const item = docs.track(await Item.create({ name: "Q Legacy Cohort", type: "cohort" }));
            await item.update({
              "system.flaws_list.Wild.selected": true,
              "system.edges_list.Vigilant.selected": true,
            });
            item.prepareData();
            assert.isTrue(item.system.edges_list.Vigilant.selected);
            assert.isFalse(item.system.edges_list.Loyal.selected);
            assert.property(item.system.flaws_list, "Wild");
            assert.isTrue(item.system.flaws_list.Wild.selected);
            assert.notProperty(item.system.flaws_list, "Savage");
          });
        });

        it("leaves BitD mode on the BitD lists", async function () {
          requireSystemActive();
          await withMode("bitd", async () => {
            const item = docs.track(await Item.create({ name: "Q BitD Cohort", type: "cohort" }));
            item.prepareData();
            assert.property(item.system.flaws_list, "Wild");
            assert.notProperty(item.system.flaws_list, "Clumsy");
            assert.notProperty(item.system.edges_list, "Vigilant");
          });
        });
      });
    },
    { displayName: "Blades68: Cohorts" },
  );
}
