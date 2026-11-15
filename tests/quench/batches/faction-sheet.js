import { createdDocsTracker, requireSystemActive } from "../helpers.js";

const FACTIONS = [
  {
    name: "Quench Alpha",
    type: "faction",
    system: { tier: 1, hold: { value: [1] }, status: { value: 2 } },
  },
  {
    name: "Quench Bravo",
    type: "faction",
    system: { tier: 3, hold: { value: "1" }, status: { value: "6" } },
  },
  {
    name: "Quench Charlie",
    type: "faction",
    system: { tier: 3, hold: { value: 2 }, status: { value: [4] } },
  },
];

async function waitFor(check) {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return check();
}

export default function register(quench) {
  quench.registerBatch(
    "blades68.faction-sheet",
    (context) => {
      const { describe, it, assert, after } = context;
      const tracker = createdDocsTracker();

      after(async () => {
        await tracker.cleanup();
      });

      async function makeFactionStatus() {
        const actor = tracker.track(
          await Actor.create({ name: "Quench Faction Status", type: "factions" }),
        );
        await actor.createEmbeddedDocuments("Item", FACTIONS);
        return actor;
      }

      describe("faction Item hold/status", function () {
        it("reads stored numbers, strings and arrays as levels", async function () {
          requireSystemActive();
          const actor = await makeFactionStatus();
          const byName = (name) => actor.items.getName(name).system;

          assert.equal(byName("Quench Alpha").holdLevel, 1);
          assert.equal(byName("Quench Bravo").holdLevel, 1);
          assert.equal(byName("Quench Charlie").holdLevel, 2);
          assert.equal(byName("Quench Alpha").statusLevel, 2);
          assert.equal(byName("Quench Bravo").statusLevel, 6);
          assert.equal(byName("Quench Charlie").statusLevel, 4);
        });
      });

      describe("faction status sheet", function () {
        it("sorts by names, enemies, allies and power", async function () {
          this.timeout(10000);
          requireSystemActive();
          const actor = await makeFactionStatus();
          assert.equal(actor.system.sortBy, "names");

          const expected = {
            names: ["Quench Alpha", "Quench Bravo", "Quench Charlie"],
            enemies: ["Quench Alpha", "Quench Charlie", "Quench Bravo"],
            allies: ["Quench Bravo", "Quench Charlie", "Quench Alpha"],
            power: ["Quench Charlie", "Quench Bravo", "Quench Alpha"],
          };
          for (const [sortBy, names] of Object.entries(expected)) {
            await actor.update({ "system.sortBy": sortBy });
            const data = await actor.sheet._prepareContext();
            assert.deepEqual(
              data.factions.map((f) => f.name),
              names,
              `sortBy=${sortBy}`,
            );
          }
        });

        it("shows hold read-only, aligns numbers under pips, puts name after the track", async function () {
          this.timeout(10000);
          requireSystemActive();
          const actor = await makeFactionStatus();
          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            await waitFor(() => sheet.element?.querySelector(".faction-row"));
            const rows = [...sheet.element.querySelectorAll(".faction-row")];
            assert.lengthOf(rows, 3);
            assert.exists(sheet.element.querySelector('select[name="system.sortBy"]'));

            const charlie = rows[2];
            assert.include(charlie.querySelector(".faction-info").textContent, "Strong");
            assert.lengthOf(charlie.querySelectorAll('[data-utype="hold"]'), 0, "no hold inputs");

            const rowRect = charlie.getBoundingClientRect();
            const imgRect = charlie.querySelector(".faction-img img").getBoundingClientRect();
            assert.approximately(imgRect.height, rowRect.height, 1, "img fills row height");

            // Track sits at the same x on every row; name and tier follow it.
            const meterLefts = rows.map((row) =>
              Math.round(row.querySelector(".faction-status-meter").getBoundingClientRect().left),
            );
            assert.equal(new Set(meterLefts).size, 1, "status track lines up across rows");
            const meterRect = charlie
              .querySelector(".faction-status-meter")
              .getBoundingClientRect();
            const infoRect = charlie.querySelector(".faction-info").getBoundingClientRect();
            assert.isAtLeast(infoRect.left, meterRect.right, "name/tier right of the track");
            assert.include(charlie.querySelector(".faction-info").textContent, "Quench Charlie");

            const controls = charlie.querySelector(".faction-controls");
            assert.strictEqual(charlie.lastElementChild, controls);
            assert.exists(controls.querySelector('[data-action="bid.itemDelete"]'));
            assert.exists(controls.querySelector('[data-action="bid.itemPost"]'));
            assert.isBelow(
              rowRect.right - controls.getBoundingClientRect().right,
              20,
              "controls sit at the right edge",
            );

            const pips = [...charlie.querySelectorAll(".faction-status-meter label")];
            const numbers = [...charlie.querySelectorAll(".faction-status-meter .status-number")];
            assert.lengthOf(pips, 8);
            assert.lengthOf(numbers, 8);
            const centerX = (el) => {
              const r = el.getBoundingClientRect();
              return r.left + r.width / 2;
            };
            pips.forEach((pip, i) => {
              assert.approximately(centerX(numbers[i]), centerX(pip), 1, `number ${i} under pip`);
            });
            const pipTops = pips.map((p) => Math.round(p.getBoundingClientRect().top));
            assert.equal(new Set(pipTops).size, 1, "pips on one line");

            const checked = charlie.querySelector(".faction-status-meter input:checked");
            assert.equal(checked.value, "4");
          } finally {
            await sheet.close();
          }
        });

        it("clicking a status pip stores the new status as a number", async function () {
          this.timeout(10000);
          requireSystemActive();
          const actor = await makeFactionStatus();
          const faction = actor.items.getName("Quench Alpha");
          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            await waitFor(() => sheet.element?.querySelector(".faction-row"));
            sheet.element
              .querySelector(`[data-item-id="${faction.id}"] label[for$="-status-7"]`)
              .click();
            await waitFor(() => faction.system.statusLevel === 7);
            assert.strictEqual(faction.system.status.value, 7);
          } finally {
            await sheet.close();
          }
        });
      });

      describe("faction Item sheet", function () {
        it("edits hold from a select just above tier", async function () {
          this.timeout(10000);
          requireSystemActive();
          const actor = await makeFactionStatus();
          const faction = actor.items.getName("Quench Alpha");
          const sheet = faction.sheet;
          await sheet.render(true);
          try {
            await waitFor(() => sheet.element?.querySelector('select[name="system.hold.value"]'));
            const select = sheet.element.querySelector('select[name="system.hold.value"]');
            assert.equal(select.value, "1");
            const tierLabel = select.nextElementSibling;
            assert.equal(tierLabel.textContent.trim(), game.i18n.localize("BITD.Tier"));

            select.value = "2";
            select.dispatchEvent(new Event("change", { bubbles: true }));
            await waitFor(() => faction.system.holdLevel === 2);
            assert.equal(faction.system.holdLevel, 2);
          } finally {
            await sheet.close();
          }
        });
      });
    },
    { displayName: "Faction status sheet" },
  );
}
