const SYSTEM_ID = "blades68";

/** Every sheet theme setting, in the order the Sheet Theme window shows them. */
export const SHEET_THEME_SETTINGS = [
  "SheetTheme",
  "SheetBackgroundColor",
  "SheetBackgroundOpacity",
  "HighlightColor",
  "TextColor",
  "ClockColor",
  "PipIconStyle",
  "PipIconCustom",
  "CoinIconStyle",
  "CoinIconCustom",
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
 * GM window for the sheet look: theme, background, highlight and text colors,
 * clock color, and the pip and coin icons. Save writes every setting at once;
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
    position: { width: 560, height: "auto" },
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
    const field = (key) => {
      const s = setting(key);
      return { name: key, label: s.name, hint: s.hint, value: this.values[key] ?? "" };
    };
    const opacity = setting("SheetBackgroundOpacity");
    return {
      ...context,
      sheetTheme: { ...field("SheetTheme"), choices: setting("SheetTheme").choices },
      backgroundColor: field("SheetBackgroundColor"),
      backgroundOpacity: { ...field("SheetBackgroundOpacity"), ...opacity.range },
      highlightColor: field("HighlightColor"),
      textColor: field("TextColor"),
      clockColor: { ...field("ClockColor"), choices: setting("ClockColor").choices },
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
        this.setPosition({ height: "auto" });
      });
    }
  }

  static async _onResetDefault() {
    for (const key of SHEET_THEME_SETTINGS) {
      this.values[key] = game.settings.settings.get(`${SYSTEM_ID}.${key}`).default ?? "";
    }
    // ColorField settings keep their default on the field, not the setting.
    this.values.SheetBackgroundColor = "#3b3b3b";
    this.values.HighlightColor = "";
    this.values.TextColor = "";
    this.render();
  }

  static async _onSubmit(event, form, formData) {
    const data = formData.object;
    const color = (value) => (value ? String(value) : null);
    const updates = {
      SheetTheme: data.SheetTheme,
      SheetBackgroundColor: color(data.SheetBackgroundColor) ?? "#3b3b3b",
      SheetBackgroundOpacity: Number(data.SheetBackgroundOpacity),
      HighlightColor: color(data.HighlightColor),
      TextColor: color(data.TextColor),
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
