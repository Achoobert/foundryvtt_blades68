import { generateRandomId } from "./compat.js";
import { openFormDialog } from "./lib/dialog-compat.js";
import { ATTRIBUTES } from "./data/attributes.js";

export class BladesHelpers {
  /**
   * Identifies duplicate items by type and returns a array of item ids to remove
   *
   * @param {Object} item_data
   * @param {Document} actor
   * @returns {Array}
   *
   */
  static removeDuplicatedItemType(item_data, actor) {
    let dupe_list = [];
    let distinct_types = [
      "crew_type",
      "crew_reputation",
      "class",
      "vice",
      "background",
      "heritage",
      "prison",
    ];
    let allowed_types = ["item"];
    let should_be_distinct = distinct_types.includes(item_data.type);
    // If the Item has the exact same name - remove it from list.
    // Remove Duplicate items from the array.
    actor.items.forEach((i) => {
      let has_double = item_data.type === i.type;
      const same_name =
        item_data.type === "trouble"
          ? i.name === item_data.name && (item_data.system?.group ?? "") === (i.system?.group ?? "")
          : i.name === item_data.name;
      if (
        (same_name || (should_be_distinct && has_double)) &&
        !allowed_types.includes(item_data.type) &&
        item_data._id !== i.id
      ) {
        dupe_list.push(i.id);
      }
    });

    return dupe_list;
  }

  /**
   * Get a nested dynamic attribute.
   * @param {Object} obj
   * @param {string} property
   */
  static getNestedProperty(obj, property) {
    return property.split(".").reduce((r, e) => {
      return r[e];
    }, obj);
  }

  /**
   * Add item functionality
   */
  static _addOwnedItem(event, actor) {
    event.preventDefault();
    const a = event.currentTarget;
    const item_type = a.dataset.itemType;

    let data = {
      name: generateRandomId(),
      type: item_type,
    };
    return actor.createEmbeddedDocuments("Item", [data]);
  }

  static getBlades68PackName(item_type) {
    return {
      class: "blades68_classes",
      ability: "blades68_abilities",
      item: "blades68_items",
      crew_type: "blades68_crew_types",
      crew_ability: "blades68_crew_abilities",
      crew_upgrade: "blades68_crew_upgrades",
      trouble: "blades68_troubles",
      vice: "blades68_vices",
      heritage: "blades68_heritages",
      background: "blades68_backgrounds",
      faction: "blades68_factions",
    }[item_type];
  }

  static getDogsPackName(item_type) {
    return {
      class: "dogs_classes",
      ability: "dogs_abilities",
      item: "dogs_items",
      crew_type: "dogs_crew_types",
      crew_ability: "dogs_crew_abilities",
      crew_upgrade: "dogs_crew_upgrades",
      vice: "dogs_vices",
      heritage: "dogs_heritages",
      background: "dogs_backgrounds",
      faction: "dogs_factions",
      npc: "dogs_npcs",
    }[item_type];
  }

  /**
   * Compendium pack that feeds the catalog for an item type under a given
   * Blades68Mode. Troubles always come from Blades '68; other types fall back to
   * the classic Blades in the Dark pack (named after the item type) when the
   * mode has no pack of its own.
   */
  static getModePackName(item_type, mode) {
    const blades68PackName = this.getBlades68PackName(item_type);
    if (item_type === "trouble" && blades68PackName) return blades68PackName;
    if (mode === "blades68" && blades68PackName) return blades68PackName;
    if (mode === "dogs") return this.getDogsPackName(item_type) ?? item_type;
    return item_type;
  }

