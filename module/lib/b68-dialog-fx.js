/**
 * Blades '68 mode styling hooks for roll dialogs. The CSS lives in the
 * `.bitd-b68-mode` rules of scss/import/dialogs.scss; this file only adds the
 * class and measures the positions CSS cannot know on its own.
 */

/** Elements that show a slice of the shared rainbow strip. */
const SWEEP_SELECTOR = [
  ".bitd-roll-cell",
  ".bitd-dice-count",
  ".bitd-pos-fx-table th",
  ".bitd-pos-fx-fieldset > p",
  "fieldset > legend",
].join(", ");

function isBlades68Mode() {
  try {
    return game.settings.get("blades68", "Blades68Mode") === "blades68";
  } catch (err) {
    // Setting not registered yet; keep the plain look.
    return false;
  }
}

/** Give each rainbow element its left offset in the form, so the strip lines up. */
function measureSweep(form) {
  const formLeft = form.getBoundingClientRect().left;
  form.querySelectorAll(SWEEP_SELECTOR).forEach((el) => {
    const x = el.getBoundingClientRect().left - formLeft;
    el.style.setProperty("--b68-x", `${Math.round(x)}px`);
  });
}

/**
 * Put the beam ring on the fieldset's real border line and record where the
 * legend sits so the ring can leave a gap behind it.
 *
 * With a legend, the top border is drawn through the legend's middle, and the
 * padding box (what `position: absolute` measures from) starts below it. So we
 * drop a probe at the padding box's corner and work everything out from there.
 */
function measureBeam(fieldset) {
  const legend = fieldset.querySelector(":scope > legend");
  const style = getComputedStyle(fieldset);
  const bw = parseFloat(style.borderTopWidth) || 0;

  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;";
  fieldset.appendChild(probe);
  const origin = probe.getBoundingClientRect();
  probe.remove();

  // Outer edge of the top border, 1px outside it, relative to the padding box.
  const lgRect = legend?.getBoundingClientRect();
  const borderMid = lgRect ? lgRect.top + lgRect.height / 2 : origin.top - bw / 2;
  const top = borderMid - bw / 2 - 1 - origin.top;
  const side = -bw - 1;
  fieldset.style.setProperty("--b68-beam-top", `${top}px`);
  fieldset.style.setProperty("--b68-beam-side", `${side}px`);
  if (lgRect) {
    // Gap position in the ::after box, which starts at origin.left + side.
    fieldset.style.setProperty("--b68-gap-x", `${lgRect.left - (origin.left + side)}px`);
    fieldset.style.setProperty("--b68-gap-w", `${lgRect.width}px`);
  }
}

/**
 * Turn on the Blades '68 look for a roll dialog's form. No-op outside
 * Blades68Mode "blades68".
 * @param {HTMLElement} form
 */
export function applyB68DialogFx(form) {
  if (!form?.classList || !isBlades68Mode()) return;
  form.classList.add("bitd-b68-mode");

  const fieldsets = Array.from(form.querySelectorAll("fieldset"));
  const measureAll = () => {
    measureSweep(form);
    fieldsets.forEach(measureBeam);
  };
  // Wait a frame so the dialog has its final layout before measuring.
  requestAnimationFrame(measureAll);
  // Layout can shift after open (fonts, resizing), so re-measure on hover too.
  fieldsets.forEach((fs) => fs.addEventListener("mouseenter", () => measureBeam(fs)));
  form.addEventListener("mouseenter", () => measureSweep(form));
}
