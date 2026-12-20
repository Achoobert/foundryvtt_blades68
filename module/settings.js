import { attachExistingImportedImages } from "./pdf-import/attach-existing-images.js";
import { ensureXpTriggersJournal, rerenderBlades68Sheets } from "./xp-triggers.js";
import {
  COIN_ICON_CHOICES,
  PIP_ICON_CHOICES,
  SheetThemeConfig,
} from "./apps/sheet-theme-config.js";

export const registerSystemSettings = function () {
  game.settings.register("blades68", "Blades68Mode", {
    name: game.i18n.localize("BITD.Settings.Blades68.Name"),
    hint: game.i18n.localize("BITD.Settings.Blades68.Hint"),
    config: true,
    scope: "world",
    type: String,
    choices: {
      bitd: game.i18n.localize("BITD.Settings.Blades68.BladesInTheDark"),
      blades68: game.i18n.localize("BITD.Settings.Blades68.Blades68"),
      dogs: game.i18n.localize("BITD.Settings.Blades68.DogsInTheBark"),
      imported: game.i18n.localize("BITD.Settings.Blades68.ImportedOnly"),
    },
    default: "blades68",
    requiresReload: true,
  });

  game.settings.register("blades68", "ShowKeys", {
    name: game.i18n.localize("BITD.Settings.ShowKeys.Name"),
    hint: game.i18n.localize("BITD.Settings.ShowKeys.Hint"),
    config: true,
    default: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  registerSheetThemeSettings();

  game.settings.register("blades68", "tokenAutoRotateDefaultApplied", {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register("blades68", "existingImagesImported", {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register("blades68", "PauseAnimation", {
    name: game.i18n.localize("BITD.Settings.PauseAnimation.Name"),
    hint: game.i18n.localize("BITD.Settings.PauseAnimation.Hint"),
    config: true,
    scope: "world",
    type: String,
    choices: {
      vhs: game.i18n.localize("BITD.Settings.PauseAnimation.VHS"),
      bluetime: game.i18n.localize("BITD.Settings.PauseAnimation.Bluetime"),
      vanilla: game.i18n.localize("BITD.Settings.PauseAnimation.Vanilla"),
      classic: game.i18n.localize("BITD.Settings.PauseAnimation.Classic"),
    },
    default: "bluetime",

    onChange: () => ui.pause?.render(),
  });

  game.settings.register("blades68", "GambitsMax", {
    name: game.i18n.localize("BITD.Settings.GambitsMax.Name"),
    hint: game.i18n.localize("BITD.Settings.GambitsMax.Hint"),
    config: true,
    scope: "world",
    type: Number,
    range: { min: 0, max: 12, step: 1 },
    default: 0,
  });

  game.settings.register("blades68", "ActionRoll", {
    name: game.i18n.localize("BITD.Settings.Action.Name"),
    hint: game.i18n.localize("BITD.Settings.Action.Hint"),
    config: true,
    default: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "ThreatRoll", {
    name: game.i18n.localize("BITD.Settings.Threat.Name"),
    hint: game.i18n.localize("BITD.Settings.Threat.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "RollNotes", {
    name: game.i18n.localize("BITD.Settings.RollNotes.Name"),
    hint: game.i18n.localize("BITD.Settings.RollNotes.Hint"),
    config: true,
    default: false,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
  });

  game.settings.register("blades68", "PushYourself", {
    name: game.i18n.localize("BITD.Settings.Push.Name"),
    hint: game.i18n.localize("BITD.Settings.Push.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "DeepCutLoad", {
    name: game.i18n.localize("BITD.Settings.Load.Name"),
    hint: game.i18n.localize("BITD.Settings.Load.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "ClockXP", {
    name: game.i18n.localize("BITD.Settings.ClockXP.Name"),
    hint: game.i18n.localize("BITD.Settings.ClockXP.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "CustomXpTriggers", {
    name: game.i18n.localize("BITD.Settings.CustomXpTriggers.Name"),
    hint: game.i18n.localize("BITD.Settings.CustomXpTriggers.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    onChange: async (value) => {
      if (value) await ensureXpTriggersJournal();
      rerenderBlades68Sheets();
    },
  });

  game.settings.register("blades68", "Edge", {
    name: game.i18n.localize("BITD.Settings.Edge.Name"),
    hint: game.i18n.localize("BITD.Settings.Edge.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("blades68", "PublicClocks", {
    name: game.i18n.localize("BITD.Settings.PublicClocks.Name"),
    hint: game.i18n.localize("BITD.Settings.PublicClocks.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });
};

/** Sheets redraw once after a burst of setting changes (the theme window saves several). */
const rerenderThemedSheets = foundry.utils.debounce(rerenderBlades68Sheets, 50);

function onThemeChange() {
  applySheetTheme();
  rerenderThemedSheets();
}

/**
 * Sheet look: theme, colors, clock color, and pip and coin icons. None of these
 * show in the plain settings list; the GM edits them in the Sheet Theme window.
 */
function registerSheetThemeSettings() {
  const { ColorField } = foundry.data.fields;
  const localizeChoices = (choices) =>
    Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, game.i18n.localize(v)]));

  game.settings.registerMenu("blades68", "sheetThemeMenu", {
    name: game.i18n.localize("BITD.SheetTheme.Title"),
    label: game.i18n.localize("BITD.SheetTheme.Button"),
    hint: game.i18n.localize("BITD.SheetTheme.MenuHint"),
    icon: "fas fa-palette",
    type: SheetThemeConfig,
    restricted: true,
  });

  game.settings.register("blades68", "SheetTheme", {
    name: game.i18n.localize("BITD.Settings.SheetTheme.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetTheme.Hint"),
    config: false,
    scope: "world",
    type: String,
    choices: {
      classic: game.i18n.localize("BITD.Settings.SheetTheme.Classic"),
      light: game.i18n.localize("BITD.Settings.SheetTheme.Light"),
      dark: game.i18n.localize("BITD.Settings.SheetTheme.Dark"),
    },
    default: "dark",
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "SheetBackgroundColor", {
    name: game.i18n.localize("BITD.Settings.SheetBackgroundColor.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetBackgroundColor.Hint"),
    config: false,
    scope: "world",
    type: new ColorField({ initial: "#3b3b3b" }),
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "SheetBackgroundOpacity", {
    name: game.i18n.localize("BITD.Settings.SheetBackgroundOpacity.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetBackgroundOpacity.Hint"),
    config: false,
    scope: "world",
    type: Number,
    range: { min: 0, max: 1, step: 0.05 },
    default: 0.65,
    onChange: onThemeChange,
  });

  // Empty means "use the theme's own color".
  game.settings.register("blades68", "HighlightColor", {
    name: game.i18n.localize("BITD.Settings.HighlightColor.Name"),
    hint: game.i18n.localize("BITD.Settings.HighlightColor.Hint"),
    config: false,
    scope: "world",
    type: new ColorField({ nullable: true, initial: null }),
    onChange: onThemeChange,
  });

  // Coins, text boxes and checkboxes. Empty means "use the theme's own color";
  // an empty Coin Color follows the Pip Color (HighlightColor).
  for (const key of ["CoinColor", "TextColor", "FieldColor", "FieldTextColor", "CheckboxColor"]) {
    game.settings.register("blades68", key, {
      name: game.i18n.localize(`BITD.Settings.${key}.Name`),
      hint: game.i18n.localize(`BITD.Settings.${key}.Hint`),
      config: false,
      scope: "world",
      type: new ColorField({ nullable: true, initial: null }),
      onChange: onThemeChange,
    });
  }

  game.settings.register("blades68", "ClockColor", {
    name: game.i18n.localize("BITD.Settings.ClockColor.Name"),
    hint: game.i18n.localize("BITD.Settings.ClockColor.Hint"),
    config: false,
    scope: "world",
    type: String,
    choices: {
      auto: game.i18n.localize("BITD.Settings.ClockColor.Auto"),
      black: game.i18n.localize("BITD.Colors.Black"),
      blue: game.i18n.localize("BITD.Colors.Blue"),
      green: game.i18n.localize("BITD.Colors.Green"),
      grey: game.i18n.localize("BITD.Colors.Grey"),
      red: game.i18n.localize("BITD.Colors.Red"),
      white: game.i18n.localize("BITD.Colors.White"),
      yellow: game.i18n.localize("BITD.Colors.Yellow"),
    },
    default: "auto",
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "PipIconStyle", {
    name: game.i18n.localize("BITD.Settings.PipIconStyle.Name"),
    hint: game.i18n.localize("BITD.Settings.PipIconStyle.Hint"),
    config: false,
    scope: "world",
    type: String,
    choices: localizeChoices(PIP_ICON_CHOICES),
    default: "pill",
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "PipIconCustom", {
    name: game.i18n.localize("BITD.Settings.PipIconCustom.Name"),
    hint: game.i18n.localize("BITD.Settings.PipIconCustom.Hint"),
    config: false,
    scope: "world",
    type: String,
    default: "",
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "CoinIconStyle", {
    name: game.i18n.localize("BITD.Settings.CoinIconStyle.Name"),
    hint: game.i18n.localize("BITD.Settings.CoinIconStyle.Hint"),
    config: false,
    scope: "world",
    type: String,
    choices: localizeChoices(COIN_ICON_CHOICES),
    default: "auto",
    onChange: onThemeChange,
  });

  game.settings.register("blades68", "CoinIconCustom", {
    name: game.i18n.localize("BITD.Settings.CoinIconCustom.Name"),
    hint: game.i18n.localize("BITD.Settings.CoinIconCustom.Hint"),
    config: false,
    scope: "world",
    type: String,
    default: "",
    onChange: onThemeChange,
  });
}

const COIN_ICON_PATHS = {
  stack: "systems/blades68/styles/assets/icons/money-stack.svg",
  bar: "systems/blades68/styles/assets/icons/gold-bar.svg",
  meat: "systems/blades68/styles/assets/icons/meat.svg",
};

/**
 * CSS url() for a file path. Made absolute so it resolves against the server
 * root, not the system stylesheet that reads the custom property.
 */
function cssUrl(path) {
  if (!path) return null;
  const href = /^(https?:|data:|\/)/.test(path) ? path : foundry.utils.getRoute(path);
  return `url("${href.replace(/"/g, "%22")}")`;
}

/** [setting, root custom property, root class] for text box and checkbox colors. */
const FIELD_COLORS = [
  ["FieldColor", "--b68-field-bg", "b68-has-field-bg"],
  ["FieldTextColor", "--b68-field-text", "b68-has-field-text"],
  ["CheckboxColor", "--b68-checkbox", "b68-has-checkbox"],
];

function setRootVar(name, value) {
  const root = document.documentElement.style;
  if (value) root.setProperty(name, value);
  else root.removeProperty(name);
}

/**
 * Push the theme settings into CSS custom properties on the page root, where
 * every system sheet reads them (see scss/import/mixin.scss, coins.scss and the
 * theme files).
 */
export function applySheetTheme() {
  const get = (key) => game.settings.get("blades68", key);

  const hex = get("SheetBackgroundColor") || "#3b3b3b";
  const opacity = get("SheetBackgroundOpacity") ?? 0.65;
  setRootVar("--blades68-sheet-bg", foundry.utils.Color.from(hex).toRGBA(opacity));

  setRootVar("--b68-highlight", get("HighlightColor") || null);
  setRootVar("--b68-text", get("TextColor") || null);
  setRootVar("--b68-coin", get("CoinColor") || null);

  // Text boxes and checkboxes take their color from Foundry's own --input-*
  // and --checkbox-* properties, which have no fallback we can name. So the
  // override in field-colors.scss only turns on while its root class is set.
  const root = document.documentElement;
  for (const [key, cssVar, cls] of FIELD_COLORS) {
    const value = get(key) || null;
    setRootVar(cssVar, value);
    root.classList.toggle(cls, !!value);
  }

  const pipCustom = get("PipIconStyle") === "custom" ? get("PipIconCustom") : "";
  setRootVar("--b68-custom-pip-icon", cssUrl(pipCustom));

  // "auto" leaves it unset so the per-mode coin in coin-icons.scss shows.
  const coinStyle = get("CoinIconStyle");
  const coinPath = coinStyle === "custom" ? get("CoinIconCustom") : COIN_ICON_PATHS[coinStyle];
  setRootVar("--b68-coin-icon-choice", cssUrl(coinPath));
}

export function overrideTokenAutoRotateDefault() {
  const tokenAutoRotate = game.settings.settings.get("core.tokenAutoRotate");
  if (!tokenAutoRotate) return;
  tokenAutoRotate.default = false;
  if (tokenAutoRotate.type) tokenAutoRotate.type.initial = false;
}

export async function applyTokenAutoRotateDefault() {
  if (!game.user.isGM) return;
  if (!game.settings.settings.has("core.tokenAutoRotate")) return;
  if (game.settings.get("blades68", "tokenAutoRotateDefaultApplied")) return;
  await game.settings.set("core", "tokenAutoRotate", false);
  await game.settings.set("blades68", "tokenAutoRotateDefaultApplied", true);
}

export async function importExistingImagesOnce() {
  if (!game.user.isGM) return;
  if (game.settings.get("blades68", "existingImagesImported")) return;
  try {
    await attachExistingImportedImages();
  } catch (err) {
    console.error("blades68 | Failed to import previously-uploaded faction/map images:", err);
  }
  await game.settings.set("blades68", "existingImagesImported", true);
}