  static async getAllItemsByType(item_type) {
    let list_of_items = [];
    let world_items = [];
    let compendium_items = [];

    if (item_type === "npc" || item_type === "crew") {
      world_items = game.actors
        .filter((e) => e.type === item_type)
        .map((e) => {
          return e;
        });
    } else {
      world_items = game.items
        .filter((e) => e.type === item_type)
        .map((e) => {
          return e;
        });
    }

    if (item_type != "crew") {
      // Which compendium pack to pull from depends on the Blades68Mode source filter: it
      // swaps the pack instead of merging both, since some playbook names collide between
      // the two rulesets (e.g. "Hound"). "imported" mode skips compendium packs entirely,
      // showing only world items so users can hand-build their own catalog.
      const sourceMode = game.settings.get("blades68", "Blades68Mode");
      if (sourceMode !== "imported") {
        const packName = this.getModePackName(item_type, sourceMode);
        let packs = game.packs.filter((e) => e.metadata.name === packName);
        let compendium_contents = await Promise.all(packs.map((pack) => pack.getDocuments()));
        for (const compendium_content of compendium_contents) {
          compendium_items = compendium_items.concat(compendium_content);
        }
      }
      list_of_items = world_items.concat(compendium_items);
    } else {
      list_of_items = world_items;
    }

    list_of_items.sort(function (a, b) {
      let nameA = a.name.toUpperCase();
      let nameB = b.name.toUpperCase();
      return nameA.localeCompare(nameB);
    });
    return list_of_items;
  }

  /* -------------------------------------------- */

  /**
   * Returns the label for attribute.
   *
   * @param {string} attribute_name
   * @returns {string}
   */
  static getAttributeLabel(attribute_name) {
    let attribute_labels = {};

    for (const [att_name, attribute] of Object.entries(ATTRIBUTES)) {
      attribute_labels[att_name] = attribute.label;
      for (const [skill_name, skill_label] of Object.entries(attribute.skills)) {
        attribute_labels[skill_name] = skill_label;
      }
    }

    return attribute_labels[attribute_name];
  }

  /**
   * Returns the label for roll type.
   *
   * @param {string} roll_name
   * @returns {string}
   */
  static getRollLabel(roll_name) {
    for (const [att_name, attribute] of Object.entries(ATTRIBUTES)) {
      if (att_name == roll_name) {
        return attribute.label;
      }
      for (const [skill_name, skill_label] of Object.entries(attribute.skills)) {
        if (skill_name == roll_name) {
          return skill_label;
        }
      }
    }

    return roll_name;
  }

  /**
   * Returns true if the attribute is an action
   *
   * @param {string} attribute_name
   * @returns {Boolean}
   */
  static isAttributeAction(attribute_name) {
    for (const attribute of Object.values(ATTRIBUTES)) {
      if (attribute_name in attribute.skills) {
        return true;
      }
    }

    return false;
  }

  /**
   * Returns true if the attribute is an attribute
   *
   * @param {string} attribute_name
   * @returns {Boolean}
   */
  static isAttributeAttribute(attribute_name) {
    return attribute_name in ATTRIBUTES;
  }

  /**
   * Transient reminder that the player owes themselves an xp mark.
   */
  static notifyXpReminder() {
    ui.notifications?.info?.(game.i18n.localize("BITD.XpReminder"));
  }

  static getProperCase(name) {
    return name.charAt(0).toUpperCase() + name.substr(1).toLowerCase();
  }

  /**
   * Clock face URL. Blades '68 mode uses industrial PNG clocks (yellow/blue);
   * sizes with no PNG (10) fall back to themed SVGs.
   */
  /**
   * Color used by clocks that are embedded in a sheet (healing, memories,
   * faction goals). "auto" tracks the Blades68Mode: red for classic Blades
   * in the Dark, yellow for the '68 progress-clock art.
   */
  static sheetClockColor() {
    try {
      const setting = game.settings.get("blades68", "ClockColor");
      if (setting && setting !== "auto") return setting;
      return game.settings.get("blades68", "Blades68Mode") === "blades68" ? "yellow" : "red";
    } catch (e) {
      return "red";
    }
  }

  static clockImageUrl(type, value, color = "black") {
    const size = String(type);
    const tick = String(value ?? 0);
    const themeColor = color || "black";
    const blades68 = game.settings.get("blades68", "Blades68Mode") === "blades68";
    if (blades68) {
      const webpColor = BladesHelpers._clockwebpColor(themeColor, size);
      if (webpColor) {
        return `systems/blades68/themes/progressclocks-68/Progress_Clock_${webpColor}_${size}-${tick}.webp`;
      }
    }
    return `systems/blades68/themes/${themeColor}/${size}clock_${tick}.svg`;
  }

