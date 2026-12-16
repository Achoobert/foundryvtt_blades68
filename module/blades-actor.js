import { bladesRoll } from "./blades-roll.js";
import { BladesHelpers } from "./blades-helpers.js";
import { openFormDialog } from "./lib/dialog-compat.js";
import { buildDiceRowHtml, wireDiceRow } from "./lib/dice-row.js";

export class BladesActor extends Actor {
  static async create(data, options = {}) {
    data.prototypeToken = data.prototypeToken || {};

    switch (data.type) {
      case "character":
      case "crew":
      case "\uD83D\uDD5B clock":
      case "npc":
      case "factions":
        data.prototypeToken.actorLink = true;
        break;
    }

    return super.create(data, options);
  }

  getRollData() {
    const rollData = super.getRollData();

    rollData.dice_amount = this.getAttributeDiceToThrow();

    return rollData;
  }

  /**
   * Lowest of insight/prowess/resolve (first one wins on a tie). Indulge
   * Vice rolls this attribute.
   * @returns {string}
   */
  getWeakestAttribute() {
    const dice = this.getAttributeDiceToThrow();
    return ["insight", "prowess", "resolve"].reduce((low, name) =>
      Number(dice[name] ?? 0) < Number(dice[low] ?? 0) ? name : low,
    );
  }

  getAttributeDiceToThrow() {
    let dice_amount = {};
    dice_amount["BITD.Vice"] = 4;

    for (var attribute_name in this.system.attributes) {
      dice_amount[attribute_name] = this.system.attributes[attribute_name].bonus;
      for (var skill_name in this.system.attributes[attribute_name].skills) {
        dice_amount[skill_name] = parseInt(
          this.system.attributes[attribute_name].skills[skill_name]["value"],
        );

        if (dice_amount[skill_name] > 0) {
          dice_amount[attribute_name]++;
        }
      }

      dice_amount["BITD.Vice"] = Math.min(
        dice_amount["insight"],
        dice_amount["prowess"],
        dice_amount["resolve"],
      );
    }

    return dice_amount;
  }

  _getCrewActor() {
    const crewInfo = this.system?.crew?.[0];
    if (!crewInfo?.id) return null;
    const crewActor = game.actors.get(crewInfo.id);
    return crewActor ?? null;
  }

