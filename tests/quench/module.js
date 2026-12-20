/* global Hooks */
import registerSystem from "./batches/system.js";
import registerDice from "./batches/dice.js";
import registerActors from "./batches/actors.js";
import registerActorSheetCatalogs from "./batches/actor-sheet-catalogs.js";
import registerCrewTypes from "./batches/crew-types.js";
import registerPrison from "./batches/prison.js";
import registerChatCards from "./batches/chat-cards.js";
import registerShatteredIslesNames from "./batches/shattered-isles-names.js";
import registerShatteredIslesNpc from "./batches/shattered-isles-npc.js";
import registerRulebookImport from "./batches/rulebook-import.js";
import registerImageEdit from "./batches/image-edit.js";
import registerTokenActionHud from "./batches/token-action-hud.js";
import registerFactionSheet from "./batches/faction-sheet.js";
import registerDogsInTheBark from "./batches/dogs-in-the-bark.js";
import registerRestoreArtMacro from "./batches/restore-art-macro.js";
import registerBlades68Cohorts from "./batches/blades68-cohorts.js";
import registerSheetTheme from "./batches/sheet-theme.js";

const BATCH_REGISTRARS = [
  registerSystem,
  registerDice,
  registerActors,
  registerActorSheetCatalogs,
  registerCrewTypes,
  registerPrison,
  registerChatCards,
  registerShatteredIslesNames,
  registerShatteredIslesNpc,
  registerRulebookImport,
  registerImageEdit,
  registerTokenActionHud,
  registerFactionSheet,
  registerDogsInTheBark,
  registerRestoreArtMacro,
  registerBlades68Cohorts,
  registerSheetTheme,
];

// Mocha's 2s default is too tight for tests that round-trip several document
// updates to the server in a headless, software-rendered browser. Quench calls
// each batch fn with `this` bound to the batch's root suite, so set a default
// there; a test's own this.timeout() still overrides it.
const DEFAULT_TEST_TIMEOUT_MS = 10000;

Hooks.on("quenchReady", (quench) => {
  const withDefaultTimeout = {
    registerBatch(key, fn, options) {
      return quench.registerBatch(
        key,
        function (context) {
          this.timeout(DEFAULT_TEST_TIMEOUT_MS);
          return fn.call(this, context);
        },
        options,
      );
    },
  };
  for (const register of BATCH_REGISTRARS) register(withDefaultTimeout);
});
