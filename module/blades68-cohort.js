/* global Hooks, game, foundry */

/**
 * Blades '68 cohorts (book p.93-95) use different gang type names and a
 * different edge/flaw list than Blades in the Dark.
 *
 * Gang types keep their BitD keys (Adepts, Rooks, ...) so saved cohorts keep
 * working; only the labels change, the same way dogs-labels.js renames terms.
 * Edges and flaws are a different set, so CohortItemData swaps the lists in
 * prepareDerivedData() when the world is in Blades68 mode.
 */
export const B68_COHORT_LABEL_OVERRIDES = {
  "BITD.GangTypeAdepts": "B68.GangTypeEggheads",
  "BITD.GangTypeAdeptsDescription": "B68.GangTypeEggheadsDescription",
  "BITD.GangTypeRooks": "B68.GangTypeHustlers",
  "BITD.GangTypeRooksDescription": "B68.GangTypeHustlersDescription",
  "BITD.GangTypeRovers": "B68.GangTypeRunners",
  "BITD.GangTypeRoversDescription": "B68.GangTypeRunnersDescription",
  "BITD.GangTypeSkulks": "B68.GangTypeInfiltrators",
  "BITD.GangTypeSkulksDescription": "B68.GangTypeInfiltratorsDescription",
  "BITD.GangTypeThugs": "B68.GangTypeMuscle",
  "BITD.GangTypeThugsDescription": "B68.GangTypeMuscleDescription",
  "BITD.FlawsPrincipledDescription": "B68.FlawsPrincipledDescription",
};

const entry = (prefix, key) => ({
  label: `${prefix}${key}`,
  description: `${prefix}${key}Description`,
  selected: false,
});

const buildList = (prefixByKey) =>
  Object.fromEntries(Object.entries(prefixByKey).map(([key, prefix]) => [key, entry(prefix, key)]));

/** Edges from p.94, in book order. */
export function b68EdgesList() {
  return buildList({
    Fearsome: "BITD.Edges",
    Independent: "BITD.Edges",
    Loyal: "BITD.Edges",
    Resourceful: "B68.Edges",
    Tenacious: "BITD.Edges",
    Vigilant: "B68.Edges",
  });
}

/** Flaws from p.94, plus Mutinous (p.95: an unpaid cut makes a cohort Mutinous). */
export function b68FlawsList() {
  return buildList({
    Clumsy: "B68.Flaws",
    Hedonistic: "B68.Flaws",
    Panicky: "B68.Flaws",
    Principled: "BITD.Flaws",
    Ruthless: "B68.Flaws",
    Superstitious: "B68.Flaws",
    Mutinous: "B68.Flaws",
  });
}

/**
 * Build the Blades68 list, keeping each stored `selected` flag. A stored entry
 * that is selected but not in the B68 list (an old BitD "Wild" pick) is kept so
 * it does not silently disappear from the sheet.
 */
export function mergeCohortList(b68List, stored = {}) {
  const merged = b68List;
  for (const [key, value] of Object.entries(stored ?? {})) {
    if (merged[key]) {
      merged[key].selected = Boolean(value?.selected);
    } else if (value?.selected) {
      merged[key] = { ...value };
    }
  }
  return merged;
}

export function isBlades68Mode() {
  try {
    return game.settings.get("blades68", "Blades68Mode") === "blades68";
  } catch (err) {
    return false;
  }
}

export function applyB68CohortLabels(i18n = game.i18n) {
  const translations = i18n.translations;
  for (const [target, source] of Object.entries(B68_COHORT_LABEL_OVERRIDES)) {
    const value = foundry.utils.getProperty(translations, source);
    if (typeof value === "string") foundry.utils.setProperty(translations, target, value);
  }
}

export function registerB68CohortLabelHooks() {
  Hooks.once("i18nInit", () => {
    if (isBlades68Mode()) applyB68CohortLabels();
  });
}