  async rollAttributePopup(attribute_name, defaultDice = 0) {
    let attribute_label = BladesHelpers.getRollLabel(attribute_name);

    const sanitizedDefaultDice = (() => {
      const numeric = Number(defaultDice);
      if (Number.isNaN(numeric)) return 0;
      return Math.max(0, Math.min(Math.floor(numeric), 10));
    })();

    let current_tier = 0;
    let current_gambits = 0;
    try {
      const crewActor = this._getCrewActor();
      const parsedTier = Number(crewActor?.system?.tier);
      current_tier = Number.isFinite(parsedTier) ? parsedTier : 0;
      const parsedGambits = Number(crewActor?.system?.gambits?.value);
      current_gambits = Number.isFinite(parsedGambits) ? parsedGambits : 0;
    } catch (error) {
      console.warn("No Crew is attached to the Actor.");
      console.error(error);
    }

    const actionRollEnabled = game.settings.get("blades68", "ActionRoll");

    // The dice row shows the absolute pool, but everything downstream works in
    // modifiers, so the row writes `mod` as (chosen - base).
    const basePool = (() => {
      if (sanitizedDefaultDice > 0) return sanitizedDefaultDice;
      try {
        const pool = Number(this.getRollData()?.dice_amount?.[attribute_name]);
        if (!Number.isFinite(pool)) return sanitizedDefaultDice;
        return Math.max(0, Math.min(10, Math.floor(pool)));
      } catch (error) {
        return sanitizedDefaultDice;
      }
    })();

    let content = `
        <form class="bitd-roll-dialog">
          ${buildDiceRowHtml({ base: basePool, name: "dicePool" })}
          <input type="hidden" id="mod" name="mod" value="0">`;
    if (BladesHelpers.isAttributeAction(attribute_name)) {
      const rollOptionsHtml = this._buildRollOptionsHtml(current_gambits);
      content += `
            <input type="hidden" id="pos" name="pos" value="risky">
            <input type="hidden" id="fx" name="fx" value="standard">
            <input type="hidden" id="rollSelection" name="rollSelection" value="actionRoll">
        <fieldset class="form-group" style="display:grid; gap:0.5em;">
          <legend>Downtime Actions</legend>`;
      if (game.settings.get("blades68", "ThreatRoll")) {
        content += `
          <div style="display:grid; grid-template-columns:auto auto auto auto; gap:0.5em 1em; align-items:center;">
            <span>${game.i18n.localize("BITD.ThreatRoll")}</span>
            <span><label>${game.i18n.localize("BITD.Position")}:</label> <select id="pos2" name="pos2"><option value="risky" selected>${game.i18n.localize("BITD.PositionRisky")}</option><option value="desperate">${game.i18n.localize("BITD.PositionDesperate")}</option></select></span>
            <span><label>${game.i18n.localize("BITD.ExtraThreats")}:</label> <select id="extraThreats" name="extraThreats">${Array(
              6,
            )
              .fill()
              .map((item, i) => `<option value="${i}">${i}</option>`)
              .join("")}</select></span>
            <button type="button" class="bitd-inline-roll" data-roll-for="threatRoll">${game.i18n.localize("BITD.Roll")}</button>
          </div>`;
      }
      content += `
          <div style="display:grid; grid-template-columns:auto auto auto auto; column-gap:0.5em; row-gap:0.4em; align-items:center;">
            <button type="button" class="bitd-inline-roll" data-roll-for="gatherInfo"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.GatherInformation")}</button>
            <span style="grid-column:2 / 5;"></span>
            <button type="button" class="bitd-inline-roll" data-roll-for="acquireAsset"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.AcquireAsset")}</button>
            <label style="margin:0; justify-self:end; white-space:nowrap;">${game.i18n.localize("BITD.CrewTier")}:</label>
            <select id="tier" name="tier" style="width:auto; min-width:4.5em; justify-self:start;"><option value="${current_tier}" selected disabled hidden>${current_tier}</option>${Array(
              5,
            )
              .fill()
              .map((item, i) => `<option value="${i}">${i}</option>`)
              .join("")}</select>
            <span></span>
            <button type="button" class="bitd-inline-roll" data-roll-for="reduceHeat"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.ReduceHeat")}</button>
            <span style="grid-column:2 / 5;"></span>
            <button type="button" class="bitd-inline-roll" data-roll-for="longTermProject"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.LongTermProject")}</button>
          </div>
        </fieldset>
        ${actionRollEnabled ? this._buildPositionEffectTable(rollOptionsHtml) : rollOptionsHtml}
            `;
    } else {
      if (BladesHelpers.isAttributeAttribute(attribute_name)) {
        // Attribute rolls cover two very different things, so each gets its
        // own dice button rather than a single footer "Roll".
        content += `
            <input type="hidden" id="rollSelection" name="rollSelection" value="resistanceRoll">
            <fieldset class="roll-options-reminder bitd-roll-choice" style="margin-top:0.5em;">
              <legend>${game.i18n.localize("BITD.Downtime")}</legend>
              <button type="button" class="bitd-inline-roll" data-roll-for="indulgeVice"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.IndulgeVice")}</button>
              <p style="margin:0.3em 0 0;">${game.i18n.localize("BITD.RollIndulgeViceHint")}</p>
            </fieldset>
            <fieldset class="roll-options-reminder bitd-roll-choice" style="margin-top:0.5em;">
              <legend>${game.i18n.localize("BITD.Score")}</legend>
              <button type="button" class="bitd-inline-roll" data-roll-for="resistanceRoll"><i class="fa-solid fa-dice"></i> ${game.i18n.localize("BITD.Resistance")}</button>
              <p style="margin:0.3em 0 0;">${game.i18n.localize("BITD.RollOptionResist")}</p>
              <p style="margin:0.3em 0 0;">${game.i18n.localize("BITD.RollResistHint")}</p>
            </fieldset>`;
      } else if (attribute_name === "BITD.Vice") {
        content += `
            <fieldset class="roll-options-reminder" style="margin-top:0.5em;">
              <legend>${game.i18n.localize("BITD.IndulgeVice")}</legend>
              <p style="margin:0;">${game.i18n.localize("BITD.RollOptionIndulgeVice")}</p>
            </fieldset>`;
      }
      content += `
            <input  id="pos" name="pos" type="hidden" value="">
			<input  id="pos2" name="pos2" type="hidden" value="">
            <input id="fx" name="fx" type="hidden" value="">`;
    }
    const showNotes = (() => {
      try {
        return Boolean(game.settings.get("blades68", "RollNotes"));
      } catch (err) {
        return false;
      }
    })();
    content += showNotes
      ? `
        <div class="form-group">
          <label>${game.i18n.localize("BITD.Notes")}:</label>
          <input id="note" name="note" type="text" value="">
        </div><br/>
       </form>
      `
      : `
        <input id="note" name="note" type="hidden" value="">
       </form>
      `;
    const dialogResult = await openFormDialog({
      title: `${game.i18n.localize("BITD.Roll")} ${game.i18n.localize(attribute_label)}`,
      content,
      okLabel: game.i18n.localize("BITD.Roll"),
      hideOkButton:
        (actionRollEnabled && BladesHelpers.isAttributeAction(attribute_name)) ||
        BladesHelpers.isAttributeAttribute(attribute_name),
      onRender: (form, submit) => this._wireRollDialog(form, submit),
    });

    if (!dialogResult) {
      return;
    }

    const rollSelection = dialogResult.rollSelection ?? "actionRoll";
    const applyActionOptions = rollSelection === "actionRoll";

    const optionNotes = [];
    let bonusDice = 0;
    if (applyActionOptions) {
      if (dialogResult.optAssist) {
        bonusDice += 1;
        optionNotes.push(game.i18n.localize("BITD.RollOptionAssistShort"));
      }
      if (dialogResult.optGambit) {
        bonusDice += 1;
        optionNotes.push(game.i18n.localize("BITD.RollOptionGambitShort"));
      }
      if (dialogResult.optPush) {
        bonusDice += 1;
        optionNotes.push(game.i18n.localize("BITD.RollOptionPushShort"));
      }
      if (dialogResult.optDevilsBargain) {
        bonusDice += 1;
        optionNotes.push(game.i18n.localize("BITD.RollOptionDevilsBargainShort"));
      }
      if (dialogResult.optGroupAction) {
        optionNotes.push(game.i18n.localize("BITD.RollOptionGroupActionShort"));
      }
      if (dialogResult.optSetupAction) {
        optionNotes.push(game.i18n.localize("BITD.RollOptionSetupActionShort"));
      }
    }

    // `bonusDice` only feeds the note text: the dice row already moved itself
    // when those boxes were ticked, so adding it here would double-count.
    const modifier = Number(dialogResult.mod ?? 0) || 0;
    let note = dialogResult.note ?? "";
    if (optionNotes.length) {
      note = note ? `${note} (${optionNotes.join(", ")})` : optionNotes.join(", ");
    }
    const rollData = this.getRollData();
    const actionDiceAmount = rollData.dice_amount[attribute_name] + modifier;
    const viceDiceAmount = rollData.dice_amount["BITD.Vice"] + modifier;
    const stress = Number(this.system.stress.value) || 0;

    if (applyActionOptions && dialogResult.optGambit) {
      await this._spendGambit();
    }
    if (applyActionOptions && dialogResult.optPush) {
      this._flagPushYourselfStress();
    }

    if (!BladesHelpers.isAttributeAction(attribute_name)) {
      if (rollSelection === "indulgeVice") {
        // The dice row already holds the final pool for this one.
        const vicePool = Number(dialogResult.dicePool ?? 0) || 0;
        await bladesRoll(
          vicePool,
          "BITD.Vice",
          "",
          "",
          note,
          stress,
          undefined,
          this,
          attribute_name,
        );
        return;
      }
      await this.rollAttribute(attribute_name, modifier, "", "", note);
      return;
    }

    const effect = dialogResult.fx ?? "standard";
    const position = dialogResult.pos ?? "risky";

    switch (rollSelection) {
      case "actionRoll":
        await this.rollAttribute(attribute_name, modifier, position, effect, note);
        break;
      case "threatRoll": {
        const extraThreats = Number(dialogResult.extraThreats ?? 0) || 0;
        const position2 = dialogResult.pos2 ?? "risky";
        await bladesRoll(
          actionDiceAmount,
          attribute_name,
          position2,
          "BITD.ThreatRoll",
          note,
          extraThreats,
          undefined,
          this,
        );
        break;
      }
      case "fortune":
        await bladesRoll(actionDiceAmount, "BITD.Fortune", "", "", note, "", undefined, this);
        break;
      case "gatherInfo":
        await bladesRoll(
          actionDiceAmount,
          "BITD.GatherInformation",
          "",
          "",
          note,
          "",
          undefined,
          this,
          attribute_name,
        );
        break;
      case "reduceHeat":
        await bladesRoll(
          actionDiceAmount,
          "BITD.ReduceHeat",
          "",
          "",
          note,
          "",
          undefined,
          this,
          attribute_name,
        );
        break;
      case "longTermProject":
        await bladesRoll(
          actionDiceAmount,
          "BITD.LongTermProject",
          "",
          "",
          note,
          "",
          undefined,
          this,
          attribute_name,
        );
        break;
      case "indulgeVice":
        await bladesRoll(
          viceDiceAmount,
          "BITD.Vice",
          "",
          "",
          note,
          stress,
          undefined,
          this,
          this.getWeakestAttribute(),
        );
        break;
      case "engagement": {
        const engagementDice = Number(dialogResult.qty ?? sanitizedDefaultDice) || 0;
        await bladesRoll(engagementDice, "BITD.Engagement", "", "", note, "", undefined, this);
        break;
      }
      case "acquireAsset": {
        const tier = Number(dialogResult.tier ?? current_tier) || 0;
        const assetDice = tier + modifier;
        await bladesRoll(
          assetDice,
          "BITD.AcquireAsset",
          "",
          "",
          note,
          "",
          tier,
          this,
          attribute_name,
        );
        break;
      }
      default:
        await this.rollAttribute(attribute_name, modifier, position, effect, note);
        break;
    }
  }

