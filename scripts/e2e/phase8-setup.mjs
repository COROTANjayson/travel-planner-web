// Phase 8: the optional steps after Create trip, and putting standalone
// expenses on an activity. Creates its own trips and deletes them at the end.
import assert from "node:assert/strict";
import {
  accounts,
  open,
  login,
  nav,
  shot,
  step as run,
  results,
} from "./lib.mjs";

const [owner, , member] = accounts();
const NAME = `Setup check ${Date.now()}`;
const TASK =
  "Book the ferry to the island before the holiday weekend sells out";
const made = [];

/** Reads the API as the signed-in user, with the token the app just used. */
function watchToken(page) {
  let authorization;
  page.on("request", (request) => {
    authorization = request.headers().authorization ?? authorization;
  });
  return (method, path) =>
    page.evaluate(
      async ([method, path, authorization]) => {
        const response = await fetch(`/api/v1/${path}`, {
          method,
          headers: { authorization },
        });
        return response.status === 204
          ? { status: 204 }
          : { status: response.status, body: await response.json() };
      },
      [method, path, authorization],
    );
}

/** Each step builds on the one before, so the first failure ends the phase. */
async function step(name, fn) {
  await run(name, fn);
  if (results.at(-1)[0] === "PASS") return;
  await shot(page, "p8-failed");
  throw new Error(`Stopped at: ${name}`);
}

const heading = (page, name) =>
  page.getByRole("heading", { level: 1, name }).waitFor();
