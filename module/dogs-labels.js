/* global Hooks, game, foundry */

/**
 * Dogs in the Bark renames a few core terms. When Blades68Mode is "dogs", point the
 * shared BITD.* keys at the DOGS.* strings so every sheet, roll card, and popup that
 * already localizes BITD.* picks up the dog wording without template changes.
 * The mode setting requires a reload, so applying this once at i18nInit is enough.
 */
export const DOGS_LABEL_OVERRIDES = {
  "BITD.SkillsTinker": "DOGS.SkillsUtilize",
  "BITD.SkillsTinkerContext": "DOGS.SkillsUtilizeContext",
  "BITD.SkillsSkirmish": "DOGS.SkillsScrap",
  "BITD.SkillsSkirmishContext": "DOGS.SkillsScrapContext",
  "BITD.Coin": "DOGS.Scraps",
  "BITD.Coins": "DOGS.Scraps",
  "BITD.Heritage": "DOGS.Breed",
  "TYPES.Item.heritage": "DOGS.Breed",
};

export function applyDogsLabels(i18n = game.i18n) {
  const translations = i18n.translations;
  for (const [target, source] of Object.entries(DOGS_LABEL_OVERRIDES)) {
    const value = foundry.utils.getProperty(translations, source);
    if (typeof value === "string") foundry.utils.setProperty(translations, target, value);
  }
}

export function registerDogsLabelHooks() {
  Hooks.once("i18nInit", () => {
    let mode;
    try {
      mode = game.settings.get("blades68", "Blades68Mode");
    } catch (err) {
      return;
    }
    if (mode === "dogs") applyDogsLabels();
  });
}