  _buildRollOptionsHtml(current_gambits) {
    return `
        <fieldset class="roll-options-toggles" style="margin-top:0.5em;">
          <legend>${game.i18n.localize("BITD.RollOptions")}</legend>
          <div style="display:grid; gap:0.3em;">
            <label><input type="checkbox" id="opt-assist" name="optAssist" value="1"> ${game.i18n.localize("BITD.RollOptionAssist")}</label>
            ${current_gambits > 0 ? `<label><input type="checkbox" id="opt-gambit" name="optGambit" value="1"> ${game.i18n.localize("BITD.RollOptionGambit")}</label>` : ""}
            <label><input type="checkbox" id="opt-push" name="optPush" value="1"> ${game.i18n.localize("BITD.RollOptionPush")}</label>
            <label><input type="checkbox" id="opt-devils-bargain" name="optDevilsBargain" value="1"> ${game.i18n.localize("BITD.RollOptionDevilsBargain")}</label>
            <label><input type="checkbox" id="opt-group-action" name="optGroupAction" value="1"> ${game.i18n.localize("BITD.RollOptionGroupAction")}</label>
            <label><input type="checkbox" id="opt-setup-action" name="optSetupAction" value="1"> ${game.i18n.localize("BITD.RollOptionSetupAction")}</label>
          </div>
        </fieldset>`;
  }

