/* global canvas, game */
import { requireSystemActive } from "../helpers.js";

const MACRO_PACK = "blades68.shattered-isles-names-macro";
const RANDOM_NPC_MACRO = "rNdNpcMacroSi68x";
const FOLDER_NAME = "Random Basic NPC";

async function cleanup(actor) {
  if (!actor) return;
  const tokens = canvas?.scene?.tokens.filter((t) => t.actorId === actor.id) ?? [];
  if (tokens.length) {
    await canvas.scene.deleteEmbeddedDocuments(
      "Token",
      tokens.map((t) => t.id),
    );
  }
  await actor.sheet?.close();
  await actor.delete();
}

export default function register(quench) {
  quench.registerBatch(
    "blades68.shattered-isles-npc",
    (context) => {
      const { describe, it, assert, before } = context;

      describe("Shattered Isles random NPC", function () {
        let api;

        before(function () {
          requireSystemActive();
          api = game.blades.names;
        });

        it("exposes createBasicNpc, createRandomNpc and applyRandomName", function () {
          assert.isFunction(api.createBasicNpc);
          assert.isFunction(api.createRandomNpc);
          assert.isFunction(api.applyRandomName);
        });

        it("Random NPC macro is in the compendium", async function () {
          const macro = await game.packs.get(MACRO_PACK).getDocument(RANDOM_NPC_MACRO);
          assert.isOk(macro);
          assert.include(macro.command, "createRandomNpc");
          const res = await fetch(macro.img);
          assert.isTrue(res.ok, `${macro.img} should load (got ${res.status})`);
        });

        it("creates a linked, named npc with flavor notes in the NPC folder", async function () {
          const actor = await api.createRandomNpc({ render: false });
          try {
            assert.isOk(actor, "actor created");
            assert.equal(actor.type, "npc");
            assert.match(actor.name, /\S+ \S+/, "given + family name");
            assert.isTrue(actor.prototypeToken.actorLink);
            assert.equal(actor.prototypeToken.name, actor.name);
            assert.equal(actor.folder?.name, FOLDER_NAME);
            assert.equal(actor.folder?.type, "Actor");
            assert.match(actor.system.notes, /Look: .+/, "flavor written to notes");
            if (canvas?.scene) {
              const token = canvas.scene.tokens.find((t) => t.actorId === actor.id);
              assert.isOk(token, "token placed on scene");
              assert.isTrue(token.actorLink);
            }
          } finally {
            await cleanup(actor);
          }
        });

        it("reuses the NPC folder", async function () {
          const opts = { render: false, placeOnScene: false };
          const a = await api.createBasicNpc({ ...opts, culture: "akoros", gender: "female" });
          const b = await api.createBasicNpc({ ...opts, culture: "skovlan", gender: "male" });
          try {
            assert.equal(a.folder.id, b.folder.id);
            assert.lengthOf(
              game.folders.filter((f) => f.type === "Actor" && f.name === FOLDER_NAME),
              1,
            );
          } finally {
            await cleanup(a);
            await cleanup(b);
          }
        });

        it("actor namer with nothing selected creates an NPC", async function () {
          canvas?.tokens?.releaseAll();
          const before = new Set(game.actors.map((a) => a.id));
          await api.applyRandomName("akoros", "male", "actor");
          const created = game.actors.filter((a) => !before.has(a.id));
          try {
            assert.lengthOf(created, 1);
            assert.equal(created[0].folder?.name, FOLDER_NAME);
          } finally {
            for (const actor of created) await cleanup(actor);
          }
        });
      });
    },
    { displayName: "Shattered Isles random NPC" },
  );
}
