// Phase 1: owner creates the Siargao trip (skips if it already exists).
import fs from "node:fs";
import path from "node:path";
import {
  accounts,
  open,
  login,
  shot,
  step,
  results,
  OUT,
  TRIP_FILE,
} from "./lib.mjs";
const NAME = "Siargao surf & island hopping";
const dump = async (page, name) => {
  fs.writeFileSync(
    path.join(OUT, name + ".aria.txt"),
    await page.locator("body").ariaSnapshot(),
  );
  await shot(page, name);
};

(async () => {
  const owner = accounts()[0];
  const { browser, page } = await open();
  try {
    await login(page, owner, "/trips");
    await page.waitForTimeout(2500);
    const existing = page
      .getByRole("link", { name: new RegExp(NAME.replace("&", "\\&")) })
      .first();
    if (await existing.isVisible().catch(() => false)) {
      console.log("trip exists, opening");
      await existing.click();
    } else {
      await step("create trip: blank form disables Create", async () => {
        await page.getByRole("button", { name: "Create a trip" }).click();
        await page.waitForURL(/\/trips\/new/);
        if (
          !(await page
            .getByRole("button", { name: "Create trip" })
            .isDisabled())
        )
          throw new Error("Create trip enabled with empty form");
      });
      await step("create trip: destination search finds Siargao", async () => {
        const box = page.getByRole("textbox", { name: /Where are you going/ });
        await box.fill("Siargao");
        await page.getByRole("button", { name: "Search", exact: true }).click();
        await page
          .getByRole("button", {
            name: /^Siargao Siargao, Surigao del Norte.*Philippines/,
          })
          .click();
      });
      await step("create trip: pick Mar 12–16, 2027", async () => {
        await page.getByRole("button", { name: /^Dates/ }).click();
        for (let i = 0; i < 6; i++) {
          if (
            await page
              .getByRole("grid", { name: "March 2027" })
              .isVisible()
              .catch(() => false)
          )
            break;
          await page
            .getByRole("button", { name: "Go to the Next Month" })
            .click();
        }
        await page.getByRole("button", { name: /March 12th, 2027/ }).click();
        await page.getByRole("button", { name: /March 16th, 2027/ }).click();
        await page.getByRole("button", { name: "Done", exact: true }).click();
      });
      await step("create trip: name and summary", async () => {
        await page.getByRole("textbox", { name: "Trip name" }).fill(NAME);
        await page.waitForTimeout(500);
        const summary = await page.locator("main").innerText();
        if (!/Siargao/.test(summary) || !/5 days/.test(summary))
          throw new Error("summary missing: " + summary.slice(-200));
      });
      await dump(page, "p1-form");
      await step("create trip: submit opens the trip", async () => {
        await page.getByRole("button", { name: "Create trip" }).click();
        await page.waitForURL(/\/trips\/\d+\/setup/, { timeout: 30000 });
        // The optional steps have their own phase.
        // Every optional step can be skipped; this phase fills the trip in later.
        for (const next of ["activities", "prep", "expenses", "review"]) {
          await page.getByRole("button", { name: "Skip for now" }).click();
          await page.waitForURL(new RegExp(`step=${next}`));
        }
        await page.getByRole("button", { name: "Go to trip" }).click();
        await page.waitForURL(/\/trips\/\d+$/, { timeout: 30000 });
      });
    }
    await page.waitForTimeout(3000);
    console.log("trip url", page.url());
    const id = page.url().match(/\/trips\/(\d+)/)?.[1];
    if (!id) throw new Error("not on a trip page: " + page.url());
    fs.writeFileSync(TRIP_FILE, id);
    await dump(page, "p1-trip");
  } finally {
    console.log(JSON.stringify(results));
    await browser.close();
  }
})();