  _buildPositionEffectTable(rollOptionsHtml = "") {
    const positions = [
      ["controlled", "BITD.PositionControlled"],
      ["risky", "BITD.PositionRisky"],
      ["desperate", "BITD.PositionDesperate"],
    ];
    const effects = [
      ["zero", "BITD.EffectZero"],
      ["limited", "BITD.EffectLimited"],
      ["standard", "BITD.EffectStandard"],
      ["great", "BITD.EffectGreat"],
      ["extreme", "BITD.EffectExtreme"],
    ];
    const rollLabel = game.i18n.localize("BITD.Roll");

    const headerCells = effects.map(([, key]) => `<th>${game.i18n.localize(key)}</th>`).join("");

    const bodyRows = positions
      .map(([posValue, posKey], posIdx) => {
        const cells = effects
          .map(([fxValue, fxKey], fxIdx) => {
            const isDefault = posValue === "risky" && fxValue === "standard";
            return `<td><button type="button" class=" ui-control plain icon fa-solid fa-dice bitd-roll-cell${isDefault ? " is-default" : ""}" data-position="${posValue}" data-effect="${fxValue}" data-pos-index="${posIdx}" data-fx-index="${fxIdx}" data-roll-label="${rollLabel}" title="${rollLabel} — ${game.i18n.localize(posKey)} / ${game.i18n.localize(fxKey)}"></button></td>`;
          })
          .join("");
        return `<tr><th>${game.i18n.localize(posKey)}</th>${cells}</tr>`;
      })
      .join("");

    return `
        <fieldset class="bitd-pos-fx-fieldset" style="margin-top:0.5em;">
          <legend>${game.i18n.localize("BITD.ActionRoll")}</legend>
          ${rollOptionsHtml}
          <p style="margin:0.5em 0 0.25em;">${game.i18n.localize("BITD.Position")} / ${game.i18n.localize("BITD.Effect")}</p>
          <table class="bitd-pos-fx-table">
            <thead><tr><th></th>${headerCells}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </fieldset>`;
  }