  static _clockwebpColor(color, size) {
    const yellowSizes = new Set(["4", "6", "8", "12"]);
    const blueSizes = new Set(["4", "6", "12"]);
    const themeColor = (color || "").toLowerCase();
    if (themeColor === "blue" && blueSizes.has(size)) {
      return "Blue";
    }
    if (themeColor === "yellow" && yellowSizes.has(size)) {
      return "Yellow";
    }
    // No '68 webp art for this color; fall back to the SVG theme so the
    // chosen color is honored instead of being forced to yellow.
    return null;
  }

  /**
   * Creates options for faction clocks.
   *
   * @param {int[]} sizes
   *  array of possible clock sizes
   * @param {int} default_size
   *  default clock size
   * @param {int} current_size
   *  current clock size
   * @returns {string}
   *  html-formatted option string
   */
  static createListOfClockSizes(sizes, default_size, current_size) {
    let text = ``;

    sizes.forEach((size) => {
      text += `<option value="${size}"`;
      if (!current_size && size === default_size) {
        text += ` selected`;
      } else if (size === current_size) {
        text += ` selected`;
      }

      text += `>${size}</option>`;
    });

    return text;
  }

  // adds an NPC to the character as an acquaintance of neutral standing
  static async addAcquaintance(actor, acq) {
    let current_acquaintances = actor.system.acquaintances;
    let acquaintance = {
      id: acq.id,
      name: acq.name,
      description_short: acq.system.description_short,
      standing: "neutral",
    };
    let unique_id = !current_acquaintances.some((oldAcq) => {
      return oldAcq.id == acq.id;
    });
    if (unique_id) {
      await actor.update({
        system: { acquaintances: current_acquaintances.concat([acquaintance]) },
      });
    } else {
      ui.notifications.info(game.i18n.localize("BITD.log.info.SameNPC"));
    }
  }

  static async removeAcquaintance(actor, acqId) {
    let current_acquaintances = actor.system.acquaintances;
    let updated_acquaintances = current_acquaintances.filter(
      (acq) => acq._id !== acqId && acq.id !== acqId,
    );
    await actor.update({ system: { acquaintances: updated_acquaintances } });
  }

  static async importAcquaintance(actor, acqId) {
    //try to import from a compendium
    try {
      let new_actor = await game.actors.importFromCompendium(game.packs.get("blades68.npc"), acqId);
      //get the UUID of newly created actor
      let new_id = new_actor.id;
      console.log(new_id);
      //get array index of Acquaintance being updated
      let old_index = await actor.system.acquaintances.findIndex((e) => e.id == acqId);
      // update Acquaintance on actor with new UUID
      let updated_acquaintances = actor.system.acquaintances;
      updated_acquaintances[old_index].id = new_id;
      await actor.update({ system: { acquaintances: updated_acquaintances } });
      await new_actor.sheet.render(true);
    } catch (error) {
      ui.notifications.warn(game.i18n.localize("BITD.log.warn.NoNPC"));
      console.error(error);
    }
  }

  static async addCustomContact(actor) {
    const dialogContent = `
    <form>
      <div class="form-group">
        <label>Name:</label>
        <input type="text" name="name" required />
      </div>
      <div class="form-group">
        <label>Description:</label>
        <input type="text" name="description_short" />
      </div>
      <div class="form-group">
        <label>Standing:</label>
        <select name="standing">
          <option value="neutral">Neutral</option>
          <option value="friend">Friend</option>
          <option value="rival">Rival</option>
        </select>
      </div>
    </form>
  `;

    const result = await openFormDialog({
      title: "Add Custom Contact",
      content: dialogContent,
      okLabel: "Add Contact",
      cancelLabel: "Cancel",
      defaultButton: "ok",
    });

    if (!result) {
      return false;
    }

    const name = String(result.name ?? "").trim();
    if (!name) {
      ui.notifications?.warn?.("Name is required for a custom contact.");
      return false;
    }

    const newContact = {
      id: generateRandomId(),
      name,
      description_short: String(result.description_short ?? ""),
      standing: result.standing ?? "neutral",
    };

    const acquaintances = actor.system.acquaintances || [];
    acquaintances.push(newContact);
    await actor.update({ "system.acquaintances": acquaintances });
    return true;
  }

