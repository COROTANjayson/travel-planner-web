// Phase 2: owner fills the Siargao itinerary (activities + notes + prep tasks).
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

const plan = [
  {
    day: "Fri, Mar 12",
    title: "Flight Manila → Siargao (Cebu Pacific 5J 2785)",
    kind: "Travel",
    time: "07:15",
    duration: "2 hours",
    notes: "MNL Terminal 3 → Sayak Airport (IAO). 20 kg checked bag each.",
    prep: ["Web check-in 48 hours before"],
  },
  {
    day: "Fri, Mar 12",
    title: "Shared van to General Luna",
    kind: "Travel",
    time: "10:00",
    duration: "1 hour",
    notes: "Vans wait at the arrival hall, about ₱350 per person.",
  },
  {
    day: "Fri, Mar 12",
    title: "Check in at Kawayan Siargao Resort",
    kind: "Rest",
    time: "13:00",
    duration: "1 hour",
  },
  {
    day: "Fri, Mar 12",
    title: "Sunset at Cloud 9 boardwalk",
    kind: "Activity",
    time: "17:00",
    duration: "1 hour",
  },
  {
    day: "Fri, Mar 12",
    title: "Dinner at Kermit Siargao",
    kind: "Eating",
    time: "19:00",
    duration: "2 hours",
    notes: "Wood-fired pizza. Walk-ins only, so go early.",
  },
  {
    day: "Sat, Mar 13",
    title: "Surf lesson at Cloud 9",
    kind: "Activity",
    time: "06:30",
    duration: "2 hours",
    notes: "₱500 per person per hour, board included.",
    prep: ["Book surf instructors"],
  },
  {
    day: "Sat, Mar 13",
    title: "Lunch at Shaka Siargao",
    kind: "Eating",
    time: "11:30",
    duration: "1 hour",
  },
  {
    day: "Sat, Mar 13",
    title: "Maasin River and the coconut road",
    kind: "Activity",
    time: "15:00",
    duration: "2 hours",
  },
  {
    day: "Sun, Mar 14",
    title: "Island hopping: Naked, Daku and Guyam",
    kind: "Activity",
    time: "08:00",
    hours: "7",
    notes: "Private boat for 3. Grilled lunch on Daku Island.",
    prep: ["Pack dry bags", "Buy reef-safe sunscreen"],
  },
  {
    day: "Mon, Mar 15",
    title: "Sugba Lagoon day trip",
    kind: "Activity",
    time: "07:00",
    hours: "6",
    notes:
      "Van to Del Carmen, then a 40-minute boat ride. Paddle boards for rent.",
  },
  {
    day: "Mon, Mar 15",
    title: "Magpupungko Rock Pools at low tide",
    kind: "Activity",
    time: "15:30",
    duration: "2 hours",
    prep: ["Check the tide table"],
  },
  {
    day: "Tue, Mar 16",
    title: "Breakfast at Bake Siargao",
    kind: "Eating",
    time: "08:00",
    duration: "1 hour",
  },
  {
    day: "Tue, Mar 16",
    title: "Flight Siargao → Manila (Cebu Pacific 5J 2786)",
    kind: "Travel",
    time: "12:40",
    duration: "2 hours",
  },
];

async function addActivity(page, a) {
  await page.getByRole("button", { name: a.day, exact: true }).click();
  await page.waitForTimeout(800);
  await page
    .getByRole("button", { name: "Add activity", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Add activity" });
  await dialog.getByRole("textbox", { name: /Activity name/ }).fill(a.title);
  await dialog
    .getByRole("group", { name: "What kind of plan?" })
    .getByText(a.kind, { exact: true })
    .click();
  if (
    !(await dialog
      .getByRole("radio", { name: a.kind, exact: true })
      .isChecked())
  )
    throw new Error("kind not selected");
  await dialog.getByRole("textbox", { name: /Start time/ }).fill(a.time);
  await dialog.getByRole("combobox", { name: /Duration/ }).click();
  await page
    .getByRole("option", {
      name: a.hours ? "Custom duration" : a.duration,
      exact: true,
    })
    .click();
  if (a.hours)
    await dialog
      .getByRole("spinbutton", { name: /Duration \(hours\)/ })
      .fill(a.hours);
  if (a.notes) {
    await dialog.getByRole("button", { name: "Add notes" }).click();
    await dialog.getByRole("textbox", { name: "Activity notes" }).fill(a.notes);
  }
  if (a.prep) {
    await dialog.getByRole("button", { name: "Add prep task" }).click();
    for (const [i, task] of a.prep.entries()) {
      if (i) await dialog.getByRole("button", { name: "Add another" }).click();
      await dialog
        .getByRole("textbox", { name: `Prep task ${i + 1}` })
        .fill(task);
    }
  }
  await dialog.getByRole("button", { name: "Save activity" }).click();
  await dialog.waitFor({ state: "hidden", timeout: 20000 });
  await page
    .getByText(a.title, { exact: false })
    .first()
    .waitFor({ timeout: 15000 });
}

(async () => {
  const { browser, page } = await open();
  try {
    await login(page, accounts()[0], `/trips/${TRIP}`);
    await page
      .getByRole("heading", { name: "Siargao surf & island hopping" })
      .waitFor();
    for (const a of plan) {
      await page.getByRole("button", { name: a.day, exact: true }).click();
      await page.waitForTimeout(600);
      if (
        await page
          .getByText(a.title)
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        console.log("skip (exists)", a.title);
        continue;
      }
      await step(`itinerary: add "${a.title}"`, () => addActivity(page, a));
      const stuck = page.getByRole("dialog");
      if (await stuck.count()) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(800);
        const discard = page.getByRole("button", { name: /discard|leave/i });
        if (await discard.isVisible().catch(() => false)) await discard.click();
      }
    }
    await step("itinerary: day counts", async () => {
      const want = {
        "Fri, Mar 12": 5,
        "Sat, Mar 13": 3,
        "Sun, Mar 14": 1,
        "Mon, Mar 15": 2,
        "Tue, Mar 16": 2,
      };
      for (const [day, n] of Object.entries(want)) {
        await page.getByRole("button", { name: day, exact: true }).click();
        await page
          .getByRole("status")
          .filter({ hasText: `${n} activit` })
          .first()
          .waitFor({ timeout: 10000 });
      }
    });
    await page
      .getByRole("button", { name: "Fri, Mar 12", exact: true })
      .click();
    await page.waitForTimeout(1000);
    await shot(page, "p2-day1");
    fs.writeFileSync(
      path.join(OUT, "p2-day1.aria.txt"),
      await page.locator("body").ariaSnapshot(),
    );
  } finally {
    console.log(JSON.stringify(results.filter((r) => r[0] === "FAIL")));
    await browser.close();
  }
})();
