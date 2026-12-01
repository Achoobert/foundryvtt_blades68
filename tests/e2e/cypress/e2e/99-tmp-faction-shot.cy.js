describe("tmp faction sheet shot", () => {
  it("shot", () => {
    cy.visit("/");
    cy.licenseAgreeAndClickAccept();
    cy.setupInputPasswordAndClickLogin();
    cy.closeTourOverlay();
    cy.launchTestWorldFromSetup();
    cy.loginAsGM();
    cy.window({ timeout: 120000 }).should((win) => {
      expect(win.game.ready).to.eq(true);
    });
    cy.window().then(async (win) => {
      const data = win.JSON.parse(JSON.stringify({ name: "TMP Faction Shot", type: "factions" }));
      const actor = await win.Actor.create(data);
      const items = win.JSON.parse(JSON.stringify([
        { name: "Short", type: "faction", system: { tier: 1, hold: { value: 1 }, status: { value: 2 } } },
        { name: "The Very Long Named Syndicate of Somewhere", type: "faction", system: { tier: 3, hold: { value: 2 }, status: { value: 6 } } },
      ]));
      await actor.createEmbeddedDocuments("Item", items);
      await actor.sheet.render(true);
      win.__tmpActor = actor;
    });
    cy.get(".faction-row", { timeout: 10000 }).should("have.length", 2);
    cy.wait(500);
    cy.get(".blades68.actor.faction").first().screenshot("faction-sheet-before");
    cy.window().then(async (win) => {
      await win.__tmpActor.sheet.close();
      await win.__tmpActor.delete();
    });
  });
});
