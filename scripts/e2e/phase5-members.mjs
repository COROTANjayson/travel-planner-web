// Phase 5: editor and member work on prep; role permissions are checked.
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
  tripId,
} from "./lib.mjs";
const TRIP = tripId();
const [, editor, member] = accounts();

async function claimAndFinish(page, title) {
  const claim = page.getByRole("button", { name: `Claim ${title}` });
  if (await claim.count()) await claim.click();
  else {
    const done = page.getByRole("button", { name: /^Done · \d+$/ });
    if (
      (await done.count()) &&
      (await done.getAttribute("aria-expanded")) !== "true"
    )
      await done.click();
  }
  const box = page.getByRole("checkbox", { name: `${title} done` });
  await box.waitFor({ timeout: 15000 });
  if (!(await box.isChecked())) await box.click();
  await page.waitForTimeout(1500);
  // Finished tasks move into the collapsed "Done · N" section.
  const done = page.getByRole("button", { name: /^Done · \d+$/ });
  if ((await done.getAttribute("aria-expanded")) !== "true") await done.click();
  await page.waitForTimeout(500);
  if (
    !(await page.getByRole("checkbox", { name: `${title} done` }).isChecked())
  )
    throw new Error("not marked done");
}

async function asPerson(person, role, own) {
  const { browser, page } = await open();
  try {
    await login(page, person, `/trips/${TRIP}`);
    await page
      .getByRole("heading", { name: "Siargao surf & island hopping" })
      .waitFor();
    await step(`${role}: itinerary edit controls`, async () => {
      const add = await page
        .getByRole("button", { name: "Add activity", exact: true })
        .count();
      if (role === "editor" && !add)
        throw new Error("editor can't add activities");
      if (role === "member" && add) throw new Error("member sees Add activity");
    });
    await step(`${role}: People dialog has no invite tools`, async () => {
      await page.getByRole("button", { name: /^People/ }).click();
      const d = page.getByRole("dialog", { name: "People" });
      await d.getByRole("region", { name: "On this trip" }).waitFor();
      if (await d.getByRole("textbox", { name: "Invite by email" }).count())
        throw new Error("invite form visible");
      if (await d.getByText("People you’ve travelled with").count())
        throw new Error("friends list visible");
      await d.getByRole("button", { name: "Close dialog" }).click();
    });
    await page.getByRole("button", { name: "Prep", exact: true }).click();
    await page.getByRole("region", { name: "Prep" }).waitFor();
    await page.waitForTimeout(1500);
    for (const title of own)
      await step(`${role}: claims and finishes "${title}"`, () =>
        claimAndFinish(page, title),
      );
    await step(`${role}: ticks the everyone task`, async () => {
      const title =
        "Withdraw cash in Manila (ATMs in General Luna often run dry)";
      const box = page.getByRole("checkbox", { name: `${title} done` });
      if (!(await box.isChecked())) await box.click();
      await page.waitForTimeout(1500);
      if (
        !(await page
          .getByRole("checkbox", { name: `${title} done` })
          .isChecked())
      )
        throw new Error("not ticked");
    });
    fs.writeFileSync(
      path.join(OUT, `p5-${role}-prep.aria.txt`),
      await page.locator("main").ariaSnapshot(),
    );
    await shot(page, `p5-${role}-prep`);
    await page.getByRole("button", { name: "Back to itinerary" }).click();
    await page.getByRole("button", { name: "Expenses", exact: true }).click();
    await page.getByRole("region", { name: "Group totals" }).waitFor();
    await step(`${role}: sees own share ₱18,066.67 of ₱54,200`, async () => {
      const totals = await page
        .getByRole("region", { name: "Group totals" })
        .innerText();
      if (!/₱54,200/.test(totals) || !/₱18,066\.6[67]/.test(totals))
        throw new Error(totals.replace(/\n/g, " | "));
    });
    await page.getByRole("button", { name: "Personal", exact: true }).click();
    await page.waitForTimeout(2000);
    fs.writeFileSync(
      path.join(OUT, `p5-${role}-personal.aria.txt`),
      await page.locator("main").ariaSnapshot(),
    );
  } finally {
    await browser.close();
  }
}

(async () => {
  await asPerson(editor, "editor", [
    "Web check-in 48 hours before",
    "Book surf instructors",
  ]);
  await asPerson(member, "member", ["Buy reef-safe sunscreen"]);
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
})();
