/* global Actor, Hooks */
import { createdDocsTracker, requireSystemActive } from "../helpers.js";
import { bladesRoll } from "/systems/blades68/module/blades-roll.js";

function waitForNextChatMessage() {
  return new Promise((resolve) => {
    Hooks.once("createChatMessage", (msg) => resolve(msg));
  });
}

export default function register(quench) {
  quench.registerBatch(
    "blades68.chat-cards",
    (context) => {
      const { describe, it, assert, after } = context;
      const tracker = createdDocsTracker();

      after(async () => {
        // Foundry animates each new chat message into the notification pane
        // (~350ms) and then looks the card up again by id. Deleting the message
        // mid-animation makes that lookup return null and throws an unhandled
        // "Cannot set properties of null (setting 'hidden')" in core, which
        // fails the whole Cypress run. Let the animation finish first.
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await tracker.cleanup();
      });

      describe("action-roll chat card", function () {
        it('shows the localized skill name after a skill roll (regression: §5.11 "show skill used in chat card")', async function () {
          this.timeout(10000);
          requireSystemActive();
          const actor = tracker.track(
            await Actor.create({ name: "Quench Chat Card PC", type: "character" }),
          );
          await actor.update({ "system.attributes.insight.skills.hunt.value": 2 });

          const wait = waitForNextChatMessage();
          await actor.rollAttribute("hunt", 0, "risky", "standard", "");
          const msg = await wait;

          assert.include(
            msg.content,
            "chat-label",
            "expected a .chat-label div in the chat card content",
          );
          assert.include(
            msg.content,
            "Hunt",
            'expected the localized skill name "Hunt" to appear in the chat card',
          );

          // Also check the rendered chat log DOM, in case the markup is correct
          // but CSS hides or collapses it.
          await new Promise((resolve) => setTimeout(resolve, 500));
          const el = document.querySelector(`[data-message-id="${msg.id}"] .chat-label`);
          assert.exists(el, "expected .chat-label element to exist in the rendered chat log DOM");

          const style = window.getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          assert.notEqual(style.display, "none", "chat-label should not be display:none");
          assert.isAbove(rect.height, 0, "chat-label should have nonzero rendered height");
          assert.equal(
            el.textContent.trim(),
            "Hunt",
            "chat-label text should be the localized skill name",
          );
        });
      });

      describe("clock roll chat cards", function () {
        for (const [rollName, label, clockWord] of [
          ["BITD.LongTermProject", "Long-Term Project", "project clock"],
          ["BITD.Healing", "Healing", "healing clock"],
        ]) {
          it(`${label} roll says how many clock segments to mark`, async function () {
            this.timeout(10000);
            requireSystemActive();

            const wait = waitForNextChatMessage();
            await bladesRoll(2, rollName, "", "", "");
            const msg = await wait;
            tracker.track(msg);

            assert.include(msg.content, label, "expected the roll label in the chat card");
            assert.match(
              msg.content,
              new RegExp(`Mark <strong>[1235]</strong> on (the|your) ${clockWord}`),
              "expected the clock text with a 1/2/3/5 segment count",
            );
          });
        }
      });

      describe("downtime roll cards show the source action or attribute", function () {
        for (const [rollName, source, sourceLabel, stress] of [
          ["BITD.GatherInformation", "prowl", "Prowl", ""],
          ["BITD.LongTermProject", "command", "Command", ""],
          ["BITD.Vice", "insight", "Insight", 9],
          ["BITD.ReduceHeat", "sway", "Sway", ""],
          ["BITD.AcquireAsset", "consort", "Consort", ""],
        ]) {
          it(`${rollName} card shows "${sourceLabel}" in the small stripe`, async function () {
            this.timeout(10000);
            requireSystemActive();

            const wait = waitForNextChatMessage();
            await bladesRoll(2, rollName, "", "", "", stress, 1, null, source);
            const msg = await wait;
            tracker.track(msg);

            assert.match(
              msg.content,
              new RegExp(`label-stripe-chat-small">\\s*${sourceLabel}\\s*</div>`),
              `expected "${sourceLabel}" in the small label stripe`,
            );
          });
        }

        it("healing card has no source stripe", async function () {
          this.timeout(10000);
          requireSystemActive();

          const wait = waitForNextChatMessage();
          await bladesRoll(2, "BITD.Healing", "", "", "");
          const msg = await wait;
          tracker.track(msg);

          assert.notInclude(msg.content, "label-stripe-chat-small");
        });
      });
    },
    { displayName: "Chat cards" },
  );
}
