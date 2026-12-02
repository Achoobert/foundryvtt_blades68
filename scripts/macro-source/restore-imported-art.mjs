// Restore Imported Art
// Faction art and city map pages from "Import Faction Images from PDF" and
// "Import City Map from PDF" are saved under blades68/ in the Foundry Data
// folder, which every world shares. Run this in a second world to pick that
// art back up without re-importing the PDFs: it sets Faction compendium
// images by name and creates any missing "Doskvol City Map" scenes.
//
// Awaited (not a bare IIFE) so macro.execute() resolves only once the work is done.
await (async () => {
  const SYSTEM_ID = "blades68";

  if (!game.user.isGM) {
    ui.notifications.warn("Only a GM can restore imported art.");
    return;
  }

  const { attachExistingFactionImages, createScenesFromExistingMaps } = await import(
    foundry.utils.getRoute(`systems/${SYSTEM_ID}/module/pdf-import/attach-existing-images.js`)
  );

  let updated = 0;
  let created = 0;
  try {
    [updated, created] = await Promise.all([
      attachExistingFactionImages(),
      createScenesFromExistingMaps(),
    ]);
  } catch (err) {
    console.error(`${SYSTEM_ID} | Restore Imported Art failed:`, err);
    ui.notifications.error(`Could not restore imported art: ${err.message}`);
    return;
  }

  if (updated || created) {
    ui.notifications.info(
      `Restored ${updated} faction image${updated === 1 ? "" : "s"} ` +
        `and created ${created} scene${created === 1 ? "" : "s"} from ${SYSTEM_ID}/.`,
    );
  } else {
    ui.notifications.warn(
      `Nothing new to restore. Either everything is already in place, or no art is in ` +
        `${SYSTEM_ID}/ yet - run "Import Faction Images from PDF" or "Import City Map from PDF" once in any world.`,
    );
  }
})();