  _wireRollDialog(form, submit) {
    const posInput = form.querySelector("#pos");
    const fxInput = form.querySelector("#fx");
    const rollSelectionInput = form.querySelector("#rollSelection");

    const rollCells = Array.from(form.querySelectorAll(".bitd-roll-cell"));

    rollCells.forEach((cell) => {
      cell.addEventListener("click", () => {
        if (posInput) posInput.value = cell.dataset.position;
        if (fxInput) fxInput.value = cell.dataset.effect;
        if (rollSelectionInput) rollSelectionInput.value = "actionRoll";
        submit();
      });
    });

    rollCells.forEach((cell) => {
      const diagonal = Number(cell.dataset.fxIndex) - Number(cell.dataset.posIndex);
      cell.addEventListener("mouseenter", () => {
        rollCells.forEach((other) => {
          if (other === cell) return;
          const otherDiagonal = Number(other.dataset.fxIndex) - Number(other.dataset.posIndex);
          if (otherDiagonal === diagonal) {
            other.classList.add("bitd-roll-cell-diagonal");
          }
        });
      });
      cell.addEventListener("mouseleave", () => {
        rollCells.forEach((other) => other.classList.remove("bitd-roll-cell-diagonal"));
      });
    });

    form.querySelectorAll("[data-roll-for]").forEach((button) => {
      button.addEventListener("click", () => {
        if (rollSelectionInput) rollSelectionInput.value = button.dataset.rollFor;
        submit();
      });
    });

    // Dice pool row: clicking a number picks the whole pool, and the +1d
    // option checkboxes nudge the current pick up or down. Everything
    // downstream works in modifiers, so mirror the pick into #mod.
    const modInput = form.querySelector("#mod");
    const { adjustPool } = wireDiceRow(form, (pool, base) => {
      if (modInput) modInput.value = String(pool - base);
    });

    ["#opt-assist", "#opt-gambit", "#opt-push", "#opt-devils-bargain"]
      .map((selector) => form.querySelector(selector))
      .filter(Boolean)
      .forEach((box) => {
        box.addEventListener("change", () => adjustPool(box.checked ? 1 : -1));
      });

    const pushCheckbox = form.querySelector("#opt-push");
    const devilsBargainCheckbox = form.querySelector("#opt-devils-bargain");
    if (pushCheckbox && devilsBargainCheckbox) {
      pushCheckbox.addEventListener("change", () => {
        devilsBargainCheckbox.disabled = pushCheckbox.checked;
        if (pushCheckbox.checked && devilsBargainCheckbox.checked) {
          devilsBargainCheckbox.checked = false;
          adjustPool(-1);
        }
      });
      devilsBargainCheckbox.addEventListener("change", () => {
        pushCheckbox.disabled = devilsBargainCheckbox.checked;
        if (devilsBargainCheckbox.checked && pushCheckbox.checked) {
          pushCheckbox.checked = false;
          adjustPool(-1);
        }
      });
    }
  }

