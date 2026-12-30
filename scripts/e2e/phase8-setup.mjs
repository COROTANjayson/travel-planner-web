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
const madeTrips = [];
let template;

/** Reads the API as the signed-in user, with the token the app just used. */
function watchToken(page) {
  let authorization;
  page.on("request", (request) => {
    authorization = request.headers().authorization ?? authorization;
  });
  return (method, path, body) =>
    page.evaluate(
      async ([method, path, authorization, body]) => {
        const response = await fetch(`/api/v1/${path}`, {
          method,
          headers: {
            authorization,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        return response.status === 204
          ? { status: 204 }
          : { status: response.status, body: await response.json() };
      },
      [method, path, authorization, body],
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
  madeTrips.push(id);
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
      "What’s the plan?",
      "What needs doing first?",
      "What will it cost?",
    ]) {
      await heading(page, title);
      await main(page, "Skip for now");
    }
    // Nothing was added, so the review offers Add for every step.
    await heading(page, "Siargao is ready");
    await page.getByText("Your trip is saved. Fill in the rest").waitFor();
    const summary = page.getByRole("list", { name: "Summary" });
    assert.equal(
      await summary.getByRole("button", { name: /^Add/ }).count(),
      4,
    );
    await shots(page, "review-skipped");
    await page.getByRole("button", { name: "Go to trip" }).click();
    await page.waitForURL(new RegExp(`/trips/${id}$`));
  });

  let id;
  await step("setup: friends with the same name stay apart", async () => {
    const friends = (url) => url.pathname.endsWith("/me/travel-companions");
    await page.context().route(friends, (route) =>
      route.fulfill({
        json: [
          { user_id: 1, display_name: "Ana", email: "ana1@example.com" },
          { user_id: 2, display_name: "Ana", email: "ana2@example.com" },
          { user_id: 3, display_name: "", email: "noname@example.com" },
        ],
      }),
    );
    const made = await createTrip(page, `${NAME} friends`);
    await nav(page, `/trips/${made}/setup?step=people`);
    await page.getByRole("button", { name: "noname@example.com" }).waitFor();
    await page.getByRole("button", { name: "Ana", exact: true }).nth(1).click();
    const people = page.getByRole("list", { name: "People on this trip" });
    await people.getByText("ana2@example.com").waitFor();
    assert.equal(await people.getByText("ana1@example.com").count(), 0);
    await page.context().unroute(friends);
    await nav(page, "/trips");
  });

  await step("setup: people are listed, then invited on Continue", async () => {
    id = await createTrip(page, NAME);
    await heading(page, "Who’s coming?");
    await shots(page, "people-empty");
    const email = page.getByRole("textbox", { name: "Invite by email" });
    await email.fill("paolo@example");
    await main(page, "Add person");
    await page
      .getByRole("alert")
      .getByText("Enter a full email, like name@example.com.")
      .waitFor();
    await shots(page, "people-problem");
    await email.fill("gone@example.com");
    await main(page, "Add person");
    const people = page.getByRole("list", { name: "People on this trip" });
    await people.getByText("gone@example.com").waitFor();
    // Only the new row is pointed out, and only for a moment.
    const pointed = people.locator("li.animate-row-in");
    assert.match((await pointed.allTextContents()).join("|"), /^gone@[^|]*$/);
    await pointed.waitFor({ state: "detached" });
    await page.getByText("2 people", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Remove gone@example.com" }).click();
    // One tap lists someone traveled with before, and takes them off the suggestions.
    const known = page
      .getByText("Traveled with before")
      .locator("..")
      .getByRole("button");
    const friend = (await known.first().innerText()).trim();
    await known.first().click();
    await people.getByText(friend, { exact: true }).first().waitFor();
    assert.ok(!(await known.allInnerTexts()).includes(friend));
    await page.getByRole("button", { name: `Remove ${friend}` }).click();
    // A typed address is listed and invited by the main button.
    await email.fill(member.email);
    await shots(page, "people");
    await main(page, "Invite 1 and continue");
    await heading(page, "What’s the plan?");
    const { body } = await call("GET", `trips/${id}/invitations?limit=10`);
    assert.equal(body.length, 1);
    assert.equal(body[0].role, "member");
    const trip = await call("GET", `trips/${id}`);
    assert.equal(trip.body.currency, "PHP");
  });

  await step(
    "setup: activities follow each other on the chosen day",
    async () => {
      const name = page.getByRole("textbox", { name: "Activity" });
      const start = page.locator("#setup-activity-start-time");
      await page.getByText("Fri, Mar 12 is open").waitFor();
      await shots(page, "plan-empty");
      assert.equal(await start.inputValue(), "09:00");
      await name.fill("Island hopping");
      await name.press("Enter");
      const list = page.getByRole("list", {
        name: "Activities on Fri, Mar 12",
      });
      await list.getByText("Island hopping").waitFor();
      assert.equal(await start.inputValue(), "10:00");
      await page
        .getByText("After that day’s last plan. Ends 11:00 AM")
        .waitFor();
      await page.getByText("Travel", { exact: true }).click();
      await name.fill("Van to the port");
      await shots(page, "plan");
      await main(page, "Add activity");
      await list.getByText("Van to the port").waitFor();
      // Edit loads the row back into the form.
      await page.setViewportSize({ width: 1440, height: 1024 });
      await page.getByRole("button", { name: "Edit Van to the port" }).click();
      await name.fill("Van to General Luna");
      await main(page, "Save changes");
      await list.getByText("Van to General Luna").waitFor();
      assert.equal(await list.getByRole("listitem").count(), 2);
      await page.getByRole("button", { name: /Sat\s*13\s*Open day/ }).click();
      await page.getByText("Sat, Mar 13 is open").waitFor();
      assert.equal(await start.inputValue(), "09:00");
      await main(page, "Continue");
      await heading(page, "What needs doing first?");
    },
  );

  await step("setup: a reload keeps the step", async () => {
    await nav(page, `/trips/${id}/setup?step=prep`);
    await heading(page, "What needs doing first?");
  });

  await step("setup: prep tasks can be for an activity", async () => {
    const task = page.getByRole("textbox", { name: "Task" });
    await shots(page, "prep-empty");
    await main(page, "Add task");
    await page.getByRole("alert").getByText("Name the task first.").waitFor();
    await page.getByRole("button", { name: "Check IDs" }).click();
    assert.equal(await task.inputValue(), "Check IDs");
    await main(page, "Add task");
    const list = page.getByRole("list", { name: "Tasks added" });
    await list.getByText("Check IDs").waitFor();
    await list.getByText("Up for grabs · No deadline").waitFor();
    await task.fill(TASK);
    await page.getByRole("combobox", { name: "What is it for?" }).click();
    await page.getByRole("option", { name: "Island hopping" }).click();
    await page.getByRole("combobox", { name: "Who" }).click();
    await page.getByRole("option", { name: "Everyone" }).click();
    await page.getByRole("button", { name: "Deadline" }).click();
    for (let i = 0; i < 6; i++) {
      if (await page.getByRole("grid", { name: "March 2027" }).isVisible())
        break;
      await page.getByRole("button", { name: "Go to the Next Month" }).click();
    }
    await page.getByRole("button", { name: /March 10th, 2027/ }).click();
    await page
      .getByRole("button", { name: /Deadline/ })
      .getByText("Mar 10, 2027")
      .waitFor();
    await shots(page, "prep");
    // The half-typed row is added by the main button.
    await main(page, "Continue");
    await heading(page, "What will it cost?");
    const { body } = await call("GET", `trips/${id}/prep-tasks`);
    assert.deepEqual(body.map((t) => t.kind).sort(), [
      "everyone",
      "one_person",
    ]);
    const ids = body.find((t) => t.kind === "one_person");
    assert.ok(body.find((t) => t.kind === "everyone").activity);
    // The day isn't shown here, so an edit must leave it alone.
    const dated = await call("PUT", `trips/${id}/prep-tasks/${ids.id}`, {
      title: ids.title,
      activity_id: null,
      date: "2027-03-13",
      due_date: null,
    });
    assert.equal(dated.status, 200);
    await nav(page, `/trips/${id}/setup?step=prep`);
    await page.getByRole("button", { name: "Edit Check IDs" }).click();
    await page.getByRole("textbox", { name: "Task" }).fill("Check all IDs");
    await main(page, "Save changes");
    await page
      .getByRole("list", { name: "Tasks added" })
      .getByText("Check all IDs")
      .waitFor();
    const after = (await call("GET", `trips/${id}/prep-tasks`)).body;
    assert.equal(after.find((t) => t.id === ids.id).date, "2027-03-13");
    await main(page, "Continue");
    await heading(page, "What will it cost?");
  });

  await step(
    "setup: a failed save keeps the row and adds it once",
    async () => {
      const name = page.getByRole("textbox", { name: "Cost" });
      const amount = page.locator("#setup-expense-amount");
      await page.getByText("No costs yet").waitFor();
      await shots(page, "costs-empty");
      await name.fill("Van rental");
      await amount.fill("0");
      await main(page, "Add cost");
      await page
        .getByRole("alert")
        .getByText("Enter an amount above zero.")
        .waitFor();
      await amount.fill("1,200");
      await page.getByText("Split evenly as people join.").waitFor();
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
      await main(page, "Add cost");
      await page.getByRole("alert").first().waitFor();
      assert.equal(await name.inputValue(), "Van rental");
      fail = false;
      await main(page, "Add cost");
      const list = page.getByRole("list", { name: "Costs added" });
      await list.getByText("Van rental").waitFor();
      assert.equal(await list.getByRole("listitem").count(), 1);
    },
  );

  await step(
    "setup: costs can be edited, and set for each person",
    async () => {
      const name = page.getByRole("textbox", { name: "Cost" });
      // Edit replaces the row in place, more than once, and it stays an estimate.
      const costs = page.getByRole("list", { name: "Costs added" });
      for (const [typed, shown] of [
        ["1,600", "₱1,600"],
        ["1,200", "₱1,200"],
      ]) {
        await page.getByRole("button", { name: "Edit Van rental" }).click();
        await page.locator("#setup-expense-amount").fill(typed);
        await main(page, "Save changes");
        await costs.getByText(shown, { exact: true }).waitFor();
        assert.equal(await costs.getByRole("listitem").count(), 1);
      }
      // Each person: the total is the amount times the people on the trip.
      await name.fill("Boat hire");
      await page.locator("#setup-expense-amount").fill("500");
      await page.getByRole("button", { name: "Each person" }).click();
      // A cost can be for one activity or one prep task.
      await page.getByRole("combobox", { name: "What is it for?" }).click();
      await page.getByRole("option", { name: "Island hopping" }).waitFor();
      await page.getByRole("option", { name: "Check all IDs" }).waitFor();
      await page.keyboard.press("Escape");
      await shots(page, "costs");
      await main(page, "Continue");
      await heading(page, "Siargao is ready");
      const { body } = await call("GET", `trips/${id}/expense-ledger`);
      assert.equal(body.expenses.length, 2);
      assert.ok(body.expenses.every((e) => e.estimate));
      const boat = body.expenses.find((e) => e.description === "Boat hire");
      assert.equal(boat.amount_minor, "50000");
    },
  );

  await step("setup: the review sums it up and leads back", async () => {
    const summary = page.getByRole("list", { name: "Summary" });
    await summary.getByText("Siargao · Mar 12 – 16").waitFor();
    await summary.getByText("2 people").waitFor();
    await summary.getByText("You and 1 invited").waitFor();
    await summary.getByText("2 activities").waitFor();
    await summary.getByText("2 tasks").waitFor();
    await summary.getByText("2 costs").waitFor();
    await summary.getByText("₱1,700 in total").waitFor();
    await shots(page, "review");
    // A list that can't load is not an empty one.
    const ledger = (url) =>
      url.pathname.endsWith(`/trips/${id}/expense-ledger`);
    await page.context().route(ledger, (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Please try again." }),
      }),
    );
    await nav(page, `/trips/${id}/setup?step=review`);
    await summary.getByText("Couldn’t load").waitFor();
    await summary.getByRole("button", { name: "Edit costs" }).click();
    await page.getByText("Your costs couldn’t load").waitFor();
    assert.equal(await page.getByText("No costs yet").count(), 0);
    await page.context().unroute(ledger);
    await nav(page, `/trips/${id}/setup?step=review`);
    await summary.getByText("2 costs").waitFor();
    // Step 1 again: the saved trip's details, then on to People without undoing anything.
    await summary.getByRole("button", { name: "Edit trip" }).click();
    await heading(page, "Where to next?");
    await page
      .getByRole("textbox", { name: "Trip name" })
      .fill(`${NAME} renamed`);
    await shots(page, "trip-again");
    await main(page, "Create trip");
    await heading(page, "Who’s coming?");
    assert.equal(
      (await call("GET", `trips/${id}`)).body.name,
      `${NAME} renamed`,
    );
    assert.equal((await call("GET", `trips/${id}/activities`)).body.length, 2);
    await page.getByRole("link", { name: /Costs/ }).click();
    await heading(page, "What will it cost?");
    await main(page, "Continue");
    await page.getByRole("button", { name: "Go to trip" }).click();
    await page.waitForURL(new RegExp(`/trips/${id}$`));
  });

  await step("setup: phones add and edit in a drawer", async () => {
    const phone = await createTrip(page, `${NAME} phone`);
    await page.setViewportSize({ width: 390, height: 844 });
    const drawer = (name) => page.getByRole("dialog", { name, exact: true });
    // Any drawer: its title can change while it slides out.
    const closed = () =>
      page.getByRole("dialog").waitFor({ state: "detached" });
    // People: the page is only the list; the email, friends and link are in the drawer.
    await page.getByText("Share a link").waitFor({ state: "detached" });
    await main(page, "Add person");
    await drawer("Add person").getByText("Share a link").waitFor();
    const email = drawer("Add person").getByRole("textbox");
    await email.fill("nope@example");
    await page.waitForTimeout(400);
    await shot(page, "p8-drawer-person");
    await drawer("Add person")
      .getByRole("button", { name: "Add person" })
      .click();
    await page.getByText("Enter a full email").waitFor();
    await email.fill("later@example.com");
    await email.press("Enter");
    await closed();
    await page.getByText("later@example.com").waitFor();
    await page
      .getByRole("button", { name: "Remove later@example.com" })
      .click();
    await main(page, "Skip for now");
    // Each other step: add, then tap the row to edit it.
    for (const [noun, title, field, next] of [
      ["activity", "What’s the plan?", "Activity", "Continue"],
      ["task", "What needs doing first?", "Task", "Continue"],
      ["cost", "What will it cost?", "Cost", "Continue"],
    ]) {
      await heading(page, title);
      await main(page, `Add ${noun}`);
      const add = drawer(`Add ${noun}`);
      await add.getByRole("textbox", { name: field }).fill("Boat");
      // Lists and calendars open above the drawer and leave it open.
      if (noun === "cost") {
        await add.locator("#setup-expense-amount").fill("300");
        await add.getByRole("combobox", { name: "Currency" }).click();
        await page.getByRole("option", { name: "JPY" }).click();
        await add.getByRole("button", { name: /^Date/ }).click();
        await page.getByRole("button", { name: /March 13th, 2027/ }).click();
        await add.getByText("Mar 13, 2027").waitFor();
      }
      if (noun === "task") {
        await add.getByRole("combobox", { name: "Who" }).click();
        await page.getByRole("option", { name: "Everyone" }).click();
        await add.getByRole("combobox", { name: "What is it for?" }).click();
        await page.getByRole("option", { name: "Big boat" }).click();
      }
      if (noun === "activity") {
        await add.getByRole("combobox", { name: "Duration" }).click();
        await page.getByRole("option", { name: "2 hours" }).click();
        await add.getByText("Ends 11:00 AM").waitFor();
      }
      await page.waitForTimeout(400);
      await shot(page, `p8-drawer-${noun}`);
      // Closing keeps a new row's text for next time, and saves nothing.
      await add.getByRole("button", { name: "Close dialog" }).click();
      await closed();
      await page.getByRole("button", { name: "Skip for now" }).waitFor();
      await main(page, `Add ${noun}`);
      assert.equal(
        await add.getByRole("textbox", { name: field }).inputValue(),
        "Boat",
      );
      await add.getByRole("button", { name: `Add ${noun}` }).click();
      await closed();
      await page.getByRole("button", { name: "Edit Boat" }).click();
      const edit = drawer(`Edit ${noun}`);
      await edit.getByRole("textbox", { name: field }).fill("Dropped");
      await edit.getByRole("button", { name: "Close dialog" }).click();
      await closed();
      await page.getByRole("button", { name: "Edit Boat" }).click();
      assert.equal(
        await edit.getByRole("textbox", { name: field }).inputValue(),
        "Boat",
        "A dismissed edit is dropped",
      );
      await edit.getByRole("textbox", { name: field }).fill("Big boat");
      await edit.getByRole("button", { name: "Save changes" }).click();
      await closed();
      await page.getByRole("button", { name: "Edit Big boat" }).waitFor();
      // The edited row's choices don't carry over to a new one.
      await main(page, `Add ${noun}`);
      const [choice, standard] = {
        activity: ["Duration", "1 hour"],
        task: ["Who", "Up for grabs"],
        cost: ["Currency", "PHP"],
      }[noun];
      await add
        .getByRole("combobox", { name: choice })
        .getByText(standard)
        .waitFor();
      if (noun === "cost") await add.getByText("Mar 12, 2027").waitFor();
      await add.getByRole("button", { name: "Close dialog" }).click();
      await closed();
      await shot(page, `p8-list-${noun}`);
      await main(page, next);
    }
    await heading(page, "Siargao is ready");
    await page.getByText("¥300 in total").waitFor();
    await page.setViewportSize({ width: 1366, height: 900 });
    await nav(page, `/trips/${id}`);
    assert.ok(phone);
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
    const boat = body.expenses.find((e) => e.description === "Boat hire");
    assert.equal(boat.amount_minor, "50000", "Still one person's part");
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
      const boat = body.expenses.find((e) => e.description === "Boat hire");
      assert.equal(boat.amount_minor, "100000", "₱500 each for two");
    },
  );

  await step(
    "template: one step, with times, then the same setup",
    async () => {
      const saved = await call("POST", `trips/${id}/templates`, {
        name: `${NAME} template`,
        description: "",
        cover: "",
        visibility: "private",
      });
      assert.equal(saved.status, 201);
      template = saved.body.id;
      await nav(page, `/trips/new?template=${template}&start=2027-05-03`);
      await heading(page, "When are you going?");
      await page
        .getByText("Comes with 2 activities, 2 prep tasks and 2")
        .waitFor();
      await page
        .getByText(
          "The template is 5 days, so picking the first day sets the last.",
        )
        .waitFor();
      await page.getByText("Next: who’s coming").first().waitFor();
      await shots(page, "template");
      // Times are optional; once asked for, both are needed.
      await main(page, "Add arrival and departure times");
      assert.ok(
        await page.getByRole("button", { name: "Create trip" }).isDisabled(),
      );
      await page.locator("#trip-start-time").fill("08:00");
      await page.locator("#trip-end-time").fill("22:00");
      await shots(page, "template-times");
      await main(page, "Create trip");
      await page.waitForURL(/\/trips\/\d+\/setup\?step=people/);
      const made = Number(page.url().match(/\/trips\/(\d+)/)[1]);
      madeTrips.push(made);
      const { body } = await call("GET", `trips/${made}`);
      assert.equal(body.source_template_id, template);
      assert.equal(body.starts_at, "2027-05-03T00:00:00Z");
      assert.equal(body.ends_at, "2027-05-07T14:00:00Z");
      await heading(page, "Who’s coming?");
      await page
        .getByText("A template doesn’t bring people. Invite them now or later.")
        .waitFor();
      await page.getByRole("button", { name: "Skip for now" }).waitFor();
      await shots(page, "template-people");
      // Leaving opens the trip; people listed but not yet invited stay uninvited.
      await page
        .getByRole("textbox", { name: "Invite by email" })
        .fill("later@example.com");
      await main(page, "Add person");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Close and go to trip" }).click();
      await page.waitForURL(new RegExp(`/trips/${made}$`));
      await page.setViewportSize({ width: 1366, height: 900 });
      assert.equal(
        (await call("GET", `trips/${made}/invitations?limit=10`)).body.length,
        0,
      );
      // The template's plans, tasks and costs are listed in the same steps.
      await nav(page, `/trips/${made}/setup?step=activities`);
      await page
        .getByText("From the template. Edit or remove anything.")
        .waitFor();
      await nav(page, `/trips/${made}/setup?step=expenses`);
      await page.getByText("Estimates from the template.").waitFor();
      await shots(page, "template-costs");
      // ₱500 a seat stays ₱500, however many shared it when it was saved.
      await page.getByText("₱500", { exact: true }).waitFor();
      await page.getByText(/ · Each person$/).waitFor();
      // Remove all clears the template's costs and keeps the ones added here.
      await page.getByRole("textbox", { name: "Cost" }).fill("My own taxi");
      await page.getByRole("textbox", { name: "Amount" }).fill("300");
      await main(page, "Add cost");
      const costs = page.getByRole("list", { name: "Costs added" });
      await costs.getByText("My own taxi").waitFor();
      // A template cost open in the form goes too, so Continue can't bring it back.
      await page.getByRole("button", { name: "Edit Van rental" }).click();
      await main(page, "Remove all");
      await page.getByRole("button", { name: "Remove all" }).waitFor({
        state: "detached",
      });
      assert.equal(await costs.getByRole("listitem").count(), 1);
      await costs.getByText("My own taxi").waitFor();
      await main(page, "Continue");
      await heading(page, /is ready$/);
      assert.equal(
        (await call("GET", `trips/${made}/expenses?limit=10`)).body.length,
        1,
      );
    },
  );
} catch (error) {
  // Failed steps are already listed; anything else is a crash.
  if (results.at(-1)?.[0] !== "FAIL") throw error;
} finally {
  if (template)
    await run("template: remove it", async () => {
      assert.equal((await call("DELETE", `templates/${template}`)).status, 204);
    });
  await run("setup: remove the trips this phase made", async () => {
    await nav(page, "/trips");
    for (const id of madeTrips)
      assert.equal((await call("DELETE", `trips/${id}`)).status, 204);
  });
  console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
  await browser.close();
}
