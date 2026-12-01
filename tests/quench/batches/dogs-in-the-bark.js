/* global game, foundry */
import { requireSystemActive } from "../helpers.js";
import { BladesHelpers } from "/systems/blades68/module/blades-helpers.js";
import { applyDogsLabels } from "/systems/blades68/module/dogs-labels.js";

const DOG_PLAYBOOKS = [
  "Alley-Sneak",
  "Dogfighter",
  "Hunting Dog",
  "K9 Soldier",
  "Test-Subject",
  "The Enigma",
  "The Pedigree",
];

const BREEDS = ["Fighting", "Guard", "Hound", "Mongrel", "Sporting", "Terrier", "Toy", "Working"];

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

const compendiumNames = (items, type) =>
  items
    .filter((i) => i.type === type && i.pack?.startsWith("blades68.dogs_"))
    .map((i) => i.name)
    .sort();

export default function register(quench) {
  quench.registerBatch(
    "blades68.dogs-in-the-bark",
    (context) => {
      const { describe, it, assert } = context;

      describe("Dogs in the Bark pack routing", function () {
        it("maps dogs mode to dogs packs and falls back to classic packs", function () {
          requireSystemActive();
          assert.equal(BladesHelpers.getModePackName("class", "dogs"), "dogs_classes");
          assert.equal(BladesHelpers.getModePackName("ability", "dogs"), "dogs_abilities");
          assert.equal(BladesHelpers.getModePackName("crew_type", "dogs"), "dogs_crew_types");
          assert.equal(BladesHelpers.getModePackName("heritage", "dogs"), "dogs_heritages");
          assert.equal(BladesHelpers.getModePackName("item", "dogs"), "dogs_items");
          assert.equal(BladesHelpers.getModePackName("prison", "dogs"), "prison");
          assert.equal(BladesHelpers.getModePackName("trouble", "dogs"), "blades68_troubles");
          assert.equal(BladesHelpers.getModePackName("class", "blades68"), "blades68_classes");
          assert.equal(BladesHelpers.getModePackName("class", "bitd"), "class");
        });

        it("registers the dogs option on the Blades68Mode setting", function () {
          requireSystemActive();
          const choices = game.settings.settings.get("blades68.Blades68Mode")?.choices ?? {};
          assert.property(choices, "dogs");
        });
      });

      describe("Dogs in the Bark sheet labels", function () {
        it("renames Tinker, Skirmish, Coin, and Heritage", function () {
          requireSystemActive();
          // Work on a copy so the live world's labels are untouched.
          const i18n = { translations: foundry.utils.deepClone(game.i18n.translations) };
          applyDogsLabels(i18n);
          const get = (key) => foundry.utils.getProperty(i18n.translations, key);
          assert.equal(get("BITD.SkillsTinker"), "Utilize");
          assert.equal(get("BITD.SkillsSkirmish"), "Scrap");
          assert.equal(get("BITD.Coin"), "Scraps");
          assert.equal(get("BITD.Coins"), "Scraps");
          assert.equal(get("BITD.Heritage"), "Breed");
          assert.equal(get("TYPES.Item.heritage"), "Breed");
          assert.match(get("BITD.SkillsTinkerContext"), /^Utilize/);
        });

        it("matches the live labels to the current mode", function () {
          requireSystemActive();
          const dogs = game.settings.get("blades68", "Blades68Mode") === "dogs";
          assert.equal(game.i18n.localize("BITD.SkillsTinker"), dogs ? "Utilize" : "Tinker");
          assert.equal(game.i18n.localize("BITD.Heritage"), dogs ? "Breed" : "Heritage");
        });
      });

      describe("Dogs in the Bark catalogs", function () {
        it("lists the seven dog playbooks and no Doskvol playbooks", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const classes = await BladesHelpers.getAllItemsByType("class");
            assert.deepEqual(compendiumNames(classes, "class"), DOG_PLAYBOOKS);
            assert.isNotOk(
              classes.find((i) => i.name === "Cutter" && i.pack),
              "dogs mode should not list BitD Cutter",
            );
          });
        });

        it("gives every playbook eight tricks plus Clever Dog", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const abilities = await BladesHelpers.getAllItemsByType("ability");
            const groups = BladesHelpers.groupItemsByClass(
              abilities.filter((i) => i.pack?.startsWith("blades68.dogs_")),
            );
            for (const name of DOG_PLAYBOOKS) {
              const group = groups[name] ?? [];
              assert.lengthOf(group, 9, `${name} should have 9 abilities`);
              assert.isOk(
                group.find((i) => i.name === "Clever Dog"),
                `${name} should have Clever Dog`,
              );
            }
          });
        });

        it("starts each playbook on its first trick", async function () {
          this.timeout(15000);
          requireSystemActive();
          const pack = game.packs.get("blades68.dogs_classes");
          const abilities = await game.packs.get("blades68.dogs_abilities").getDocuments();
          for (const cls of await pack.getDocuments()) {
            const start = cls.system.starting_ability;
            assert.isOk(
              abilities.find((a) => a.name === start && a.system.class === cls.name),
              `${cls.name} starting ability "${start}" should exist`,
            );
          }
        });

        it("offers Pack of Strays with its abilities and upgrades", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const types = await BladesHelpers.getAllItemsByType("crew_type");
            assert.deepEqual(compendiumNames(types, "crew_type"), ["Pack of Strays"]);
            const strays = types.find((i) => i.name === "Pack of Strays");
            assert.lengthOf(Object.keys(strays.system.turfs ?? {}), 15);

            const crewAbilities = await BladesHelpers.getAllItemsByType("crew_ability");
            const abilityGroups = BladesHelpers.groupItemsByClass(crewAbilities);
            assert.lengthOf(abilityGroups["Pack of Strays"] ?? [], 7);

            const upgrades = await BladesHelpers.getAllItemsByType("crew_upgrade");
            const upgradeGroups = BladesHelpers.groupItemsByClass(upgrades);
            assert.isOk(
              upgradeGroups["Pack of Strays"]?.find((i) => i.name === "Lucky Exit"),
              "Pack of Strays upgrades should include Lucky Exit",
            );
          });
        });

        it("uses breeds and dog vices", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const heritages = await BladesHelpers.getAllItemsByType("heritage");
            assert.deepEqual(compendiumNames(heritages, "heritage"), BREEDS);
            const vices = await BladesHelpers.getAllItemsByType("vice");
            assert.include(compendiumNames(vices, "vice"), "Human Affection");
          });
        });

        it("uses dog backgrounds and dogs-only factions", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const backgrounds = await BladesHelpers.getAllItemsByType("background");
            assert.deepEqual(compendiumNames(backgrounds, "background"), [
              "Family",
              "Labor",
              "Military",
              "Streets",
              "Trade",
              "Underworld",
              "Wilds",
            ]);
            const factions = await BladesHelpers.getAllItemsByType("faction");
            const names = compendiumNames(factions, "faction");
            assert.lengthOf(names, 26);
            assert.include(names, "The Ratcatchers");
            assert.notInclude(names, "Bluecoats");
            const crows = factions.find((f) => f.name === "Deathseeker Crows");
            assert.equal(String(crows.system.tier), "4");
          });
        });

        it("links playbook friends and pack contacts as NPCs", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            for (const name of DOG_PLAYBOOKS) {
              const friends = await BladesHelpers.getPlaybookAcquaintances("character", name);
              assert.lengthOf(friends, 5, `${name} should have 5 friends`);
            }
            const contacts = await BladesHelpers.getPlaybookAcquaintances("crew", "Pack of Strays");
            assert.lengthOf(contacts, 6);
          });
        });

        it("lists lucky finds and each playbook's four assets", async function () {
          this.timeout(15000);
          requireSystemActive();
          await withMode("dogs", async () => {
            const items = (await BladesHelpers.getAllItemsByType("item")).filter((i) =>
              i.pack?.startsWith("blades68.dogs_"),
            );
            const groups = BladesHelpers.groupItemsByClass(items);
            for (const name of DOG_PLAYBOOKS) {
              assert.lengthOf(groups[name] ?? [], 4, `${name} should have 4 assets`);
            }
            const shared = items.filter((i) => !i.system.class);
            assert.lengthOf(shared, 15, "15 shared lucky finds");
            const load = (n) => Number(shared.find((i) => i.name === n)?.system.load);
            assert.equal(load("Open window"), 1);
            assert.equal(load("A close call"), 2);
            assert.equal(load("A second close call"), 3);
            assert.isOk(
              groups["The Enigma"].find((i) => i.name === "Spiritbane charm"),
              "Enigma should have Spiritbane charm",
            );
          });
        });

        it("Implacable adds a stress box", async function () {
          requireSystemActive();
          const abilities = await game.packs.get("blades68.dogs_abilities").getDocuments();
          const implacable = abilities.find((a) => a.name === "Implacable");
          const change = implacable?.effects.contents[0]?.system?.changes?.[0];
          assert.equal(change?.key, "system.stress.max");
          assert.equal(String(change?.value), "1");
        });
      });
    },
    { displayName: "Blades68: Dogs in the Bark" },
  );
}
