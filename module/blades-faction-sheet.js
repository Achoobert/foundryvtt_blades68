import { BladesSheetV2 } from "./blades-sheet-v2.js";
import { FACTION_SORT_CHOICES } from "./data/faction.js";

// One entry per status pip, indexed by statusLevel (0 = defeated ... 7 = allies).
const STATUS_STEPS = [
  { value: 0, label: "", name: "BITD.Defeated", tone: "defeated" },
  { value: 1, label: "-3", name: "BITD.AtWar", tone: "negative" },
  { value: 2, label: "-2", name: "BITD.Enemies", tone: "negative" },
  { value: 3, label: "-1", name: "BITD.Adversaries", tone: "negative" },
  { value: 4, label: "0", name: "BITD.Neutral", tone: "neutral" },
  { value: 5, label: "+1", name: "BITD.Associates", tone: "positive" },
  { value: 6, label: "+2", name: "BITD.Friends", tone: "positive" },
  { value: 7, label: "+3", name: "BITD.Allies", tone: "positive" },
];

// Primary order for each sortBy choice; ties fall back to name.
const FACTION_SORTS = {
  names: () => 0,
  enemies: (a, b) => a.statusLevel - b.statusLevel,
  allies: (a, b) => b.statusLevel - a.statusLevel,
  power: (a, b) => b.tier - a.tier || b.holdLevel - a.holdLevel,
};

export class BladesFactionSheet extends BladesSheetV2 {
  static DEFAULT_OPTIONS = {
    classes: [...super.DEFAULT_OPTIONS.classes, "blades68", "faction"],
    position: { width: 730, height: "auto" },
    actions: {
      "bid.updateBox": BladesFactionSheet._onUpdateBox,
    },
  };

  static PARTS = {
    body: { template: "systems/blades68/templates/faction-sheet.html", scrollable: [""] },
  };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const sortBy = this.actor.system.sortBy;
    const byName = (a, b) => a.name.localeCompare(b.name, game.i18n.lang);
    const compare = FACTION_SORTS[sortBy] ?? FACTION_SORTS.names;

    const factions = this.actor.items
      .filter((item) => item.type === "faction")
      .map((item) => {
        const { statusLevel, holdLevel } = item.system;
        const status = STATUS_STEPS[statusLevel];
        return {
          ...item.toObject(),
          tier: Number(item.system.tier) || 0,
          statusLevel,
          holdLevel,
          holdLabel: holdLevel === 2 ? "BITD.Strong" : "BITD.Weak",
          statusName: status.name,
          statusTone: status.tone,
        };
      })
      .sort((a, b) => compare(a, b) || byName(a, b));

    return {
      ...ctx,
      actor: this.actor,
      document: this.document,
      _id: this.actor.id,
      id: this.actor.id,
      name: this.actor.name,
      img: this.actor.img,
      system: this.actor.system,

      factions,
      statusSteps: STATUS_STEPS,
      sortOptions: FACTION_SORT_CHOICES,
      owner: this.actor.isOwner,
      editable: this.isEditable,
      cssClass: this.isEditable ? "editable" : "locked",
      isGM: game.user.isGM,
    };
  }

  static async _onUpdateBox(event, target) {
    event.preventDefault();
    const itemId = target.dataset.item;
    const updateType = target.dataset.utype;
    const updateValue = Number(target.dataset.value);
    if (!itemId || updateType !== "status") {
      console.log("bid.updateBox: missing item id or unrecognized utype", target.dataset);
      return;
    }
    const update = { _id: itemId, system: { [updateType]: { value: updateValue } } };
    await this.actor.updateEmbeddedDocuments("Item", [update]);
  }
}
