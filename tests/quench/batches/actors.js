import { createdDocsTracker, requireSystemActive } from "../helpers.js";
import { BladesHelpers } from "/systems/blades68/module/blades-helpers.js";

export default function register(quench) {
  quench.registerBatch(
    "blades68.actors",
    (context) => {
      const { describe, it, assert, after } = context;
      const tracker = createdDocsTracker();

      after(async () => {
        await tracker.cleanup();
      });

      // Hull setup runs from an async createItem hook; wait for its vice links, then track the
      // generated Suspicion clock and Controller NPC so the batch cleans them up.
      async function trackHullContacts(character) {
        for (let i = 0; i < 30; i++) {
          const vice = character.items.find(
            (item) => item.type === "vice" && item.name === "On Program",
          );
          if (vice?.system.description?.includes("@UUID[Actor.")) break;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        const contact = (name) => {
          const acq = character.system.acquaintances.find((a) => a.name === name);
          const doc = acq && game.actors.get(acq.id);
          return doc ? tracker.track(doc) : null;
        };
        return { clock: contact("Suspicion"), controller: contact("Controller") };
      }

      describe("character actor defaults", function () {
        it("creates a character with the Keys/Trauma/Coin defaults", async function () {
          requireSystemActive();
          const actor = tracker.track(await Actor.create({ name: "Quench PC", type: "character" }));

          assert.equal(actor.system.keys.max, 4);
          assert.lengthOf(actor.system.keys.list, 4);
          assert.isTrue(
            actor.system.keys.list.every((slot) => slot.key === ""),
            "every slot should start empty and addable",
          );
          assert.equal(actor.system.keys.list[0].experience, 0);
          assert.equal(actor.system.keys.list[0].deadlocked, false);
          assert.equal(actor.system.keys.list[0].deadlocked_to, "");

          assert.equal(actor.system.trauma.max, 4);
          assert.lengthOf(actor.system.trauma.options, 8);

          assert.equal(actor.system.stress.max, 9);
          assert.equal(actor.system.coins_max.hand, 4);
          assert.equal(actor.system.coins_max.stash, 40);
        });

        it("normalizes legacy marks/boomed Key slots into experience/deadlocked", async function () {
          requireSystemActive();
          const actor = tracker.track(
            await Actor.create({ name: "Quench Legacy Keys PC", type: "character" }),
          );
          await actor.update({
            "system.keys.list": [
              { key: "Commanding", marks: 2, boomed: true, deadlocked_to: "controlling" },
            ],
          });

          const keys = actor.getComputedKeys();
          assert.lengthOf(keys, 4);
          assert.equal(keys[0].key, "Commanding");
          assert.equal(keys[0].experience, 2, "marks should migrate into experience");
          assert.equal(keys[0].deadlocked, true, "boomed should migrate into deadlocked");
          assert.equal(keys[0].deadlocked_to, "controlling");
          assert.equal(keys[1].key, "", "remaining slots should pad empty");
          assert.equal(keys[1].experience, 0);
          assert.equal(keys[1].deadlocked, false);
          assert.equal(keys[1].deadlocked_to, "");
        });

        it("renders the character sheet without error", async function () {
          this.timeout(10000);
          const actor = tracker.track(
            await Actor.create({ name: "Quench Sheet Render", type: "character" }),
          );
          const sheet = actor.sheet;

          await sheet.render(true);
          try {
            assert.isTrue(sheet.rendered);
            assert.isAbove(sheet.element.querySelectorAll(".window-content").length, 0);
          } finally {
            await sheet.close();
          }
        });
      });

      describe("crew extra Key effect", function () {
        async function extraKeyUpgradeFromPack() {
          const pack = game.packs.get("blades68.blades68_crew_upgrades");
          const docs = await pack.getDocuments();
          return docs.find((doc) => doc.name === "Awakened (+1 key/deadlock)");
        }

        it("transfers +1 bonus_keys onto the owning crew", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_crew_upgrades");
          assert.isOk(pack, "blades68.blades68_crew_upgrades pack should exist");

          const upgrade = await extraKeyUpgradeFromPack();
          assert.isOk(upgrade, "Awakened (+1 key/deadlock) should be in the pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Extra Key Crew", type: "crew" }),
          );
          assert.equal(crew.system.scoundrel.bonus_keys, 0);

          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);
          assert.equal(
            Number(crew.system.scoundrel.bonus_keys),
            1,
            "passive upgrade effect should add to crew system.scoundrel.bonus_keys",
          );
        });

        it("linked character gains an extra Key slot from the crew bonus", async function () {
          this.timeout(10000);
          requireSystemActive();

          const upgrade = await extraKeyUpgradeFromPack();
          assert.isOk(upgrade, "Awakened (+1 key/deadlock) should be in the pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Linked Extra Key Crew", type: "crew" }),
          );
          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);

          const character = tracker.track(
            await Actor.create({ name: "Quench Linked Extra Key PC", type: "character" }),
          );
          assert.equal(character.getMaxKeys(), 4, "unlinked PC should keep the template max");
          assert.lengthOf(character.getComputedKeys(), 4);

          await character.update({
            "system.crew": [{ id: crew.id, name: crew.name, description: "", img: crew.img }],
          });

          assert.equal(character.getBonusKeys(), 1);
          assert.equal(character.getMaxKeys(), 5);
          assert.lengthOf(
            character.getComputedKeys(),
            5,
            "crew bonus should pad one extra empty slot",
          );

          const sheet = character.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.equal(data.system.keys.max, 5);
            assert.lengthOf(data.system.keys.list, 5);
          } finally {
            await sheet.close();
          }
        });

        it("character ability effect adds to keys.max without a crew", async function () {
          requireSystemActive();
          const character = tracker.track(
            await Actor.create({ name: "Quench PC Extra Key Ability", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [
            {
              name: "Extra Key",
              type: "ability",
              effects: [
                {
                  name: "add key",
                  img: "systems/blades68/styles/assets/icons/Icon.3_13.webp",
                  transfer: true,
                  disabled: false,
                  type: "base",
                  system: {
                    changes: [
                      {
                        key: "system.keys.max",
                        type: "add",
                        value: "1",
                        priority: null,
                        phase: "initial",
                      },
                    ],
                  },
                },
              ],
            },
          ]);

          assert.equal(
            Number(character.system.keys.max),
            5,
            "ability AE should raise the PC keys.max",
          );
          assert.equal(character.getMaxKeys(), 5);
          assert.lengthOf(character.getComputedKeys(), 5);
        });

        it("Hull class overrides keys.max to 0 and add effects can grant slots back", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_classes");
          const docs = await pack.getDocuments();
          const hull = docs.find((doc) => doc.name === "Hull");
          assert.isOk(hull, "Hull should be in the blades68 classes pack");

          const character = tracker.track(
            await Actor.create({ name: "Quench Hull Keys PC", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [hull.toObject()]);

          assert.equal(
            Number(character.system.keys.max),
            0,
            "Hull playbook AE should zero keys.max",
          );
          assert.equal(character.getMaxKeys(), 0);
          assert.lengthOf(character.getComputedKeys(), 0, "computed list should truncate to max 0");

          await character.createEmbeddedDocuments("Item", [
            {
              name: "Human Memories",
              type: "ability",
              effects: [
                {
                  name: "add key",
                  img: "systems/blades68/styles/assets/icons/Icon.3_13.webp",
                  transfer: true,
                  disabled: false,
                  type: "base",
                  system: {
                    changes: [
                      {
                        key: "system.keys.max",
                        type: "add",
                        value: "1",
                        priority: null,
                        phase: "initial",
                      },
                    ],
                  },
                },
              ],
            },
          ]);

          assert.equal(
            Number(character.system.keys.max),
            1,
            "add-key AE should stack on Hull override",
          );
          assert.equal(character.getMaxKeys(), 1);
          assert.lengthOf(character.getComputedKeys(), 1);

          if (game.settings.get("blades68", "Blades68Mode") === "blades68") {
            await trackHullContacts(character);
          }
        });

        it("syncClassEffectsFromCompendium restores Drain on an old Hull class item", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_classes");
          const hull = (await pack.getDocuments()).find((doc) => doc.name === "Hull");
          assert.isOk(hull, "Hull should be in the blades68 classes pack");

          const character = tracker.track(
            await Actor.create({ name: "Quench Old Hull PC", type: "character" }),
          );
          // Simulate a Hull embedded before the class had its Drain effects.
          const stale = hull.toObject();
          stale.effects = [];
          await character.createEmbeddedDocuments("Item", [stale]);
          if (game.settings.get("blades68", "Blades68Mode") === "blades68") {
            await trackHullContacts(character);
          }
          assert.equal(character.system.stress.name, "BITD.Stress");
          assert.equal(Number(character.system.stress.max), 9);

          const added = await BladesHelpers.syncClassEffectsFromCompendium(character);
          assert.equal(added, hull.effects.size, "should add every missing class effect");
          assert.equal(character.system.stress.name, "BITD.Drain");
          assert.equal(Number(character.system.stress.max), 10);

          const again = await BladesHelpers.syncClassEffectsFromCompendium(character);
          assert.equal(again, 0, "rerun should add nothing");
        });

        it("Hull class renames stress to Drain and adds +1 stress box", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_classes");
          const hull = (await pack.getDocuments()).find((doc) => doc.name === "Hull");
          assert.isOk(hull, "Hull should be in the blades68 classes pack");

          const character = tracker.track(
            await Actor.create({ name: "Quench Hull Drain PC", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [hull.toObject()]);

          assert.equal(character.system.stress.name, "BITD.Drain");
          assert.equal(
            Number(character.system.stress.max),
            10,
            "Hull should add +1 to the default 9 stress boxes",
          );

          if (game.settings.get("blades68", "Blades68Mode") === "blades68") {
            await trackHullContacts(character);
          }
        });

        it("(H) Survivor ability adds +1 stress box", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.ability");
          const survivor = (await pack.getDocuments()).find((doc) => doc.name === "(H) Survivor");
          assert.isOk(survivor, "(H) Survivor should be in the ability pack");

          const character = tracker.track(
            await Actor.create({ name: "Quench Survivor PC", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [survivor.toObject()]);

          assert.equal(
            Number(character.system.stress.max),
            10,
            "Survivor should add +1 to the default 9 stress boxes",
          );
        });

        it("Blades68 Vampire ability gives 12 stress boxes and longer xp tracks", async function () {
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_abilities");
          const vampire = (await pack.getDocuments()).find((doc) => doc.name === "Vampire");
          assert.isOk(vampire, "Vampire should be in the blades68 abilities pack");

          const character = tracker.track(
            await Actor.create({ name: "Quench Vampire PC", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [vampire.toObject()]);

          assert.equal(Number(character.system.stress.max), 12);
          assert.equal(Number(character.system.experience_max), 10);
          for (const attr of ["insight", "prowess", "resolve"]) {
            assert.equal(
              Number(character.system.attributes[attr].exp_max),
              8,
              `${attr} xp track should be 8`,
            );
          }
        });

        it("Hull class in Blades68 mode adds On Program vice, Suspicion clock and Controller NPC", async function () {
          this.timeout(10000);
          requireSystemActive();

          const priorMode = game.settings.get("blades68", "Blades68Mode");
          await game.settings.set("blades68", "Blades68Mode", "blades68");
          try {
            const pack = game.packs.get("blades68.blades68_classes");
            const hull = (await pack.getDocuments()).find((doc) => doc.name === "Hull");
            assert.isOk(hull, "Hull should be in the blades68 classes pack");

            const character = tracker.track(
              await Actor.create({ name: "Quench Hull Vice PC", type: "character" }),
            );
            await character.createEmbeddedDocuments("Item", [hull.toObject()]);
            const { clock, controller } = await trackHullContacts(character);

            const vices = character.items.filter((i) => i.type === "vice");
            assert.lengthOf(vices, 1, "Hull should get exactly one vice");
            assert.equal(vices[0].name, "On Program");

            assert.isOk(clock, "Suspicion should be in contacts and exist as a world actor");
            assert.equal(clock.type, "🕛 clock");
            assert.equal(clock.system.type, 4, "Suspicion clock should have 4 segments");
            assert.isOk(controller, "Controller should be in contacts and exist as a world actor");
            assert.equal(controller.type, "npc");

            const description = vices[0].system.description;
            assert.include(description, `@UUID[Actor.${clock.id}]{Suspicion}`);
            assert.include(description, `@UUID[Actor.${controller.id}]{Controller}`);

            await BladesHelpers.setupHullOnProgram(character);
            assert.lengthOf(
              character.items.filter((i) => i.type === "vice"),
              1,
              "rerun should not add a second vice",
            );
            assert.lengthOf(
              character.system.acquaintances,
              2,
              "rerun should not add duplicate contacts",
            );
            const rerunDescription = character.items.find((i) => i.type === "vice").system
              .description;
            assert.equal(
              rerunDescription.split("@UUID[Actor.").length - 1,
              2,
              "rerun should not append links again",
            );
          } finally {
            await game.settings.set("blades68", "Blades68Mode", priorMode);
          }
        });

        it("Demon playbook ships its setup, starting ability and archetype/body panel", async function () {
          this.timeout(10000);
          requireSystemActive();

          const classPack = game.packs.get("blades68.blades68_classes");
          const demon = (await classPack.getDocuments()).find((doc) => doc.name === "Demon");
          assert.isOk(demon, "Demon should be in the blades68 classes pack");

          const setupUrl = foundry.utils.getRoute(
            "systems/blades68/module/data/blades68-playbook-setup.json",
          );
          const setup = (await (await fetch(setupUrl)).json()).Demon;
          assert.isOk(setup, "Demon should have a playbook setup entry");
          assert.equal(setup.contactsTitle, "Cursed Friends");
          assert.deepEqual(
            setup.contacts.map((c) => c.name),
            ["Legacy", "Huxley", "Lyric", "Frankie", "Amancio"],
          );

          const abilityPack = game.packs.get("blades68.blades68_abilities");
          const first = (await abilityPack.getDocuments()).find(
            (doc) => doc.name === setup.firstAbilityName && doc.system.class === "Demon",
          );
          assert.isOk(first, `${setup.firstAbilityName} should be a Demon ability`);

          const character = tracker.track(
            await Actor.create({ name: "Quench Demon PC", type: "character" }),
          );
          await character.createEmbeddedDocuments("Item", [demon.toObject()]);
          await character.update({
            "system.unique-data.demon.archetype": "fire",
            "system.unique-data.demon.body": "borrowed",
            "system.unique-data.demon.destabilizing": "uncanny",
          });
          assert.equal(character.system["unique-data"].demon.archetype, "fire");
          assert.equal(character.system["unique-data"].demon.body, "borrowed");
          assert.equal(character.system["unique-data"].demon.destabilizing, "uncanny");

          await character.sheet.render(true);
          try {
            for (let i = 0; i < 30 && !character.sheet.element; i++) {
              await new Promise((resolve) => setTimeout(resolve, 100));
            }
            const root = character.sheet.element;
            assert.isOk(root.querySelector(".unique-data.playbook-unique-demon"));
            assert.equal(
              root.querySelector('select[name="system.unique-data.demon.archetype"]').value,
              "fire",
            );
            assert.equal(
              root.querySelector('select[name="system.unique-data.demon.body"]').value,
              "borrowed",
            );
            assert.equal(
              root.querySelector('select[name="system.unique-data.demon.destabilizing"]').value,
              "uncanny",
            );
          } finally {
            await character.sheet.close();
          }
        });

        it("Import Playbook Contacts adds the Demon's Cursed Friends once in Blades68 mode", async function () {
          this.timeout(10000);
          requireSystemActive();

          const priorMode = game.settings.get("blades68", "Blades68Mode");
          await game.settings.set("blades68", "Blades68Mode", "blades68");
          try {
            const character = tracker.track(
              await Actor.create({ name: "Quench Demon Contacts PC", type: "character" }),
            );
            await BladesHelpers.import_pb_contacts(character, "Demon");
            for (const acq of character.system.acquaintances) {
              const doc = game.actors.get(acq.id);
              if (doc) tracker.track(doc);
            }

            assert.deepEqual(
              character.system.acquaintances.map((a) => a.name),
              ["Legacy", "Huxley", "Lyric", "Frankie", "Amancio"],
            );
            const legacy = game.actors.get(character.system.acquaintances[0].id);
            assert.equal(legacy.type, "npc");
            assert.equal(legacy.system.description_short, "a Reality Warden");
            assert.equal(legacy.system.associated_class, "Demon");

            await BladesHelpers.import_pb_contacts(character, "Demon");
            assert.lengthOf(
              character.system.acquaintances,
              5,
              "second import should not add duplicates",
            );
          } finally {
            await game.settings.set("blades68", "Blades68Mode", priorMode);
          }
        });
      });

      describe("crew stress and trauma box upgrades", function () {
        async function upgradeFromPack(name) {
          const pack = game.packs.get("blades68.crew_upgrade");
          assert.isOk(pack, "blades68.crew_upgrade pack should exist");
          const upgrade = (await pack.getDocuments()).find((doc) => doc.name === name);
          assert.isOk(upgrade, `${name} should be in the crew upgrade pack`);
          return upgrade;
        }

        async function linkedPcWithUpgrade(name) {
          const upgrade = await upgradeFromPack(name);
          const crew = tracker.track(
            await Actor.create({ name: `Quench ${name} Crew`, type: "crew" }),
          );
          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);

          const character = tracker.track(
            await Actor.create({ name: `Quench ${name} PC`, type: "character" }),
          );
          const base = {
            stress: Number(character.system.stress.max),
            trauma: Number(character.system.trauma.max),
          };
          await character.update({
            "system.crew": [{ id: crew.id, name: crew.name, description: "", img: crew.img }],
          });
          return { crew, character, base };
        }

        it("(H) Composed gives each linked PC +1 stress box", async function () {
          this.timeout(10000);
          requireSystemActive();
          const { crew, character, base } = await linkedPcWithUpgrade("(H) Composed");

          assert.equal(Number(crew.system.scoundrel.add_stress), 1);
          assert.equal(Number(character.system.stress.max), base.stress + 1);
        });

        for (const name of ["(A) Hardened", "(B) Hardened", "(C) Ordained"]) {
          it(`${name} gives each linked PC +1 trauma box`, async function () {
            this.timeout(10000);
            requireSystemActive();
            const { crew, character, base } = await linkedPcWithUpgrade(name);

            assert.equal(Number(crew.system.scoundrel.add_trauma), 1);
            assert.equal(Number(character.system.trauma.max), base.trauma + 1);
          });
        }
      });

      describe("crew Mastery effect", function () {
        async function masteryUpgradeFromPack() {
          const pack = game.packs.get("blades68.blades68_crew_upgrades");
          const docs = await pack.getDocuments();
          return docs.find((doc) => doc.name === "Mastery");
        }

        it("transfers mastery onto the owning crew", async function () {
          requireSystemActive();
          const upgrade = await masteryUpgradeFromPack();
          assert.isOk(upgrade, "Mastery should be in the blades68 crew upgrades pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Mastery Crew", type: "crew" }),
          );
          assert.equal(crew.system.scoundrel.mastery, false);

          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);
          assert.equal(
            crew.system.scoundrel.mastery,
            true,
            "passive upgrade effect should set crew system.scoundrel.mastery",
          );
        });

        it("linked character may mark the 4th box in every skill", async function () {
          this.timeout(10000);
          requireSystemActive();

          const upgrade = await masteryUpgradeFromPack();
          assert.isOk(upgrade, "Mastery should be in the blades68 crew upgrades pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Mastery Linked Crew", type: "crew" }),
          );
          const character = tracker.track(
            await Actor.create({ name: "Quench Mastery PC", type: "character" }),
          );

          assert.isFalse(character.getHasMastery(), "unlinked PC should have no mastery");
          const capped = character.getComputedAttributes();
          assert.equal(
            capped.insight.skills.hunt.max,
            3,
            "action ratings cap at 3 without mastery",
          );

          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);
          await character.update({
            "system.crew": [{ id: crew.id, name: crew.name, description: "", img: crew.img }],
          });

          assert.isTrue(character.getHasMastery(), "linked PC should pick up crew mastery");
          const mastered = character.getComputedAttributes();
          for (const [attribute, data] of Object.entries(mastered)) {
            for (const [skill, values] of Object.entries(data.skills)) {
              assert.equal(values.max, 4, `${attribute}.${skill} should allow a 4th rating box`);
            }
          }

          const sheet = character.sheet;
          await sheet.render(true);
          try {
            const huntBoxes4th = sheet.element.querySelectorAll(
              '[id^="attributes-"][id*="-hunt-"][value="4"]',
            );
            assert.isAbove(huntBoxes4th.length, 0, "a 4th rating radio should render");
            assert.lengthOf(
              sheet.element.querySelectorAll(
                `[data-tooltip="${game.i18n.localize("BITD.NoMastery")}"]`,
              ),
              0,
              'the "lacks Mastery" placeholder box should be gone',
            );
          } finally {
            await sheet.close();
          }
        });
      });

      describe("crew Vault effect", function () {
        async function vaultUpgradesFromPack() {
          const pack = game.packs.get("blades68.blades68_crew_upgrades");
          const docs = await pack.getDocuments();
          return {
            vault1: docs.find((doc) => doc.name === "Vault 1"),
            vault2: docs.find((doc) => doc.name === "Vault 2"),
          };
        }

        function unlockedData(upgrade) {
          const data = upgrade.toObject();
          data.system.unlocked = Number(data.system.price) || 0;
          return data;
        }

        it("Vault 1 adds 4 to vault.max and Vault 2 stacks +8 on top, and the sheet renders it", async function () {
          this.timeout(10000);
          requireSystemActive();
          const { vault1, vault2 } = await vaultUpgradesFromPack();
          assert.isOk(vault1, "Vault 1 should be in the blades68 crew upgrades pack");
          assert.isOk(vault2, "Vault 2 should be in the blades68 crew upgrades pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Vault Crew", type: "crew" }),
          );
          assert.equal(
            crew.system.vault.max,
            0,
            "vault.max should start at 0 with no Vault upgrade",
          );

          await crew.createEmbeddedDocuments("Item", [unlockedData(vault1)]);
          assert.equal(
            Number(crew.system.vault.max),
            4,
            "Vault 1 should add 4 to crew system.vault.max",
          );

          await crew.createEmbeddedDocuments("Item", [unlockedData(vault2)]);
          assert.equal(Number(crew.system.vault.max), 12, "Vault 2 should add 8 on top of Vault 1");

          const sheet = crew.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.equal(
              data.system.vault.max,
              12,
              "sheet context must reflect the effect-applied vault.max, not raw source",
            );
            assert.lengthOf(
              sheet.element.querySelectorAll(`#crew-${crew.id}-coins-vault`),
              1,
              "the Vault coin row should render once vault.max is non-zero",
            );
            assert.lengthOf(
              sheet.element.querySelectorAll(
                `#crew-${crew.id}-coins-vault input[name="system.vault.value"]:not([value="0"])`,
              ),
              12,
              "the Vault row should have one coin box per point of vault.max",
            );
          } finally {
            await sheet.close();
          }
        });
      });

      describe("character load", function () {
        async function gearActor(name, load, count = 1) {
          const actor = tracker.track(await Actor.create({ name, type: "character" }));
          const items = Array.from({ length: count }, (_, i) => ({
            name: `Quench Gear ${i + 1}`,
            type: "item",
            system: { load, equipped: true },
          }));
          if (count) await actor.createEmbeddedDocuments("Item", items);
          return actor;
        }

        it("keeps the declared tier when carrying past its max", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Overload PC", 1, 5);
          await actor.update({ "system.selected_load_level": "BITD.Light" });

          assert.equal(actor.system.loadout, 5);
          assert.equal(actor.system.load_level, "BITD.Light", "tier must not auto-promote");
          assert.equal(actor.system.base_max_load, 3);
          assert.equal(actor.system.load_max, 3);
          assert.isTrue(actor.system.over_load);
        });

        it("raises the max when the player picks a heavier tier", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Tier PC", 1, 5);

          await actor.update({ "system.selected_load_level": "BITD.Normal" });
          assert.equal(actor.system.base_max_load, 5);
          assert.isFalse(actor.system.over_load);

          await actor.update({ "system.selected_load_level": "BITD.Heavy" });
          assert.equal(actor.system.base_max_load, 6);
        });

        it("defaults to Normal when no tier has been picked", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Default Tier PC", 0, 0);
          assert.equal(actor.system.selected_load_level, "");
          assert.equal(actor.system.load_level, "BITD.Normal");
          assert.equal(actor.system.base_max_load, 5);
        });

        it("reports no bonus and no sources without a bonus item", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench No Bonus PC", 0, 0);
          assert.equal(actor.system.load_bonus, 0);
          assert.lengthOf(actor.getLoadBonusSources(), 0, "sheet hides the +N when this is empty");
        });

        it("adds an ability load_bonus on top of the tier max", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Bonus PC", 1, 1);
          await actor.update({ "system.selected_load_level": "BITD.Light" });
          await actor.createEmbeddedDocuments("Item", [
            {
              name: "Quench Rigging",
              type: "ability",
              system: { load_bonus: 2, description: "Free load." },
            },
          ]);

          assert.equal(actor.system.load_bonus, 2);
          assert.equal(actor.system.base_max_load, 3);
          assert.equal(actor.system.load_max, 5);

          const sources = actor.getLoadBonusSources();
          assert.lengthOf(sources, 1);
          assert.equal(sources[0].name, "Quench Rigging");
          assert.equal(sources[0].value, 2);
        });

        it("grants Mule its +2 through load_bonus, not a name match", async function () {
          this.timeout(10000);
          requireSystemActive();
          const pack = game.packs.get("blades68.ability");
          assert.isOk(pack, "blades68.ability pack should exist");
          const mule = (await pack.getDocuments()).find((doc) => doc.name === "(C) Mule");
          assert.isOk(mule, "(C) Mule should be in the ability pack");
          assert.equal(mule.system.load_bonus, 2);

          const actor = await gearActor("Quench Mule PC", 0, 0);
          await actor.update({ "system.selected_load_level": "BITD.Light" });
          await actor.createEmbeddedDocuments("Item", [mule.toObject()]);

          assert.equal(actor.system.load_bonus, 2);
          assert.equal(actor.system.load_max, 5, "Mule turns Light 3 into Light 5");
        });

        it("counts carried coin as 1 load each", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Coin PC", 1, 2);
          await actor.update({ "system.selected_load_level": "BITD.Normal" });
          assert.equal(actor.system.coin_load, 0);
          assert.equal(actor.system.loadout, 2, "gear only to start");

          await actor.update({ "system.coins": [3] });
          assert.equal(actor.system.coin_load, 3);
          assert.equal(actor.system.loadout, 5, "2 gear + 3 coin");
          assert.isFalse(actor.system.over_load);

          await actor.update({ "system.coins": [4] });
          assert.equal(actor.system.loadout, 6);
          assert.isTrue(actor.system.over_load, "coin alone can push you over");
        });

        it("ignores stashed coin, which has no weight", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Stash PC", 0, 0);
          await actor.update({ "system.coins_stashed": [12] });
          assert.equal(actor.system.coin_load, 0);
          assert.equal(actor.system.loadout, 0, "stash sits at the lair");
          assert.isFalse(actor.system.over_load);
        });

        it("drops coin load to 0 while an Unsafe Stash is checked", async function () {
          this.timeout(10000);
          requireSystemActive();
          for (const packName of ["blades68.item", "blades68.blades68_items"]) {
            const pack = game.packs.get(packName);
            assert.isOk(pack, `${packName} pack should exist`);
            const stash = (await pack.getDocuments()).find((doc) => doc.name === "Unsafe Stash");
            assert.isOk(stash, `Unsafe Stash should be in ${packName}`);
            assert.isTrue(stash.system.no_coin_load);
            assert.equal(stash.system.class, "", "listed under General");
          }

          const pack = game.packs.get("blades68.blades68_items");
          const stash = (await pack.getDocuments()).find((doc) => doc.name === "Unsafe Stash");
          const actor = await gearActor("Quench Unsafe Stash PC", 1, 2);
          await actor.update({ "system.coins": [3] });
          assert.equal(actor.system.coin_load, 3);

          const [owned] = await actor.createEmbeddedDocuments("Item", [stash.toObject()]);
          assert.equal(actor.system.coin_load, 3, "unchecked stash does nothing");

          await owned.update({ "system.equipped": true });
          assert.equal(actor.system.coin_load, 0);
          assert.equal(actor.system.loadout, 2, "gear only, coin is stashed");

          await owned.update({ "system.equipped": false });
          assert.equal(actor.system.coin_load, 3, "coin weight returns when unchecked");
        });

        it("names the crew upgrade behind an add_load bonus", async function () {
          this.timeout(10000);
          requireSystemActive();
          const pack = game.packs.get("blades68.blades68_crew_upgrades");
          assert.isOk(pack, "blades68.blades68_crew_upgrades pack should exist");
          const upgrade = (await pack.getDocuments()).find((doc) =>
            doc.name.startsWith("Militant rigging"),
          );
          assert.isOk(upgrade, "Militant rigging should be in the pack");

          const crew = tracker.track(
            await Actor.create({ name: "Quench Load Crew", type: "crew" }),
          );
          const upgradeData = upgrade.toObject();
          upgradeData.system.unlocked = Number(upgradeData.system.price) || 0;
          await crew.createEmbeddedDocuments("Item", [upgradeData]);
          assert.equal(Number(crew.system.scoundrel.add_load), 2);

          const character = await gearActor("Quench Load Crew PC", 0, 0);
          assert.equal(character.getLoadBonus(), 0, "unlinked PC gets nothing");

          await character.update({
            "system.crew": [{ id: crew.id, name: crew.name, description: "", img: crew.img }],
          });

          assert.equal(character.getLoadBonus(), 2);
          const sources = character.getLoadBonusSources();
          assert.lengthOf(sources, 1);
          assert.equal(
            sources[0].name,
            upgrade.name,
            "hover should name the upgrade, not just the crew",
          );
          assert.equal(sources[0].value, 2);
        });
      });

      describe("crew actor defaults", function () {
        it("creates a crew with the tier/coin/turf/vault defaults", async function () {
          requireSystemActive();
          const actor = tracker.track(await Actor.create({ name: "Quench Crew", type: "crew" }));

          assert.equal(actor.system.tier, 0);
          assert.equal(actor.system.coins.max, 4);
          assert.equal(actor.system.turf.max, 6);
          assert.equal(actor.system.max.heat, 9);
          assert.equal(actor.system.max.tier, 4);
          assert.equal(actor.system.max.wanted, 4);
          assert.equal(actor.system.max.rep, 12);
        });
      });
    },
    { displayName: "Actor data model" },
  );
}