  static async addKeyPopup(actor) {
    const keyOptions = game.system.blades68Keys || [];
    const options_html = keyOptions
      .map(
        (opt) => `
      <div class="item-block">
        <input id="select-key-${opt.id}" type="checkbox" name="select_keys" value="${opt.id}">
        <label for="select-key-${opt.id}" title="${game.i18n.localize(opt.drift)}">${game.i18n.localize(opt.label)}</label>
      </div>`,
      )
      .join("");

    const dialogContent = `
      <form class="items-to-add">
        <div class="form-group">
          <label>${game.i18n.localize("BITD.CustomKey")}:</label>
          <input type="text" name="custom_key">
        </div>
        <div class="items-list add-items-list">
          <div class="item-group">
            ${options_html}
          </div>
        </div>
      </form>
    `;

    const result = await openFormDialog({
      title: game.i18n.localize("BITD.AddKey"),
      content: dialogContent,
      okLabel: game.i18n.localize("Add"),
      cancelLabel: game.i18n.localize("Cancel"),
      defaultButton: "ok",
    });

    if (!result) {
      return false;
    }

    let chosen = [];
    if (result.select_keys) {
      chosen = Array.isArray(result.select_keys) ? result.select_keys : [result.select_keys];
    }
    const customKey = String(result.custom_key ?? "").trim();
    if (customKey) {
      chosen.push(customKey);
    }

    if (!chosen.length) {
      return false;
    }

    // Use the self-healing, max-padded list (actor.system.keys.list alone may be short a
    // slot, or still carry the legacy "example" placeholder, on actors created before this fix).
    const keysList = actor.getComputedKeys();
    const emptySlotIndexes = keysList
      .map((slot, idx) => (slot.key ? null : idx))
      .filter((idx) => idx !== null);

    if (!emptySlotIndexes.length) {
      ui.notifications?.warn?.("No empty Key slots are available.");
      return false;
    }

    if (chosen.length > emptySlotIndexes.length) {
      ui.notifications?.warn?.(
        `Only ${emptySlotIndexes.length} Key slot(s) available; extra selections were ignored.`,
      );
      chosen = chosen.slice(0, emptySlotIndexes.length);
    }

    chosen.forEach((key, i) => {
      keysList[emptySlotIndexes[i]].key = key;
    });

    await actor.update({ "system.keys.list": keysList });
    return true;
  }

  /**
   * Allowed deadlock outcomes for a Key id (catalog entry), or [] for custom/unknown Keys.
   * @param {string} keyId
   * @returns {string[]}
   */
  static getDeadlockedKeysFor(keyId) {
    const opt = (game.system.blades68Keys || []).find((k) => k.id === keyId);
    return opt?.deadlockedKeys ? [...opt.deadlockedKeys] : [];
  }

