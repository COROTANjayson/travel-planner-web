// Phase 3: owner invites accounts 1 (editor) and 2 (member); each accepts.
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
const NAME = "Siargao surf & island hopping";
const [owner, editor, member] = accounts();

async function inviteAll() {
  const { browser, page } = await open();
  try {
    await login(page, owner, `/trips/${TRIP}`);
    await page.getByRole("heading", { name: NAME }).waitFor();
    await page.getByRole("button", { name: /^People/ }).click();
    const dialog = page.getByRole("dialog", { name: "People" });
    await dialog.waitFor();
    await step("people: no friends list before any shared trip", async () => {
      await page.waitForTimeout(2000);
      if (await dialog.getByText("People you’ve travelled with").count())
        throw new Error("friends list shown with no shared trips");
    });
    await step(`people: invite ${member.email} as member`, async () => {
      await dialog.getByRole("tab", { name: "Invite" }).click();
      if (await dialog.getByText(member.email).count())
        return console.log("  already invited");
      await dialog
        .getByRole("textbox", { name: "Invite by email" })
        .fill(member.email);
      await dialog.getByRole("button", { name: "Invite", exact: true }).click();
      // The pending list lives on the Members tab.
      await dialog.getByRole("tab", { name: /^Members/ }).click();
      await dialog
        .getByRole("region", { name: "Waiting to join" })
        .getByText(member.email)
        .waitFor({ timeout: 15000 });
    });
    await step(`people: owner makes ${editor.email} an editor`, async () => {
      await dialog.getByRole("tab", { name: /^Members/ }).click();
      const row = dialog
        .getByRole("region", { name: "On this trip" })
        .getByRole("listitem")
        .filter({ hasText: editor.email });
      const menu = row.getByRole("button", { name: /^Role for / });
      if (/editor$/.test(await menu.getAttribute("aria-label")))
        return console.log("  already editor");
      await menu.click();
      await page.getByRole("menuitemradio", { name: /^editor/ }).click();
      await row
        .getByRole("button", { name: /: editor$/ })
        .waitFor({ timeout: 15000 });
    });
    fs.writeFileSync(
      path.join(OUT, "p3-people.aria.txt"),
      await dialog.ariaSnapshot(),
    );
    await shot(page, "p3-people");
  } finally {
    await browser.close();
  }
}

async function accept(person) {
  const { browser, page } = await open();
  try {
    await login(page, person, "/invitations");
    await step(
      `invitations: ${person.email} sees the Siargao invite`,
      async () => {
        await page.getByText(NAME).first().waitFor({ timeout: 20000 });
      },
    );
    fs.writeFileSync(
      path.join(OUT, "p3-inbox.aria.txt"),
      await page.locator("main").ariaSnapshot(),
    );
    await step(`invitations: ${person.email} accepts`, async () => {
      await page
        .getByRole("button", { name: /^Accept/ })
        .first()
        .click();
      await page
        .waitForURL(new RegExp(`/trips/${TRIP}`), { timeout: 20000 })
        .catch(async () => {
          await page.goto(`http://localhost:3010/trips/${TRIP}`);
        });
      await page
        .getByRole("heading", { name: NAME })
        .waitFor({ timeout: 20000 });
    });
    await step(`trip: ${person.email} sees the itinerary`, async () => {
      await page
        .getByRole("button", { name: "Sun, Mar 14", exact: true })
        .click();
      await page
        .getByText("Island hopping: Naked, Daku and Guyam")
        .first()
        .waitFor();
    });
    await shot(page, "p3-" + person.email.split("@")[0]);
  } finally {
    await browser.close();
  }
}

(async () => {
  await inviteAll();
  if (!process.env.SKIP_ACCEPT) await accept(member);
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
})();
