/* global game, Actor */
import { createdDocsTracker, requireSystemActive, SYSTEM_ID } from "../helpers.js";
import {
  SHEET_THEME_SETTINGS,
  SheetThemeConfig,
} from "/systems/blades68/module/apps/sheet-theme-config.js";

const rootVar = (name) => document.documentElement.style.getPropertyValue(name).trim();

export default function register(quench) {
  quench.registerBatch(
    "blades68.sheet-theme",
    (context) => {
      const { describe, it, assert, before, after } = context;
      const tracker = createdDocsTracker();
      const saved = {};

      before(async () => {
        requireSystemActive();
        for (const key of SHEET_THEME_SETTINGS) saved[key] = game.settings.get(SYSTEM_ID, key);
      });

      after(async function () {
        // Each write is a server round trip, so restore what changed in parallel.
        await Promise.all(
          Object.entries(saved)
            .filter(([key, value]) => String(game.settings.get(SYSTEM_ID, key)) !== String(value))
            .map(([key, value]) => game.settings.set(SYSTEM_ID, key, value)),
        );
        await tracker.cleanup();
      });

      describe("menu", function () {
        it("moves every theme setting out of the plain settings list", function () {
          for (const key of SHEET_THEME_SETTINGS) {
            const setting = game.settings.settings.get(`${SYSTEM_ID}.${key}`);
            assert.isOk(setting, `${key} registered`);
            assert.isFalse(setting.config, `${key} hidden from the settings list`);
            assert.equal(setting.scope, "world");
          }
        });

        it("registers a GM-only menu whose window shows every setting", async function () {
          const menu = game.settings.menus.get(`${SYSTEM_ID}.sheetThemeMenu`);
          assert.isOk(menu, "menu registered");
          assert.isTrue(menu.restricted);
          const app = new SheetThemeConfig();
          await app.render(true);
          try {
            for (const key of SHEET_THEME_SETTINGS) {
              assert.isOk(app.element.querySelector(`[name="${key}"]`), `${key} field`);
            }
            const text = [...app.element.querySelectorAll("label, .hint, option, legend")]
              .map((node) => node.textContent.trim())
              .filter((line) => line.startsWith("BITD."));
            assert.isEmpty(text, "labels, hints and choices are localized");
          } finally {
            await app.close();
          }
        });

        it("Reset empties the coin, text box and checkbox colors", async function () {
          await game.settings.set(SYSTEM_ID, "CoinColor", "#ff0000");
          await game.settings.set(SYSTEM_ID, "FieldColor", "#0000ff");
          const app = new SheetThemeConfig();
          await app.render(true);
          try {
            assert.equal(String(app.values.CoinColor), "#ff0000");
            await SheetThemeConfig._onResetDefault.call(app);
            for (const key of ["CoinColor", "FieldColor", "FieldTextColor", "CheckboxColor"]) {
              assert.equal(app.values[key], "", key);
            }
          } finally {
            await app.close();
            await game.settings.set(SYSTEM_ID, "CoinColor", null);
            await game.settings.set(SYSTEM_ID, "FieldColor", null);
          }
        });

        it("hides the custom icon pickers until Custom is picked", async function () {
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "pill");
          const app = new SheetThemeConfig();
          await app.render(true);
          try {
            const group = app.element.querySelector('[data-custom-for="PipIconStyle"]');
            assert.isTrue(group.classList.contains("hidden"));
            const select = app.element.querySelector('[name="PipIconStyle"]');
            select.value = "custom";
            select.dispatchEvent(new Event("change"));
            assert.isFalse(group.classList.contains("hidden"));
          } finally {
            await app.close();
          }
        });
      });

      describe("applying to the page", function () {
        it("sets and clears the highlight and text colors", async function () {
          await game.settings.set(SYSTEM_ID, "HighlightColor", "#00ff00");
          await game.settings.set(SYSTEM_ID, "TextColor", "#112233");
          assert.equal(rootVar("--b68-highlight"), "#00ff00");
          assert.equal(rootVar("--b68-text"), "#112233");
          await game.settings.set(SYSTEM_ID, "HighlightColor", null);
          await game.settings.set(SYSTEM_ID, "TextColor", null);
          assert.equal(rootVar("--b68-highlight"), "");
          assert.equal(rootVar("--b68-text"), "");
        });

        it("sets and clears the coin, text box and checkbox colors", async function () {
          const fields = [
            ["FieldColor", "--b68-field-bg", "b68-has-field-bg", "#101010"],
            ["FieldTextColor", "--b68-field-text", "b68-has-field-text", "#202020"],
            ["CheckboxColor", "--b68-checkbox", "b68-has-checkbox", "#303030"],
          ];
          const root = document.documentElement;
          await game.settings.set(SYSTEM_ID, "CoinColor", "#ff0000");
          assert.equal(rootVar("--b68-coin"), "#ff0000");
          for (const [key, cssVar, cls, value] of fields) {
            await game.settings.set(SYSTEM_ID, key, value);
            assert.equal(rootVar(cssVar), value, cssVar);
            assert.isTrue(root.classList.contains(cls), cls);
          }
          await game.settings.set(SYSTEM_ID, "CoinColor", null);
          assert.equal(rootVar("--b68-coin"), "");
          for (const [key, cssVar, cls] of fields) {
            await game.settings.set(SYSTEM_ID, key, null);
            assert.equal(rootVar(cssVar), "", cssVar);
            assert.isFalse(root.classList.contains(cls), cls);
          }
        });

        it("colors coins apart from pips, and text boxes and checkboxes", async function () {
          await game.settings.set(SYSTEM_ID, "SheetTheme", "dark");
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "pill");
          await game.settings.set(SYSTEM_ID, "HighlightColor", "#00ff00");
          await game.settings.set(SYSTEM_ID, "CoinColor", "#ff0000");
          await game.settings.set(SYSTEM_ID, "FieldColor", "#0000ff");
          await game.settings.set(SYSTEM_ID, "FieldTextColor", "#ffff00");
          await game.settings.set(SYSTEM_ID, "CheckboxColor", "#ff00ff");
          const actor = tracker.track(
            await Actor.create({
              name: "Quench Theme Colors PC",
              type: "character",
              system: { coins: 1, stress: { value: 1 } },
            }),
          );
          await actor.sheet.render(true);
          try {
            const el = actor.sheet.element;
            const css = (sel, prop) => {
              const node = el.querySelector(sel);
              assert.isOk(node, sel);
              return getComputedStyle(node).getPropertyValue(prop).trim();
            };
            assert.equal(css('.coins-hands label[for$="-hands-1"]', "--pip-color"), "#ff0000");
            assert.equal(
              css('.character-stress label[for$="-stress-1"]', "--pip-color"),
              "#00ff00",
            );
            const harm = el.querySelector('input[name="system.harm.light.one"]');
            assert.isOk(harm, "harm text box");
            assert.equal(getComputedStyle(harm).backgroundColor, "rgb(0, 0, 255)");
            assert.equal(getComputedStyle(harm).color, "rgb(255, 255, 0)");
            const box = el.querySelector('input[type="checkbox"]');
            assert.isOk(box, "a checkbox");
            assert.equal(
              getComputedStyle(box).getPropertyValue("--checkbox-checked-color").trim(),
              "#ff00ff",
            );
            assert.equal(
              getComputedStyle(box).getPropertyValue("--checkbox-background-color").trim(),
              "#0000ff",
            );
          } finally {
            await actor.sheet.close();
          }
          for (const key of [
            "HighlightColor",
            "CoinColor",
            "FieldColor",
            "FieldTextColor",
            "CheckboxColor",
          ]) {
            await game.settings.set(SYSTEM_ID, key, null);
          }
        });

        it("uses a custom coin icon only when Coin Icon is Custom", async function () {
          await game.settings.set(SYSTEM_ID, "CoinIconCustom", "icons/svg/coins.svg");
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "bar");
          assert.include(rootVar("--b68-coin-icon-choice"), "gold-bar.svg");
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "custom");
          assert.include(rootVar("--b68-coin-icon-choice"), "icons/svg/coins.svg");
        });

        it("leaves the coin choice unset on Auto so the game mode picks it", async function () {
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "meat");
          assert.include(rootVar("--b68-coin-icon-choice"), "meat.svg");
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "auto");
          assert.equal(rootVar("--b68-coin-icon-choice"), "");
        });

        it("puts the custom pip class on sheets and the icon on the page", async function () {
          await game.settings.set(SYSTEM_ID, "PipIconCustom", "icons/svg/skull.svg");
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "custom");
          assert.include(rootVar("--b68-custom-pip-icon"), "icons/svg/skull.svg");
          const actor = tracker.track(
            await Actor.create({ name: "Quench Theme PC", type: "character" }),
          );
          await actor.sheet.render(true);
          try {
            const el = actor.sheet.element;
            assert.isTrue(el.classList.contains("custom-icons"));
            assert.isFalse(el.classList.contains("sharp-icons"));
          } finally {
            await actor.sheet.close();
          }
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "pill");
          assert.equal(rootVar("--b68-custom-pip-icon"), "", "cleared when not Custom");
        });
      });
    },
    { displayName: "blades68: sheet theme" },
  );
}
