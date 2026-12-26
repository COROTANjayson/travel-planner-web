// Phase 4: owner adds standalone prep tasks and group expenses.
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

const tasks = [
  { title: "Buy travel insurance for the group", who: "Me" },
  {
    title: "Withdraw cash in Manila (ATMs in General Luna often run dry)",
    who: "Everyone",
  },
  { title: "Rent a scooter for Sat and Mon", who: "Up for grabs" },
];
// payer: index into "Who will pay first?" options, or null for Decide later.
const expenses = [
  {
    activity: "Flight Manila",
    name: "Cebu Pacific round trip MNL ⇄ IAO",
    price: "16800",
    payer: "Jayson",
  },
  {
    activity: "Check in at Kawayan",
    name: "Kawayan Siargao Resort, 4 nights (2 rooms)",
    price: "22400",
    payer: "Jayson",
  },
  {
    activity: "Shared van",
    name: "Airport van to General Luna",
    price: "350",
    perPerson: true,
    date: "2027-03-12",
  },
  {
    activity: "Surf lesson",
    name: "Surf lesson with instructor (2 hours)",
    price: "1000",
    perPerson: true,
    date: "2027-03-13",
  },
  {
    activity: "Island hopping",
    name: "Private boat for island hopping",
    price: "4500",
    date: "2027-03-14",
  },
  {
    activity: "Dinner at Kermit",
    name: "Dinner at Kermit",
    price: "2850",
    date: "2027-03-12",
  },
  {
    activity: "Sugba Lagoon",
    name: "Sugba Lagoon boat and environmental fee",
    price: "3600",
    date: "2027-03-15",
  },
];

async function addTask(page, t) {
  await page
    .getByRole("button", { name: "Add task", exact: true })
    .first()
    .click();
  const d = page.getByRole("dialog", { name: "Add a task" });
  await d.getByRole("textbox", { name: "What needs doing?" }).fill(t.title);
  await d
    .getByRole("group", { name: "Who's on it?" })
    .getByRole("button", { name: t.who, exact: true })
    .click();
  await d.getByRole("button", { name: "Add task", exact: true }).click();
  await d.waitFor({ state: "hidden" });
  await page
    .getByRole("button", { name: t.title, exact: true })
    .first()
    .waitFor();
}

async function addExpense(page, e) {
  await page.getByRole("button", { name: "Add group expense" }).first().click();
  const d = page.getByRole("dialog", { name: "Add group expense" });
  await d.getByRole("combobox", { name: /Activity/ }).fill(e.activity);
  await page
    .getByRole("option", { name: new RegExp("^" + e.activity) })
    .first()
    .click();
  await d.getByRole("textbox", { name: /Expense name/ }).fill(e.name);
  await d
    .getByRole("textbox", { name: /Group price|Price per person/ })
    .fill(e.price);
  if (e.perPerson)
    await d
      .getByRole("group", { name: "How is the price given?" })
      .getByText("Per person", { exact: true })
      .click();
  if (e.date) await d.getByRole("textbox", { name: /Cost date/ }).fill(e.date);
  const share = await d.getByText(/ · 3 people$/).innerText();
  const peso = (n) =>
    "₱" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const want = e.perPerson
    ? `${peso(Number(e.price) * 3)} total · 3 people`
    : Number(e.price) % 3 === 0
      ? `${peso(Number(e.price) / 3)} each · 3 people`
      : `${peso(Number(e.price))} total · custom split · 3 people`; // known: uneven centavo split is labelled "custom"
  if (share !== want) throw new Error(`share text "${share}", want "${want}"`);
  if (e.payer) {
    await d.getByRole("button", { name: /^Who’s paying/ }).click();
    const p = page.getByRole("dialog", { name: "Who will pay first?" });
    await p.getByRole("combobox", { name: "Who will pay first?" }).click();
    const names = await page.getByRole("option").allInnerTexts();
    console.log("  payer options:", JSON.stringify(names));
    if (new Set(names).size !== names.length)
      throw new Error("payer options repeat: " + JSON.stringify(names));
    await page
      .getByRole("option", { name: new RegExp("^" + e.payer) })
      .first()
      .click();
    await p.getByRole("button", { name: "Use this plan" }).click();
  }
  await d.getByRole("button", { name: "Save expense" }).click();
  await d.waitFor({ state: "hidden", timeout: 20000 });
  await page
    .getByText(e.name, { exact: true })
    .first()
    .waitFor({ timeout: 15000 });
}

(async () => {
  const { browser, page } = await open();
  try {
    await login(page, accounts()[0], `/trips/${TRIP}`);
    await page.getByRole("button", { name: "Prep", exact: true }).click();
    await page.getByRole("region", { name: "Prep" }).waitFor();
    for (const t of tasks) {
      if (
        await page.getByRole("button", { name: t.title, exact: true }).count()
      )
        continue;
      await step(`prep: add "${t.title}" (${t.who})`, () => addTask(page, t));
    }
    await step("prep: owner claims Pack dry bags", async () => {
      const claim = page.getByRole("button", { name: "Claim Pack dry bags" });
      if (await claim.count()) await claim.click();
      await page.waitForTimeout(1500);
      if (
        await page.getByRole("button", { name: "Claim Pack dry bags" }).count()
      )
        throw new Error("still unclaimed");
    });
    fs.writeFileSync(
      path.join(OUT, "p4-prep.aria.txt"),
      await page.locator("main").ariaSnapshot(),
    );
    await shot(page, "p4-prep");

    await page.getByRole("button", { name: "Back to itinerary" }).click();
    await page.getByRole("button", { name: "Expenses", exact: true }).click();
    await page.getByRole("region", { name: "Expenses" }).waitFor();
    await page.waitForTimeout(1500);
    for (const e of expenses) {
      if (await page.getByText(e.name, { exact: true }).count()) continue;
      await step(`expenses: add "${e.name}"`, () => addExpense(page, e));
      if (results.at(-1)[0] === "FAIL") {
        await shot(page, "p4-fail-" + expenses.indexOf(e));
        fs.writeFileSync(
          path.join(OUT, `p4-fail-${expenses.indexOf(e)}.aria.txt`),
          await page.locator("body").ariaSnapshot(),
        );
      }
      for (const name of ["Who will pay first?", "Add group expense"]) {
        const stuck = page.getByRole("dialog", { name });
        if (await stuck.isVisible().catch(() => false))
          await stuck
            .getByRole("button", { name: "Close dialog" })
            .click()
            .catch(() => {});
      }
    }
    await page.waitForTimeout(1500);
    fs.writeFileSync(
      path.join(OUT, "p4-expenses.aria.txt"),
      await page.locator("main").ariaSnapshot(),
    );
    await shot(page, "p4-expenses");
  } finally {
    console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
    await browser.close();
  }
})();
