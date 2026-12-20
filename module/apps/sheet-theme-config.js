const SYSTEM_ID = "blades68";

/** Every sheet theme setting, in the order the Sheet Theme window shows them. */
export const SHEET_THEME_SETTINGS = [
  "SheetTheme",
  "SheetBackgroundColor",
  "SheetBackgroundOpacity",
  "HighlightColor",
  "CoinColor",
  "TextColor",
  "FieldColor",
  "FieldTextColor",
  "CheckboxColor",
  "ClockColor",
  "PipIconStyle",
  "PipIconCustom",
  "CoinIconStyle",
  "CoinIconCustom",
];

/** Color settings where empty means "use the theme's own color". */
const NULLABLE_COLORS = [
  "HighlightColor",
  "CoinColor",
  "TextColor",
  "FieldColor",
  "FieldTextColor",
  "CheckboxColor",
];

export const PIP_ICON_CHOICES = {
  pill: "BITD.Settings.PipIconStyle.Pill",
  sharp: "BITD.Settings.PipIconStyle.Sharp",
  meat: "BITD.Settings.PipIconStyle.Meat",
  plain: "BITD.Settings.PipIconStyle.Plain",
  square: "BITD.Settings.PipIconStyle.Square",
  custom: "BITD.Settings.Custom",
};

/** "auto" keeps the per-mode coin (meat in Dogs, gold bar in BitD, stack otherwise). */
export const COIN_ICON_CHOICES = {
  auto: "BITD.Settings.CoinIconStyle.Auto",
  stack: "BITD.Settings.CoinIconStyle.Stack",
  bar: "BITD.Settings.CoinIconStyle.Bar",
  meat: "BITD.Settings.CoinIconStyle.Meat",
  custom: "BITD.Settings.Custom",
};

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * GM window for the sheet look: theme, background, highlight, coin and text
 * colors, text box and checkbox colors, clock color, and the pip and coin icons. Save writes every setting at once;
 * open sheets redraw through each setting's onChange.
 */
export class SheetThemeConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "blades68-sheet-theme",
    tag: "form",
    classes: ["blades68-sheet-theme"],
    window: {
      title: "BITD.SheetTheme.Title",
      icon: "fas fa-palette",
      resizable: true,
    },
    // Fixed height; the content scrolls (see scss/import/sheet-theme.scss).
    position: { width: 560, height: 720 },
    form: {
      handler: SheetThemeConfig._onSubmit,
      submitOnChange: false,
      closeOnSubmit: true,
    },
    actions: {
      resetDefault: SheetThemeConfig._onResetDefault,
    },
  };

  static PARTS = {
    form: { template: `systems/${SYSTEM_ID}/templates/apps/sheet-theme.html` },
  };

  /** Working values, so Reset can fill the form without saving. */
  values = Object.fromEntries(
    SHEET_THEME_SETTINGS.map((key) => [key, game.settings.get(SYSTEM_ID, key)]),
  );

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const setting = (key) => game.settings.settings.get(`${SYSTEM_ID}.${key}`);
    // Settings register during init, which can run before translations load,
    // so names, hints and choices may still be keys. Localize them here.
    const t = (text) => (text ? game.i18n.localize(text) : "");
    const choices = (key) =>
      Object.fromEntries(Object.entries(setting(key).choices).map(([k, v]) => [k, t(v)]));
    const field = (key) => {
      const s = setting(key);
      return { name: key, label: t(s.name), hint: t(s.hint), value: this.values[key] ?? "" };
    };
    const opacity = setting("SheetBackgroundOpacity");
    return {
      ...context,
      sheetTheme: { ...field("SheetTheme"), choices: choices("SheetTheme") },
      backgroundColor: field("SheetBackgroundColor"),
      backgroundOpacity: { ...field("SheetBackgroundOpacity"), ...opacity.range },
      highlightColor: field("HighlightColor"),
      coinColor: field("CoinColor"),
      textColor: field("TextColor"),
      fieldColor: field("FieldColor"),
      fieldTextColor: field("FieldTextColor"),
      checkboxColor: field("CheckboxColor"),
      clockColor: { ...field("ClockColor"), choices: choices("ClockColor") },
      pipIcon: { ...field("PipIconStyle"), choices: PIP_ICON_CHOICES },
      pipCustom: { ...field("PipIconCustom"), hidden: this.values.PipIconStyle !== "custom" },
      coinIcon: { ...field("CoinIconStyle"), choices: COIN_ICON_CHOICES },
      coinCustom: { ...field("CoinIconCustom"), hidden: this.values.CoinIconStyle !== "custom" },
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    // Show each custom icon picker only while its style is "Custom".
    for (const styleName of ["PipIconStyle", "CoinIconStyle"]) {
      const select = this.element.querySelector(`[name="${styleName}"]`);
      const group = this.element.querySelector(`[data-custom-for="${styleName}"]`);
      select?.addEventListener("change", () => {
        group?.classList.toggle("hidden", select.value !== "custom");
      });
    }
  }

  static async _onResetDefault() {
    for (const key of SHEET_THEME_SETTINGS) {
      this.values[key] = game.settings.settings.get(`${SYSTEM_ID}.${key}`).default ?? "";
    }
    // ColorField settings keep their default on the field, not the setting.
    this.values.SheetBackgroundColor = "#3b3b3b";
    for (const key of NULLABLE_COLORS) this.values[key] = "";
    this.render();
  }

  static async _onSubmit(event, form, formData) {
    const data = formData.object;
    const color = (value) => (value ? String(value) : null);
    const updates = {
      SheetTheme: data.SheetTheme,
      SheetBackgroundColor: color(data.SheetBackgroundColor) ?? "#3b3b3b",
      SheetBackgroundOpacity: Number(data.SheetBackgroundOpacity),
      ...Object.fromEntries(NULLABLE_COLORS.map((key) => [key, color(data[key])])),
      ClockColor: data.ClockColor,
      PipIconStyle: data.PipIconStyle,
      PipIconCustom: data.PipIconCustom ?? "",
      CoinIconStyle: data.CoinIconStyle,
      CoinIconCustom: data.CoinIconCustom ?? "",
    };
    for (const [key, value] of Object.entries(updates)) {
      if (value === game.settings.get(SYSTEM_ID, key)) continue;
      await game.settings.set(SYSTEM_ID, key, value);
    }
  }
}
