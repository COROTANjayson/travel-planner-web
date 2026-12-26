// Phase 6: the "People you've travelled with" list with real shared-trip data.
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
const TEMPLATE = "Siargao 5-day surf & islands";
const [owner, editor, member] = accounts();
const dump = async (page, name) => {
  fs.writeFileSync(
    path.join(OUT, name + ".aria.txt"),
    await page.locator("body").ariaSnapshot(),
  );
  await shot(page, name);
};
const FRIENDS = "People you’ve travelled with";

async function templateFlow(page) {
  await page
    .getByRole("heading", { name: "Siargao surf & island hopping" })
    .waitFor();
  await step("template: save the trip as a private template", async () => {
    await nav(page, "/templates");
    await page.getByRole("button", { name: "Saved by me" }).click();
    await page.waitForTimeout(2500);
    if (await page.getByText(TEMPLATE).count())
      return console.log("  template exists");
    await nav(page, `/trips/${TRIP}`);
    await page.getByRole("button", { name: "Save as template" }).click();
    const d = page.getByRole("dialog", { name: "Save as template" });
    await d.getByRole("textbox", { name: /Template name/ }).fill(TEMPLATE);
    await d
      .getByRole("textbox", { name: /Description/ })
      .fill(
        "Five easy days in General Luna: surf at Cloud 9, island hopping, Sugba Lagoon and the Magpupungko rock pools. Built for a barkada of three.",
      );
    await d.getByRole("button", { name: "Save template" }).click();
    await d.waitFor({ state: "hidden", timeout: 20000 });
  });
  await nav(page, "/templates");
  await page.getByRole("button", { name: "Saved by me" }).click();
  await page.getByText(TEMPLATE).first().waitFor({ timeout: 20000 });
  await dump(page, "p6-templates");
  await page.getByText(TEMPLATE).first().click();
  await page.waitForTimeout(2500);
  await dump(page, "p6-template");
  await step(
    "template: per-person estimate matches the trip's split (PHP 18,066.67)",
    async () => {
      await page
        .getByText("about PHP 18,066.67 each")
        .first()
        .waitFor({ timeout: 10000 });
    },
  );
  await step("template: start a new trip from it", async () => {
    await page
      .getByRole("button", { name: "Use this template", exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page.waitForURL(/\/trips\/new\?template=/, { timeout: 20000 });
  });
  await page.waitForTimeout(2000);
  await dump(page, "p6-step1");
  await step("template step 1 → 2", async () => {
    await page.getByRole("button", { name: /^(Next|Continue)/ }).click();
    await page.getByRole("heading", { name: /Who’s coming/ }).waitFor();
  });
  await page.waitForTimeout(2500);
  await dump(page, "p6-step2");
  const list = page.getByRole("list", { name: FRIENDS });
  await step("friends list: shows both travel companions, not me", async () => {
    await page.getByText(FRIENDS).waitFor({ timeout: 15000 });
    const text = await list.innerText();
    if (!text.includes(editor.email) || !text.includes(member.email))
      throw new Error("missing companion: " + text);
    if (text.includes(owner.email)) throw new Error("lists myself");
  });
  await step("friends list: typing filters by email", async () => {
    await page
      .getByRole("textbox", { name: "Email they sign in with" })
      .fill("trequeus");
    await page.waitForTimeout(500);
    const text = await list.innerText();
    if (!text.includes(member.email) || text.includes(editor.email))
      throw new Error("filter wrong: " + text);
  });
  await step(
    "friends list: typing filters by name (no match hides list)",
    async () => {
      await page
        .getByRole("textbox", { name: "Email they sign in with" })
        .fill("zzz-nobody");
      await page.waitForTimeout(500);
      if (await page.getByText(FRIENDS).count())
        throw new Error("list shown with no match");
      await page
        .getByRole("textbox", { name: "Email they sign in with" })
        .fill("");
    },
  );
  await step(
    "friends list: click adds to People to invite and leaves the list",
    async () => {
      await list
        .getByRole("button", {
          name: new RegExp(member.email.replace(/[.]/g, "\\.")),
        })
        .click();
      const invite = page.getByRole("list", { name: "People to invite" });
      await invite.getByText(member.email).waitFor();
      if ((await list.innerText()).includes(member.email))
        throw new Error("still suggested after adding");
      if (
        await page
          .getByRole("textbox", { name: "Email they sign in with" })
          .inputValue()
      )
        throw new Error("email box not cleared");
    },
  );
  await step(
    "friends list: removing them from People to invite brings them back",
    async () => {
      await page
        .getByRole("button", { name: `Remove ${member.email}` })
        .click();
      await list.getByText(member.email).waitFor();
    },
  );
  await dump(page, "p6-step2-after");
  await step("template: leave without creating a trip", async () => {
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("heading", { name: "When are you going?" }).waitFor();
    await page
      .getByRole("button", { name: "Cancel", exact: true })
      .or(page.getByRole("link", { name: "Cancel", exact: true }))
      .first()
      .click();
    await page.waitForURL((u) => !u.toString().includes("/trips/new"), {
      timeout: 15000,
    });
  });
}

async function removeAndReinvite(page) {
  await nav(page, `/trips/${TRIP}`);
  await page.getByRole("button", { name: /^People/ }).click();
  const d = page.getByRole("dialog", { name: "People" });
  const onTrip = d.getByRole("region", { name: "On this trip" });
  await onTrip.waitFor();
  await step("people: owner removes the member", async () => {
    const row = onTrip.getByRole("listitem").filter({ hasText: member.email });
    if (!(await row.count())) return console.log("  already removed");
    await row.getByRole("button", { name: /^Role for / }).click();
    await page.getByRole("menuitem", { name: "Remove from trip" }).click();
    const confirm = page.getByRole("alertdialog");
    await confirm.waitFor();
    await confirm.getByRole("button", { name: /remove/i }).click();
    await onTrip
      .getByRole("listitem")
      .filter({ hasText: member.email })
      .waitFor({ state: "detached", timeout: 15000 });
  });
  const list = d.getByRole("list", { name: FRIENDS });
  await step(
    "people: removed member now shows in the friends list, editor does not",
    async () => {
      await d.getByRole("tab", { name: "Invite" }).click();
      await d.getByText(FRIENDS).waitFor({ timeout: 15000 });
      const text = await list.innerText();
      if (!text.includes(member.email))
        throw new Error("member missing: " + text);
      if (text.includes(editor.email))
        throw new Error("current editor suggested");
    },
  );
  await step(
    "people: click fills the email box, then invite as member",
    async () => {
      await list
        .getByRole("button", {
          name: new RegExp(member.email.replace(/[.]/g, "\\.")),
        })
        .click();
      const box = d.getByRole("textbox", { name: "Invite by email" });
      // Picking appends ", " so another address can follow.
      if ((await box.inputValue()).replace(/[,\s]+$/, "") !== member.email)
        throw new Error("email box: " + (await box.inputValue()));
      await d.getByRole("button", { name: "Invite", exact: true }).click();
      // The pending list lives on the Members tab.
      await d.getByRole("tab", { name: /^Members/ }).click();
      await d
        .getByRole("region", { name: "Waiting to join" })
        .getByText(member.email)
        .waitFor({ timeout: 15000 });
    },
  );
  await step("people: pending invitee is no longer suggested", async () => {
    await d.getByRole("tab", { name: "Invite" }).click();
    await page.waitForTimeout(1500);
    if (
      (await d.getByText(FRIENDS).count()) &&
      (await list.innerText()).includes(member.email)
    )
      throw new Error("pending invitee suggested");
  });
  await dump(page, "p6-people");
}

async function rejoin() {
  const { browser, page } = await open();
  try {
    await login(page, member, "/invitations");
    await step("invitations: member sees the Siargao invite", async () => {
      await page
        .getByText("Siargao surf & island hopping")
        .first()
        .waitFor({ timeout: 20000 });
    });
    await step("invitations: member accepts (real click)", async () => {
      await page
        .getByRole("button", { name: /^Accept/ })
        .first()
        .click();
      await page.waitForTimeout(3000);
      await nav(page, `/trips/${TRIP}`);
      await page
        .getByRole("heading", { name: "Siargao surf & island hopping" })
        .waitFor({ timeout: 20000 });
    });
    await step(
      "expenses: shares are back to 3 people after rejoining",
      async () => {
        await page
          .getByRole("button", { name: "Expenses", exact: true })
          .click();
        const totals = await page
          .getByRole("region", { name: "Group totals" })
          .innerText();
        if (!/₱54,200/.test(totals) || !/₱18,066\.6[67]/.test(totals))
          throw new Error(totals.replace(/\n/g, " | "));
        const rows = await page
          .getByRole("list", { name: "Group expenses" })
          .innerText();
        if ((rows.match(/3 people/g) || []).length !== 7)
          throw new Error(
            "not all 7 expenses split by 3: " + rows.slice(0, 300),
          );
      },
    );
  } finally {
    await browser.close();
  }
}

(async () => {
  const { browser, page } = await open();
  try {
    await login(page, owner, `/trips/${TRIP}`);
    if (!process.env.SKIP_TEMPLATE) await templateFlow(page);
    if (!process.env.SKIP_REMOVE) await removeAndReinvite(page);
  } finally {
    await browser.close();
  }
  if (!process.env.SKIP_REMOVE) await rejoin();
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
})();
