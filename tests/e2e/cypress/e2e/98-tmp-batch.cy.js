/* global cy, describe, expect, it, Cypress */
describe("tmp batch", () => {
  it("runs selected batches", () => {
    const batches = String(Cypress.env("BATCHES")).split(",");
    cy.visit("/");
    cy.licenseAgreeAndClickAccept();
    cy.setupInputPasswordAndClickLogin();
    cy.closeTourOverlay();
    cy.launchTestWorldFromSetup();
    cy.loginAsGM();
    cy.window({ timeout: 120000 }).should((win) => expect(win.game?.ready).to.eq(true));
    cy.get('.quench-button, [data-tooltip="QUENCH.Title"]', { timeout: 120000 }).click();
    cy.get("#quench-run", { timeout: 30000 }).should("exist");
    cy.window().then({ timeout: 300000 }, (win) =>
      new Cypress.Promise((resolve) => {
        const results = [];
        win.quench.runBatches(batches).then((runner) => {
          runner.on("pass", (t) => results.push(`PASS ${t.fullTitle()}`));
          runner.on("fail", (t, err) => results.push(`FAIL ${t.fullTitle()}: ${err.message}`));
          runner.on("end", () => resolve(results));
        });
      }).then((results) => {
        expect(results, results.join("\n")).to.have.length(999);
      }),
    );
  });
});