const main = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
/** Every step at both widths, for a look afterwards. */
async function shots(page, name) {
  await shot(page, `p8-${name}`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await shot(page, `p8-${name}-phone`);
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  assert.equal(wide, false, `${name} scrolls sideways on phones`);
  await page.setViewportSize({ width: 1366, height: 900 });
}

async function createTrip(page, name) {
  await page.locator("a[href='/trips']:visible").first().click();
  await page.getByRole("button", { name: "Create a trip" }).first().click();
  await page.waitForURL(/\/trips\/new/);
  await page
    .getByRole("textbox", { name: /Where are you going/ })
    .fill("Siargao");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByRole("button", {
      name: /^Siargao Siargao, Surigao del Norte.*Philippines/,
    })
    .click();
  await page.getByRole("button", { name: /^Dates/ }).click();
  const march = page.getByRole("grid", { name: "March 2027" });
  for (let i = 0; i < 6 && !(await march.isVisible()); i++)
    await page.getByRole("button", { name: "Go to the Next Month" }).click();
  await page.getByRole("button", { name: /March 12th, 2027/ }).click();
  await page.getByRole("button", { name: /March 16th, 2027/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("textbox", { name: "Trip name" }).fill(name);
  await main(page, "Create trip");
  await page.waitForURL(/\/trips\/\d+\/setup\?step=people/);
  const id = Number(page.url().match(/\/trips\/(\d+)/)[1]);
  made.push(id);
  return id;
}

const { browser, page } = await open();
page.setDefaultTimeout(10000);
const call = watchToken(page);
try {
  await login(page, owner, "/trips");
  await step("setup: every step can be skipped", async () => {
    const id = await createTrip(page, `${NAME} skipped`);
    for (const title of [
      "Who’s coming?",
      "What needs doing first?",
      "What’s the plan?",
    ]) {
      await heading(page, title);
      await main(page, "Skip");
    }
    await heading(page, "What will it cost?");
    await main(page, "Go to trip");
    await page.waitForURL(new RegExp(`/trips/${id}$`));
  });

  let id;
  await step("setup: emails become chips, Continue confirms", async () => {
    id = await createTrip(page, NAME);
    await heading(page, "Who’s coming?");
    const email = page.getByRole("textbox", { name: "Invite by email" });
    await email.pressSequentially("gone@example.com ");
    const chips = page.getByRole("list", { name: "People to invite" });
    await chips.getByText("gone@example.com").waitFor();
    assert.equal(await email.inputValue(), "");
    await page.getByRole("button", { name: "Remove gone@example.com" }).click();
    await chips.waitFor({ state: "detached" });
    // A typed address with no separator is still added on Continue.
    await email.fill(member.email);
    // Hovered, for a look at the row against its avatar.
    await page
      .getByRole("list", { name: "People you’ve travelled with" })
      .getByRole("button")
      .first()
      .hover();
    await shot(page, "p8-people-hover");
    await shots(page, "people");
    // The suggestions float over the footer; Escape closes them.
    await email.press("Escape");
    await main(page, "Continue");
    const confirm = page.getByRole("alertdialog");
    await confirm.getByText("Invite 1 person?").waitFor();
    await confirm.getByText(member.email).waitFor();
    await shots(page, "people-confirm");
    await confirm.getByRole("button", { name: "Invite" }).click();
    await heading(page, "What needs doing first?");
    // The finished step shows as done.
    await page
      .getByRole("navigation", { name: "Trip setup" })
      .getByRole("link", { name: /^People\s*,\s*done$/ })
      .waitFor();
    const { body } = await call("GET", `trips/${id}/invitations?limit=10`);
    assert.equal(body.length, 1);
    assert.equal(body[0].role, "member");
  });

  await step("setup: an invalid email keeps the step open", async () => {
    await page.goBack();
    await heading(page, "Who’s coming?");
    const email = page.getByRole("textbox", { name: "Invite by email" });
    await email.fill("not-an-email");
    await main(page, "Continue");
    await page.getByRole("alert").getByText("Check not-an-email.").waitFor();
    assert.equal(await email.inputValue(), "not-an-email");
    await email.fill("");
    await main(page, "Continue");
    await heading(page, "What needs doing first?");
  });

  await step("setup: prep tasks add by Enter and by Continue", async () => {
    const task = page.getByRole("textbox", { name: "Task" });
    await task.fill(TASK);
    await task.press("Enter");
    await page
      .getByRole("list", { name: "Tasks added" })
      .getByText(TASK)
      .waitFor();
    // The row folds into a button; focus waits there for the next task.
    const more = page.getByRole("button", { name: "Add task" });
    await more.waitFor();
    assert.equal(await task.count(), 0);
    assert.ok(
      await more.evaluate((el) => el === document.activeElement),
      "Focus moves to Add task",
    );
    await shots(page, "prep-folded");
    await more.press("Enter");
    await task.waitFor();
    assert.ok(
      await task.evaluate((el) => el === document.activeElement),
      "Add task opens the row on the name",
    );
    await page.getByRole("combobox", { name: "Who" }).click();
    await page.getByRole("option", { name: "Everyone" }).click();
    await task.fill("Check passports");
    await shots(page, "prep");
    await main(page, "Continue");
    await heading(page, "What’s the plan?");
    const { body } = await call("GET", `trips/${id}/prep-tasks`);
    assert.deepEqual(body.map((t) => t.kind).sort(), [
      "everyone",
      "one_person",
    ]);
  });

  await step("setup: a reload keeps the step", async () => {
    await nav(page, `/trips/${id}/setup?step=activities`);
    await heading(page, "What’s the plan?");
  });

  await step("setup: activities follow each other", async () => {
    const name = page.getByRole("textbox", { name: "Name" });
    const start = page.locator("#setup-activity-start-time");
    assert.equal(await start.inputValue(), "09:00");
    await name.fill("Island hopping");
    await name.press("Enter");
    const list = page.getByRole("list", { name: "Activities on Fri, Mar 12" });
    await list.getByText("Island hopping").waitFor();
    assert.equal(await start.inputValue(), "10:00");
    await start.fill("23:30");
    await name.fill("Night market");
    await name.press("Enter");
    await list.getByText("Night market").waitFor();
    assert.equal(
      await start.inputValue(),
      "23:30",
      "The next day never starts",
    );
    // A custom length sets the end time.
    await page.getByRole("combobox", { name: "Duration" }).click();
    await page.getByRole("option", { name: "Custom" }).click();
    await page.getByRole("textbox", { name: "Hours" }).fill("0");
    await page.getByRole("textbox", { name: "Minutes" }).fill("45");
    await start.fill("20:00");
    await name.fill("Sunset walk");
    await name.press("Enter");
    await list.getByText("8:00 PM – 8:45 PM").waitFor();
    await page.getByRole("combobox", { name: "Day" }).click();
    await page.getByRole("option", { name: "Sat, Mar 13" }).click();
    assert.equal(await start.inputValue(), "09:00");
    await start.click();
    await shots(page, "activities");
    await start.press("Escape");
    await main(page, "Continue");
    await heading(page, "What will it cost?");
  });

  await step(
    "setup: a failed save keeps the row and adds it once",
    async () => {
      const name = page.getByRole("textbox", { name: "Name" });
      const amount = page.locator("#setup-expense-amount");
      await name.fill("Van rental");
      await main(page, "Go to trip");
      await page.getByRole("alert").first().waitFor();
      await amount.fill("3000");
      const failing = (url) => url.pathname.endsWith(`/trips/${id}/expenses`);
      let fail = true;
      await page.context().route(failing, (route) =>
        fail
          ? route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({ error: "Please try again." }),
            })
          : route.fallback(),
      );
      await main(page, "Add");
      await page.getByRole("alert").first().waitFor();
      assert.equal(await name.inputValue(), "Van rental");
      await shots(page, "expenses-error");
      fail = false;
      await main(page, "Add");
      const list = page.getByRole("list", { name: "Expenses added" });
      await list.getByText("Van rental").waitFor();
      assert.equal(await list.getByRole("listitem").count(), 1);
      // The same row again is a second expense, and can be added after a removal.
      for (const total of [2, 2]) {
        await name.fill("Van rental");
        await amount.fill("3000");
        await main(page, "Add");
        await list
          .getByRole("listitem")
          .nth(total - 1)
          .waitFor();
        await list
          .getByRole("button", { name: "Remove Van rental" })
          .first()
          .click();
        await main(page, "Delete expense");
        await list.getByRole("listitem").nth(1).waitFor({ state: "detached" });
      }
    },
  );

  await step("setup: Go to trip adds the last typed expense", async () => {
    const name = page.getByRole("textbox", { name: "Name" });
    await name.fill("Boat hire");
    await page.locator("#setup-expense-amount").fill("1200");
    // For: pick the kind first, then which one; activities show their time.
    const kind = page.getByRole("combobox", { name: "For" });
    await kind.click();
    await page.getByRole("option", { name: "Activity" }).click();
    await main(page, "Add");
    await page.getByRole("alert").getByText("Choose an activity.").waitFor();
    await page.getByRole("combobox", { name: "Which activity" }).click();
    await page
      .getByRole("option", { name: /Night market.*11:30 PM/ })
      .waitFor();
    await shot(page, "p8-expenses-for");
    await page.keyboard.press("Escape");
    await kind.click();
    await page.getByRole("option", { name: "Prep task" }).click();
    await page.getByRole("combobox", { name: "Which prep task" }).click();
    await page.getByRole("option", { name: "Check passports" }).waitFor();
    await page.keyboard.press("Escape");
    await kind.click();
    await page.getByRole("option", { name: "None" }).click();
    await shots(page, "expenses");
    await main(page, "Go to trip");
    await page.waitForURL(new RegExp(`/trips/${id}$`));
    const { body } = await call("GET", `trips/${id}/expense-ledger`);
    assert.equal(body.expenses.length, 2);
    assert.ok(body.expenses.every((e) => e.estimate && !e.activity_id));
  });

  await step("expenses: link one from the Expenses page", async () => {
    await page.locator("a[href$='/expenses']:visible").first().click();
    await page
      .getByRole("button", { name: "More options for Van rental" })
      .first()
      .click();
    await page.getByRole("button", { name: /^Edit/ }).click();
    const dialog = page.getByRole("dialog", { name: "Edit expense" });
    await dialog.getByRole("combobox", { name: "Activity" }).click();
    await page.getByRole("option", { name: /Island hopping/ }).click();
    await shot(page, "p8-link-from-expense");
    await dialog.getByRole("button", { name: "Save expense" }).click();
    await dialog.waitFor({ state: "detached" });
  });

  await step("expenses: link one from inside the activity", async () => {
    await page.locator(`a[href$='/trips/${id}']:visible`).first().click();
    await page
      .getByRole("button", { name: /Island hopping/ })
      .first()
      .click();
    await page.getByRole("button", { name: /Expenses.*1 expense/ }).click();
    await page
      .getByRole("button", { name: "Add expense", exact: true })
      .click();
    await shot(page, "p8-add-expense-menu");
    await page.getByRole("button", { name: /^Existing expense/ }).click();
    const dialog = page.getByRole("dialog", { name: "Add existing expense" });
    await dialog.getByRole("checkbox", { name: /Boat hire/ }).check();
    await shot(page, "p8-existing-expense");
    await dialog.getByRole("button", { name: "Add 1 expense" }).click();
    await dialog.waitFor({ state: "detached" });
    const { body } = await call("GET", `trips/${id}/expense-ledger`);
    assert.ok(
      body.expenses.every((e) => e.estimate && e.activity_name),
      "Both are on the activity and still follow the headcount",
    );
  });

  await step(
    "setup: the split updates when an invited person joins",
    async () => {
      const guest = await open({ mobile: true });
      try {
        await login(guest.page, member, "/invitations");
        const invite = guest.page
          .getByRole("listitem")
          .filter({ hasText: NAME });
        await invite.getByRole("button", { name: /^Accept/ }).click();
        await guest.page.waitForURL(new RegExp(`/trips/${id}`));
        // Only the owner sets up a trip.
        await nav(guest.page, `/trips/${id}/setup?step=expenses`);
        await guest.page.waitForURL(new RegExp(`/trips/${id}$`));
      } finally {
        await guest.browser.close();
      }
      const { body } = await call("GET", `trips/${id}/expense-ledger`);
      assert.ok(
        body.expenses.every((e) => e.estimate && e.shares.length === 2),
      );
    },
  );
} catch (error) {
  // Failed steps are already listed; anything else is a crash.
  if (results.at(-1)?.[0] !== "FAIL") throw error;
} finally {
  await run("setup: remove the trips this phase made", async () => {
    for (const id of made)
      assert.equal((await call("DELETE", `trips/${id}`)).status, 204);
  });
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
  await browser.close();
}