  async _spendGambit() {
    const crewActor = this._getCrewActor();
    const current = Number(crewActor?.system?.gambits?.value);
    if (!crewActor || !Number.isFinite(current) || current <= 0) return;
    await crewActor.update({ "system.gambits.value": current - 1 });
  }

  _flagPushYourselfStress() {
    const current = Number(this.system.stress.value) || 0;
    const max = Number(this.system.stress.max) || 9;
    const next = Math.min(current + 2, max);
    if (next === current) return;

    // Don't write stress; shake the boxes the player should fill by hand.
    this._pulseStressBoxes(current, next);
  }

  _pulseStressBoxes(fromValue, toValue) {
    const sheetElement = this.sheet?.rendered ? this.sheet.element : null;
    if (!sheetElement) return;
    const root = sheetElement.jquery ? sheetElement[0] : sheetElement;
    if (!root) return;

    for (let i = fromValue + 1; i <= toValue; i++) {
      const label = root.querySelector(`label[for="character-${this.id}-stress-${i}"]`);
      if (!label) continue;
      label.classList.add("bitd-stress-pulse");
      setTimeout(() => label.classList.remove("bitd-stress-pulse"), 3000);
    }
  }

  async rollAttribute(attribute_name = "", additional_dice_amount = 0, position, effect, note) {
    let dice_amount = 0;
    if (attribute_name !== "") {
      let roll_data = this.getRollData();
      dice_amount += roll_data.dice_amount[attribute_name];
    } else {
      dice_amount = 1;
    }

    if (
      BladesHelpers.isAttributeAction(attribute_name) &&
      (position === "desperate" || dice_amount <= 0)
    ) {
      BladesHelpers.notifyXpReminder();
    }

    dice_amount += additional_dice_amount;

    await bladesRoll(
      dice_amount,
      attribute_name,
      position,
      effect,
      note,
      this.system.stress.value,
      undefined,
      this,
      attribute_name === "BITD.Vice" ? this.getWeakestAttribute() : "",
    );
  }

  createListOfActions() {
    let text, attribute, skill;
    let attributes = this.system.attributes;

    for (attribute in attributes) {
      const skills = attributes[attribute].skills;

      text += `<optgroup label="${attribute} Actions">`;
      text += `<option value="${attribute}">${attribute} (Resist)</option>`;

      for (skill in skills) {
        text += `<option value="${skill}">${skill}</option>`;
      }

      text += `</optgroup>`;
    }

    return text;
  }

  createListOfDiceMods(rs, re, s) {
    var text = ``;
    var i = 0;

    if (s == "") {
      s = 0;
    }

    for (i = rs; i <= re; i++) {
      var plus = "";
      if (i >= 0) {
        plus = "+";
      }
      text += `<option value="${i}"`;
      if (i == s) {
        text += ` selected`;
      }

      text += `>${plus}${i}d</option>`;
    }

    return text;
  }

  getComputedAttributes() {
    let attributes = this.system.attributes;
    for (const a in attributes) {
      for (const s in attributes[a].skills) {
        if (attributes[a].skills[s].max === undefined || attributes[a].skills[s].max === 4) {
          attributes[a].skills[s].max = 3;
        }

        if (attributes[a].skills[s].value <= attributes[a].skills[s].min) {
          attributes[a].skills[s].value = attributes[a].skills[s].min;
        }
      }
    }

    if (this.getHasMastery()) {
      for (const b in attributes) {
        for (const t in attributes[b].skills) {
          if (attributes[b].skills[t].max === 3) {
            attributes[b].skills[t].max = 4;
          }
        }
      }
    }
    return attributes;
  }

  getMaxStress() {
    let max_stress = this.system.stress.max;
    const crew_actor = this._getCrewActor();
    if (crew_actor) {
      const bonus = Number(crew_actor?.system?.scoundrel?.add_stress);
      if (Number.isFinite(bonus)) {
        max_stress += bonus;
      }
    }
    return max_stress;
  }

  getMaxTrauma() {
    let max_trauma = this.system.trauma.max;
    const crew_actor = this._getCrewActor();
    if (crew_actor) {
      const bonus = Number(crew_actor?.system?.scoundrel?.add_trauma);
      if (Number.isFinite(bonus)) {
        max_trauma += bonus;
      }
    }
    return max_trauma;
  }

