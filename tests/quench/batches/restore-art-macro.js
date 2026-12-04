/* global game, foundry */
import { requireSystemActive } from "../helpers.js";

const MACRO_PACK_ID = "blades68.blades68_macros";
const MACRO_NAME = "Restore Imported Art";
const SCENE_PREFIX = "Doskvol City Map";

export default function register(quench) {
  quench.registerBatch(
    "blades68.restore-art-macro",
    (context) => {
      const { describe, it, assert, after } = context;
      const createdSceneIds = [];

      after(async () => {
        for (const id of createdSceneIds.splice(0)) await game.scenes.get(id)?.delete();
      });

      describe("Restore Imported Art macro", function () {
        it("ships in the macros compendium", async function () {
          requireSystemActive();
          const pack = game.packs.get(MACRO_PACK_ID);
          assert.isOk(pack, `${MACRO_PACK_ID} pack should exist`);
          const docs = await pack.getDocuments();
          const macro = docs.find((doc) => doc.name === MACRO_NAME);
          assert.isOk(macro, `${MACRO_NAME} macro should be in the pack`);
          assert.equal(macro.type, "script");
        });

        it("syncs Faction Status example actor art with the Factions compendium", async function () {
          this.timeout(30000);
          requireSystemActive();
          const { syncExampleFactionStatusImages } =
            await import("/systems/blades68/module/pdf-import/attach-existing-images.js");
          await syncExampleFactionStatusImages();

          const imgByName = new Map(
            (await game.packs.get("blades68.blades68_factions").getDocuments())
              .filter((item) => item.type === "faction")
              .map((item) => [item.name, item.img]),
          );
          const actor = (
            await game.packs.get("blades68.blades68_example_characters").getDocuments()
          ).find((doc) => doc.type === "factions" && doc.name === "Faction Status");
          assert.isOk(actor, "Faction Status example actor should exist");

          const factions = actor.items.filter((item) => item.type === "faction");
          assert.isAbove(factions.length, 0, "Faction Status should embed factions");
          for (const item of factions) {
            if (!imgByName.has(item.name)) continue;
            assert.equal(item.img, imgByName.get(item.name), `${item.name} img out of sync`);
          }
        });

        it("recreates the city map scene from art already in blades68/maps", async function () {
          this.timeout(30000);
          requireSystemActive();

          const FilePickerClass =
            foundry.applications.apps?.FilePicker?.implementation ??
            foundry.applications.apps.FilePicker;
          let mapFiles = [];
          try {
            const res = await FilePickerClass.browse("data", "blades68/maps");
            mapFiles = (res?.files ?? []).filter((p) => /city_map(_p\d+)?\.\w+$/i.test(p));
          } catch {
            mapFiles = [];
          }

          // Hide any existing city map scenes so the macro has something to do,
          // then restore them afterwards. Renaming keeps the user's scene intact.
          const existing = game.scenes.filter((s) => s.name.startsWith(SCENE_PREFIX));
          const renamed = [];
          for (const scene of existing) {
            renamed.push([scene, scene.name]);
            await scene.update({ name: `__quench_hidden__ ${scene.name}` });
          }

          try {
            const pack = game.packs.get(MACRO_PACK_ID);
            const macro = (await pack.getDocuments()).find((doc) => doc.name === MACRO_NAME);
            const before = new Set(game.scenes.map((s) => s.id));
            await macro.execute();

            const newScenes = game.scenes.filter((s) => !before.has(s.id));
            createdSceneIds.push(...newScenes.map((s) => s.id));

            if (!mapFiles.length) {
              assert.lengthOf(newScenes, 0, "no map art on disk, so no scene should be created");
              return;
            }
            assert.lengthOf(
              newScenes,
              mapFiles.length,
              `expected one scene per map page (${mapFiles.join(", ")})`,
            );
            for (const scene of newScenes) {
              assert.isTrue(scene.name.startsWith(SCENE_PREFIX), `unexpected scene ${scene.name}`);
              // Foundry v14 keeps scene art on the scene's first level, not scene.background.
              assert.include(mapFiles, scene.initialLevel?.background?.src);
            }
          } finally {
            for (const id of createdSceneIds.splice(0)) await game.scenes.get(id)?.delete();
            for (const [scene, name] of renamed) await scene.update({ name });
          }
        });
      });
    },
    { displayName: "Blades68: Restore Imported Art macro" },
  );
}