  /**
   * Open a single-choice popup to pick which deadlock a Key resolves into.
   * On confirm: sets deadlocked + deadlocked_to. On cancel: leaves the slot unlocked.
   * @param {Actor} actor
   * @param {number} slotIndex
   * @returns {Promise<boolean>}
   */
  static async deadlockKeyPopup(actor, slotIndex) {
    const keysList = actor.getComputedKeys();
    const slot = keysList[slotIndex];
    if (!slot?.key) {
      ui.notifications?.warn?.("Choose a Key before deadlocking it.");
      return false;
    }

    const deadlockOptions = this.getDeadlockedKeysFor(slot.key);
    const escapeHtml = (value) => foundry.utils.escapeHTML(String(value ?? ""));
    const options_html = deadlockOptions
      .map(
        (opt, i) => `
      <div class="item-block">
        <input id="select-deadlock-${i}" type="radio" name="select_deadlock" value="${escapeHtml(opt)}">
        <label for="select-deadlock-${i}">${escapeHtml(opt)}</label>
      </div>`,
      )
      .join("");

    const dialogContent = `
      <form class="items-to-add">
        <div class="form-group">
          <label>${game.i18n.localize("BITD.CustomDeadlock")}:</label>
          <input type="text" name="custom_deadlock">
        </div>
        <div class="items-list add-items-list">
          <div class="item-group">
            ${options_html || `<p class="notes">${game.i18n.localize("BITD.NoCatalogDeadlocks")}</p>`}
          </div>
        </div>
      </form>
    `;

    const result = await openFormDialog({
      title: game.i18n.localize("BITD.ChooseDeadlock"),
      content: dialogContent,
      okLabel: game.i18n.localize("Add"),
      cancelLabel: game.i18n.localize("Cancel"),
      defaultButton: "ok",
    });

    if (!result) {
      return false;
    }

    const custom = String(result.custom_deadlock ?? "").trim();
    const chosen = custom || String(result.select_deadlock ?? "").trim();
    if (!chosen) {
      return false;
    }

    keysList[slotIndex].deadlocked = true;
    keysList[slotIndex].deadlocked_to = chosen;
    await actor.update({ "system.keys.list": keysList });
    return true;
  }

  /**
   * Clear a slot's deadlock flag and deadlocked_to value.
   * @param {Actor} actor
   * @param {number} slotIndex
   * @returns {Promise<boolean>}
   */
  static async clearKeyDeadlock(actor, slotIndex) {
    const keysList = actor.getComputedKeys();
    if (!keysList[slotIndex]) {
      return false;
    }
    keysList[slotIndex].deadlocked = false;
    keysList[slotIndex].deadlocked_to = "";
    await actor.update({ "system.keys.list": keysList });
    return true;
  }

  static async getSourcedItemsByType(item_type) {
    const limited_items = await this.getAllItemsByType(item_type);
    return limited_items;
  }

  static async getItemByType(item_type, item_id) {
    let game_items = await this.getAllItemsByType(item_type);
    let item = game_items.find((item) => item.id === item_id);
    return item;
  }

  static async getPlaybookAcquaintances(actor_type, selected_playbook) {
    let all_acquaintances = await this.getSourcedItemsByType("npc");
    let playbook_acquaintances = [];
    if (actor_type == "character") {
      playbook_acquaintances = all_acquaintances.filter(
        (i) => i.system.associated_class === selected_playbook,
      );
    } else if (actor_type == "crew") {
      playbook_acquaintances = all_acquaintances.filter(
        (i) => i.system.associated_crew_type === selected_playbook,
      );
    }
    return playbook_acquaintances;
  }

  static async import_pb_contacts(actor, playbook) {
    // Blades '68 playbooks list their contacts in setup data; BitD ones use NPC docs.
    if ((await this.generatePlaybookContacts(actor, playbook)) !== null) return;
    const pb_type = await actor.type;
    const pb_actor = await this.getPlaybookAcquaintances(pb_type, playbook);
    const LM = pb_actor.length;
    let i = 0;
    while (i < LM) {
      const new_acq = pb_actor[i];
      await this.addAcquaintance(actor, new_acq);
      i++;
    }
  }

  /**
   * Load Blades '68 crew contact setup (cached). Returns null if unavailable.
   * @returns {Promise<object|null>}
   */
  static async getCrewSetup() {
    if (this._crewSetupCache !== undefined) {
      return this._crewSetupCache;
    }
    try {
      const setupUrl = foundry.utils.getRoute(
        "systems/blades68/module/data/blades68-crew-setup.json",
      );
      this._crewSetupCache = await (await fetch(setupUrl)).json();
    } catch (err) {
      console.error("Failed to load blades68-crew-setup.json", err);
      this._crewSetupCache = null;
    }
    return this._crewSetupCache;
  }

