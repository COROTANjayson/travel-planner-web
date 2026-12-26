// Phase 7: a repayment, a personal expense, duplicate-template cleanup, mobile views.
import fs from "node:fs";
import path from "node:path";
import {
  accounts,
  open,
  login,
  nav,
  shot,
  step,
  results,
  OUT,
  tripId,
} from "./lib.mjs";
const TRIP = tripId();
const [owner, , member] = accounts();
const dump = async (page, name) => {
  fs.writeFileSync(
    path.join(OUT, name + ".aria.txt"),
    await page.locator("body").ariaSnapshot(),
  );
  await shot(page, name);
};

async function ownerMoney() {
  const { browser, page } = await open();
  try {
    await login(page, owner, `/trips/${TRIP}`);
    await page.getByRole("button", { name: "Expenses", exact: true }).click();
    await page
      .getByRole("button", { name: "View Cebu Pacific round trip MNL ⇄ IAO" })
      .click();
    const d = page.getByRole("dialog", {
      name: "Cebu Pacific round trip MNL ⇄ IAO",
    });
    await step("payments: unnamed people are told apart by email", async () => {
      await d.getByRole("heading", { name: "Who’s in" }).waitFor();
      const labels = (
        await d.getByRole("button", { name: /’s Cebu Pacific/ }).all()
      ).map((b) => b.getAttribute("aria-label"));
      const names = await Promise.all(labels);
      if (names.length !== 3 || new Set(names).size !== 3)
        throw new Error(JSON.stringify(names));
      if (names.some((n) => /Traveler’s/.test(n)))
        throw new Error("bare Traveler: " + JSON.stringify(names));
    });
    await step("payments: owner marks one flight share as repaid", async () => {
      await d.getByRole("heading", { name: "Who’s in" }).waitFor();
      await page.waitForTimeout(1000);
      const open = d.getByRole("button", { name: /^Mark paid: / });
      const before = await open.count();
      if (before < 2) return console.log("  already marked");
      await open.first().click();
      await page.waitForTimeout(1500);
      await dump(page, "p7-markpaid");
      const sheet = page.getByRole("dialog", { name: /’s payment$/ });
      await sheet
        .getByRole("button", { name: "Mark received: ₱5,600 to Jayson" })
        .click();
      await sheet.getByRole("button", { name: "Confirm ₱5,600" }).click();
      await sheet
        .getByText("₱5,600 of ₱5,600 paid")
        .waitFor({ timeout: 15000 });
      await sheet.getByRole("button", { name: "Done", exact: true }).click();
      await sheet.waitFor({ state: "hidden" });
      await page.waitForTimeout(1500);
      const after = await d
        .getByRole("button", { name: /^Mark paid: / })
        .count();
      if (after !== before - 1)
        throw new Error(`open repayments ${before} → ${after}`);
    });
    await dump(page, "p7-flight");
    await d.getByRole("button", { name: "Back to expenses" }).click();
    await step("payments: owner's 'You get back' drops by ₱5,600", async () => {
      const totals = await page
        .getByRole("region", { name: "Group totals" })
        .innerText();
      if (!/₱20,533\.33/.test(totals))
        throw new Error(totals.replace(/\n/g, " | "));
    });

    await step("templates: delete the duplicate template", async () => {
      await nav(page, "/templates");
      await page.getByRole("button", { name: "Saved by me" }).click();
      await page.waitForTimeout(2500);
      const cards = page.getByText("Siargao 5-day surf & islands", {
        exact: true,
      });
      if ((await cards.count()) < 2) return console.log("  no duplicate");
      await cards.first().click();
      await page
        .getByRole("button", { name: "More template actions" })
        .filter({ visible: true })
        .first()
        .click();
      await page.waitForTimeout(1000);
      await dump(page, "p7-template-menu");
      await page
        .getByRole("button", { name: "Delete template", exact: true })
        .click();
      await page.waitForTimeout(1000);
      await dump(page, "p7-template-delete");
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: /delete/i })
        .click();
      await page.waitForURL(/\/templates/, { timeout: 15000 });
      await page.waitForTimeout(2500);
      const left = await page
        .getByText("Siargao 5-day surf & islands", { exact: true })
        .count();
      if (left !== 1) throw new Error(`${left} templates left`);
    });
  } finally {
    await browser.close();
  }
}

async function memberPersonal() {
  const { browser, page } = await open();
  try {
    await login(page, member, `/trips/${TRIP}`);
    await page.getByRole("button", { name: "Expenses", exact: true }).click();
    await page.getByRole("button", { name: "Personal", exact: true }).click();
    await step("personal: member adds a souvenir shirt (₱450)", async () => {
      await page.waitForTimeout(1500);
      if (await page.getByText("Siargao souvenir shirt").count())
        return console.log("  exists");
      await page
        .getByRole("button", { name: "Add expense", exact: true })
        .click();
      await page.waitForTimeout(1500);
      await dump(page, "p7-personal-form");
      const d = page.getByRole("dialog").last();
      const act = d.getByRole("combobox", { name: /Activity/ });
      if (await act.count()) {
        await act.fill("Maasin");
        await page
          .getByRole("option", { name: /^Maasin/ })
          .first()
          .click();
      }
      await d
        .getByRole("textbox", { name: /name/i })
        .first()
        .fill("Siargao souvenir shirt");
      await d
        .getByRole("textbox", { name: /price|amount/i })
        .first()
        .fill("450");
      const date = d.getByRole("textbox", { name: /date/i });
      if (await date.count()) await date.first().fill("2027-03-13");
      await d.getByRole("button", { name: /^Save/ }).last().click();
      await page
        .getByText("Siargao souvenir shirt")
        .first()
        .waitFor({ timeout: 15000 });
    });
    await step(
      "personal: spending includes the shirt (₱18,516.66)",
      async () => {
        const totals = await page
          .getByRole("region", { name: "Personal totals" })
          .innerText();
        if (!/₱18,516\.6[67]/.test(totals))
          throw new Error(totals.replace(/\n/g, " | "));
      },
    );
    await step(
      "personal: the shirt stays out of the group totals",
      async () => {
        await page.getByRole("button", { name: "Group", exact: true }).click();
        const totals = await page
          .getByRole("region", { name: "Group totals" })
          .innerText();
        if (!/₱54,200/.test(totals))
          throw new Error(totals.replace(/\n/g, " | "));
      },
    );
  } finally {
    await browser.close();
  }
}

async function mobile() {
  const { browser, page } = await open({ mobile: true });
  try {
    await login(page, owner, `/trips/${TRIP}`);
    await page
      .getByRole("heading", { name: "Siargao surf & island hopping" })
      .waitFor();
    await dump(page, "p7-mobile-trip");
    await step("mobile: People dialog opens and lists 3 people", async () => {
      await page.getByRole("button", { name: "Trip options" }).click();
      await page.waitForTimeout(1000);
      await dump(page, "p7-mobile-options");
      await page
        .getByRole("button", { name: /^People/ })
        .filter({ visible: true })
        .first()
        .click();
      const d = page.getByRole("dialog", { name: "People" });
      await d.getByRole("region", { name: "On this trip" }).waitFor();
      await page.waitForTimeout(1500);
      if (
        (await d
          .getByRole("region", { name: "On this trip" })
          .getByRole("listitem")
          .count()) !== 3
      )
        throw new Error("count wrong");
    });
    await shot(page, "p7-mobile-people");
  } finally {
    await browser.close();
  }
}

(async () => {
  if (!process.env.ONLY_MOBILE) await ownerMoney();
  if (!process.env.ONLY_MOBILE) await memberPersonal();
  await mobile();
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
})();