  getHasMastery() {
    const crew_actor = this._getCrewActor();
    if (!crew_actor) {
      return false;
    }
    return Boolean(crew_actor?.system?.scoundrel?.mastery);
  }

  getBonusKeys() {
    const crew_actor = this._getCrewActor();
    if (!crew_actor) {
      return 0;
    }
    const bonus = Number(crew_actor?.system?.scoundrel?.bonus_keys);
    return Number.isFinite(bonus) ? Math.max(0, Math.floor(bonus)) : 0;
  }

  getLoadBonus() {
    return this.getLoadBonusSources().reduce((total, src) => total + src.value, 0);
  }

  /**
   * Free load granted to this character, broken out per source so the sheet can
   * name them on hover. Two kinds:
   *   - owned abilities carrying system.load_bonus (Mule and friends)
   *   - the crew's add_load, which crew_upgrade items set through an
   *     ActiveEffect on system.scoundrel.add_load (see module/blades.js
   *     syncCrewUpgradeEffectGate). The crew field stays the authority on the
   *     total; the upgrade scan only supplies labels.
   */
  getLoadBonusSources() {
    const sources = [];

    for (const item of this.items) {
      if (item.type !== "ability") continue;
      const value = Number(item.system?.load_bonus);
      if (!Number.isFinite(value) || value <= 0) continue;
      sources.push({
        name: item.name,
        description: item.system?.description || "",
        value: Math.floor(value),
      });
    }

    const crew_actor = this._getCrewActor();
    if (!crew_actor) return sources;

    const raw = Number(crew_actor?.system?.scoundrel?.add_load);
    const crewTotal = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
    if (crewTotal <= 0) return sources;

    let labelled = 0;
    for (const item of crew_actor.items) {
      if (item.type !== "crew_upgrade") continue;
      let value = 0;
      for (const effect of item.effects) {
        if (effect.disabled) continue;
        for (const change of effect.changes ?? []) {
          if (change.key !== "system.scoundrel.add_load") continue;
          const amount = Number(change.value);
          if (Number.isFinite(amount)) value += amount;
        }
      }

      value = Math.min(Math.floor(value), crewTotal - labelled);
      if (value <= 0) continue;
      labelled += value;
      sources.push({ name: item.name, description: item.system?.description || "", value });
    }

    if (labelled < crewTotal) {
      sources.push({ name: crew_actor.name, description: "", value: crewTotal - labelled });
    }

    return sources;
  }

  getMaxKeys() {
    const bonus = this.getBonusKeys();
    const previousBonus = Number(this._appliedKeysBonus) || 0;
    const currentMax = Number(this.system.keys?.max);
    const own = Number.isFinite(currentMax) ? currentMax - previousBonus : 4;
    this._appliedKeysBonus = bonus;
    return (Number.isFinite(own) ? own : 4) + bonus;
  }

  getHealingMin() {
    let current_healing = parseInt(this.system.healing_clock.value);
    if (current_healing < this.system.healing_clock.min) {
      current_healing = this.system.healing_clock.min;
    }
    return current_healing;
  }

  getComputedKeys(maxOverride) {
    const max = Number.isFinite(maxOverride) ? maxOverride : this.getMaxKeys();
    const rawList = this.system.keys?.list ?? [];

    const asArray = Array.isArray(rawList) ? rawList : Object.values(rawList);
    const list = foundry.utils.deepClone(asArray);
    const emptySlot = () => ({
      key: "",
      experience: 0,
      deadlocked: false,
      deadlocked_to: "",
    });
    const normalized = list.map((slot) => {
      const key = slot?.key === "example" ? "" : (slot?.key ?? "");
      const experience = Number(slot?.experience ?? 0);
      const deadlocked = Boolean(slot?.deadlocked ?? false);
      const deadlocked_to = deadlocked ? String(slot?.deadlocked_to ?? "") : "";
      return {
        key,
        experience: Number.isFinite(experience) ? Math.max(0, Math.min(3, experience)) : 0,
        deadlocked,
        deadlocked_to,
      };
    });
    while (normalized.length < max) {
      normalized.push(emptySlot());
    }
    if (normalized.length > max) {
      return normalized.slice(0, Math.max(0, max));
    }
    return normalized;
  }
}