  /**
   * Create NPC actors for a Blades '68 crew type and link them as acquaintances.
   * Idempotent: keeps existing contacts; creates only missing names from the setup list.
   * @param {Actor} actor - crew actor
   * @param {string} crewTypeName - embedded crew_type item name (e.g. "Dealers")
   * @returns {Promise<number>} number of new contacts created
   */
  static async generateCrewTypeContacts(actor, crewTypeName) {
    if (!actor || actor.type !== "crew" || !crewTypeName) {
      return 0;
    }

    const allSetup = await this.getCrewSetup();
    const crewSetup = allSetup?.[crewTypeName];
    if (!crewSetup?.contacts?.length) {
      return 0;
    }

    return this.createSetupContacts(actor, crewSetup.contacts, {
      associated_crew_type: crewTypeName,
    });
  }

  /**
   * Load Blades '68 playbook setup (cached). Returns null if unavailable.
   * @returns {Promise<object|null>}
   */
  static async getPlaybookSetup() {
    if (this._playbookSetupCache !== undefined) {
      return this._playbookSetupCache;
    }
    try {
      const setupUrl = foundry.utils.getRoute(
        "systems/blades68/module/data/blades68-playbook-setup.json",
      );
      this._playbookSetupCache = await (await fetch(setupUrl)).json();
    } catch (err) {
      console.error("Failed to load blades68-playbook-setup.json", err);
      this._playbookSetupCache = null;
    }
    return this._playbookSetupCache;
  }

  /**
   * Create NPC actors for a Blades '68 playbook and link them as acquaintances.
   * Only runs in Blades68 mode, since BitD playbooks like Hound share class names.
   * Idempotent: keeps existing contacts; creates only missing names from the setup list.
   * @param {Actor} actor - character actor
   * @param {string} className - embedded class item name (e.g. "Demon")
   * @returns {Promise<number|null>} number of new contacts created, or null when no setup applies
   */
  static async generatePlaybookContacts(actor, className) {
    if (!actor || actor.type !== "character" || !className) {
      return null;
    }
    if (game.settings.get("blades68", "Blades68Mode") !== "blades68") {
      return null;
    }

    const allSetup = await this.getPlaybookSetup();
    const playbookSetup = allSetup?.[className];
    if (!playbookSetup?.contacts?.length) {
      return null;
    }

    return this.createSetupContacts(actor, playbookSetup.contacts, {
      associated_class: className,
    });
  }

  /**
   * Create NPC actors for setup contacts the actor doesn't already have, in
   * PC_contacts/<actor name>, and link them as acquaintances.
   * @param {Actor} actor
   * @param {{name: string, description_short?: string}[]} contacts
   * @param {object} systemData - extra NPC system data (e.g. associated_class)
   * @returns {Promise<number>} number of new contacts created
   */
  static async createSetupContacts(actor, contacts, systemData) {
    const existing = foundry.utils.deepClone(actor.system.acquaintances ?? []);
    const existingNames = new Set(
      existing
        .map((acq) =>
          String(acq?.name ?? "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    );
    const missing = contacts.filter((c) => {
      const name = String(c?.name ?? "").trim();
      return name && !existingNames.has(name.toLowerCase());
    });
    if (!missing.length) {
      return 0;
    }

    const actorFolder = await this.getPcContactsFolder(actor);

    const npcData = missing.map((c) => ({
      name: c.name,
      type: "npc",
      folder: actorFolder.id,
      system: {
        description_short: c.description_short ?? "",
        ...systemData,
      },
    }));
    const createdNpcs = await Actor.createDocuments(npcData);
    // createDocuments doesn't promise input order; keep the setup list order on the sheet.
    const order = new Map(npcData.map((d, i) => [d.name, i]));
    createdNpcs.sort((a, b) => order.get(a.name) - order.get(b.name));

    const acquaintances = existing;
    for (const npc of createdNpcs) {
      acquaintances.push({
        id: npc.id,
        name: npc.name,
        description_short: npc.system.description_short,
        standing: "neutral",
      });
    }
    await actor.update({ "system.acquaintances": acquaintances });
    return createdNpcs.length;
  }

  /**
   * Find or create the PC_contacts/<actor name> folder that holds an actor's generated contacts.
   * @param {Actor} actor
   * @returns {Promise<Folder>}
   */
  static async getPcContactsFolder(actor) {
    let rootFolder = game.folders.find(
      (f) => f.type === "Actor" && f.name === "PC_contacts" && !f.folder,
    );
    if (!rootFolder) {
      rootFolder = await Folder.create({ name: "PC_contacts", type: "Actor" });
    }

    let actorFolder = game.folders.find(
      (f) => f.type === "Actor" && f.name === actor.name && f.folder === rootFolder.id,
    );
    if (!actorFolder) {
      actorFolder = await Folder.create({ name: actor.name, type: "Actor", folder: rootFolder.id });
    }
    return actorFolder;
  }

  /**
   * Blades '68 Hull setup: give the "On Program" vice, add a 4-segment Suspicion clock and a
   * Controller NPC to contacts, and link both from the vice description.
   * Idempotent: reuses an existing vice/contacts by name and only appends links once.
   * @param {Actor} actor - character actor that just gained the Hull class
   */
  /**
   * Load every class from the system's class packs, current mode's pack first,
   * so a name lookup prefers the class the world is actually using.
   */
  static async loadCompendiumClasses() {
    const mode = game.settings.get("blades68", "Blades68Mode");
    const packNames = [
      this.getModePackName("class", mode),
      "blades68_classes",
      "dogs_classes",
      "class",
    ];
    const classes = [];
    for (const name of new Set(packNames)) {
      const pack = game.packs.get(`blades68.${name}`);
      if (!pack) continue;
      classes.push(...(await pack.getDocuments()));
    }
    return classes;
  }

  /**
   * Add any active effects the compendium class has that the actor's embedded
   * class item is missing (e.g. a Hull embedded before its Drain effects
   * existed). Existing effects are never changed or removed.
   * @returns {Promise<number>} how many effects were added
   */
  static async syncClassEffectsFromCompendium(actor, compendiumClasses = null) {
    if (actor?.type !== "character") return 0;
    const owned = actor.items.filter((i) => i.type === "class");
    if (!owned.length) return 0;
    compendiumClasses ??= await this.loadCompendiumClasses();

    let added = 0;
    for (const item of owned) {
      const sourceUuid = item._stats?.compendiumSource;
      const source =
        (sourceUuid && compendiumClasses.find((c) => c.uuid === sourceUuid)) ||
        compendiumClasses.find((c) => c.name === item.name);
      if (!source) continue;
      const missing = source.effects
        .filter((effect) => !item.effects.has(effect.id))
        .map((effect) => effect.toObject());
      if (!missing.length) continue;
      await item.createEmbeddedDocuments("ActiveEffect", missing, { keepId: true });
      added += missing.length;
    }
    return added;
  }

  static async setupHullOnProgram(actor) {
    if (!actor || actor.type !== "character") {
      return;
    }
    if (game.settings.get("blades68", "Blades68Mode") !== "blades68") {
      return;
    }

    let vice = actor.items.find((i) => i.type === "vice" && i.name === "On Program");
    if (!vice) {
      const pack = game.packs.get("blades68.blades68_vices");
      const source = await pack?.getDocument("8CVCPqlGi5TcvUwU");
      if (!source) {
        console.warn("blades68 | On Program vice not found in blades68.blades68_vices");
        return;
      }
      [vice] = await actor.createEmbeddedDocuments("Item", [source.toObject()]);
    }

    const acquaintances = foundry.utils.deepClone(actor.system.acquaintances ?? []);
    const findContact = (name) =>
      acquaintances.find(
        (acq) =>
          String(acq?.name ?? "")
            .trim()
            .toLowerCase() === name.toLowerCase(),
      );

    const wanted = [
      { name: "Suspicion", type: "🕛 clock", system: { type: 4, value: 0 } },
      { name: "Controller", type: "npc", system: { associated_class: "Hull" } },
    ];
    const missing = wanted.filter((data) => !findContact(data.name));
    if (missing.length) {
      const folder = await this.getPcContactsFolder(actor);
      const created = await Actor.createDocuments(
        missing.map((data) => ({ ...data, folder: folder.id })),
      );
      for (const doc of created) {
        acquaintances.push({
          id: doc.id,
          name: doc.name,
          description_short: doc.system.description_short ?? "",
          standing: "neutral",
        });
      }
      await actor.update({ "system.acquaintances": acquaintances });
    }

    const clockId = findContact("Suspicion")?.id;
    const controllerId = findContact("Controller")?.id;
    const description = vice.system.description ?? "";
    if (clockId && controllerId && !description.includes(`@UUID[Actor.${clockId}]`)) {
      await vice.update({
        "system.description": `${description}<p>@UUID[Actor.${clockId}]{Suspicion} · @UUID[Actor.${controllerId}]{Controller}</p>`,
      });
    }
  }

  static async addCrew(actor, dropped_crew) {
    let current_crew = actor.system.crew;
    let new_crew = {
      id: dropped_crew.id,
      name: dropped_crew.name,
      description: dropped_crew.system.description,
      img: dropped_crew.img,
    };

    let unique_id = !current_crew.some((oldAcq) => {
      return oldAcq.id == dropped_crew.id;
    });

    if (unique_id) {
      actor.update({ system: { crew: [new_crew] } });
    } else {
      ui.notifications.info(game.i18n.localize("BITD.log.info.SameCrew"));
    }
  }

  static async removeCrew(actor, crewId) {
    let current_crew = actor.system.crew;
    let updated_crew = current_crew.filter((acq) => acq._id !== crewId && acq.id !== crewId);
    await actor.update({ system: { crew: updated_crew } });
  }

  /**
   * Groups items by their system.class property.
   * Items without a class are grouped under "General".
   *
   * @param {Array} item_list - Array of item objects
   * @returns {Object} Object with class names as keys and arrays of items as values
   */
  static groupItemsByClass(item_list) {
    let grouped_items = {};
    let generics = [];

    const addToGroup = (key, item) => {
      if (!(key in grouped_items) || !Array.isArray(grouped_items[key])) {
        grouped_items[key] = [];
      }
      grouped_items[key].push(item);
    };

    for (const item of item_list) {
      // Crew upgrades store ownership on system.crew_type; abilities/gear use system.class.
      const classVal = foundry.utils.getProperty(item, "system.class");
      const crewTypeVal = foundry.utils.getProperty(item, "system.crew_type");

      if (classVal) {
        addToGroup(classVal, item);
      } else if (crewTypeVal && crewTypeVal.trim() !== "") {
        // crew_type may be a comma-separated list (e.g. "Shadows, Smugglers")
        // so the upgrade shows under every listed crew type's group.
        crewTypeVal
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .forEach((t) => addToGroup(t, item));
      } else {
        generics.push(item);
      }
    }

    // Generics first (they apply to everyone), then the class groups alphabetically.
    let sorted = {};
    if (generics.length > 0) {
      sorted["General"] = generics;
    }
    Object.keys(grouped_items)
      .sort()
      .forEach((key) => {
        sorted[key] = grouped_items[key];
      });

    return sorted;
  }

  /**
   * Removes the class prefix from an item name.
   * e.g., "(Cutter) Not to be Trifled With" -> "Not to be Trifled With"
   *
   * @param {string} name - The item name
   * @returns {string} The name without the class prefix
   */
  static trimClassFromName(name) {
    return name.replace(/^\([^)]*\)\s*/, "");
  }

  /**
   * Strips HTML tags from a string.
   *
   * @param {string} html - HTML string to strip
   * @returns {string} Plain text without HTML tags
   */
  static stripHtml(html) {
    if (!html) return "";
    let doc = new DOMParser().parseFromString(html, "text/html");
    return doc.body.textContent || "";
  }
}
