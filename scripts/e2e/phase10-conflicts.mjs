// Saving over another activity: the question, going back, moving, no room, hotel stays,
// a plan board drop with Undo, and trip setup. Forms and board, desktop and phone, run
// side by side on their own accounts and trips, which they delete again.
import assert from "node:assert/strict";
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
} from "./lib.mjs";

const LONG =
  "Museum of the island’s surfing history with the guided tour everyone asked for";

// Any known place will do as the destination; the first account lends one.
let lend;
const destination = new Promise((resolve) => (lend = resolve));

async function check(account, mobile, part) {
  const size = mobile ? "phone" : "desktop";
  const { browser, page } = await open({ mobile });
  page.setDefaultTimeout(12000);
  let authorization;
  page.on("request", (request) => {
    authorization = request.headers().authorization ?? authorization;
  });
  const call = async (method, url, body) => {
    const reply = await page.evaluate(
      async ([method, path, authorization, body]) => {
        const response = await fetch(`/api/v1/${path}`, {
          method,
          headers: { authorization, "Content-Type": "application/json" },
          body: body && JSON.stringify(body),
        });
        const text = await response.text();
        return {
          status: response.status,
          body: text ? JSON.parse(text) : null,
        };
      },
      [method, url, authorization, body],
    );
    assert.ok(reply.status < 300, `${method} ${url}: ${JSON.stringify(reply)}`);
    return reply.body;
  };
  let trip;
  try {
    await login(page, accounts()[account], "/trips");
    if (account === 0)
      lend((await call("GET", "trips?limit=1"))[0]?.destination_place_id);
    trip = await call("POST", "trips", {
      name: `Conflict check ${part} ${size} ${Date.now()}`,
      destination_place_id: await destination,
      start_date: "2027-04-05",
      end_date: "2027-04-07",
      starts_at: null,
      ends_at: null,
    });
    // Local trip times, whatever zone the borrowed destination is in.
    const offset = new Intl.DateTimeFormat("en-US", {
      timeZone: trip.time_zone,
      timeZoneName: "longOffset",
    })
      .formatToParts(new Date("2027-04-05T12:00:00Z"))
      .find((part) => part.type === "timeZoneName")
      .value.slice(3);
    const at = (day, time) => `2027-04-0${day}T${time}:00${offset || "Z"}`;
    for (const [title, from, to] of [
      ["Hotel", at(5, "15:00"), at(6, "11:00")],
      [LONG, at(5, "13:00"), at(5, "15:00")],
      ["Coffee", at(5, "15:30"), at(5, "16:00")],
      ["Beach", at(6, "12:00"), at(6, "13:00")],
      ["Cave", at(6, "13:00"), at(6, "14:00")],
      ["Market", at(6, "17:00"), at(6, "18:00")],
    ])
      await call("POST", `trips/${trip.id}/activities`, {
        title,
        starts_at: from,
        ends_at: to,
        time_zone: trip.time_zone,
        notes: "",
        place_id: null,
        category: "Activity",
        checklist: [],
      });
    const times = async () =>
      Object.fromEntries(
        (await call("GET", `trips/${trip.id}/activities?limit=100`)).map(
          (a) => [
            a.title,
            [a.starts_at, a.ends_at]
              .map((instant) =>
                new Date(instant).toLocaleTimeString("en-GB", {
                  timeZone: trip.time_zone,
                  timeStyle: "short",
                }),
              )
              .join("-"),
          ],
        ),
      );
    const visible = page.locator(":visible");
    const ask = page.getByRole("alertdialog");
    const form = page.getByRole("dialog", { name: "Add activity" });
    const fill = async (title, time, hours) => {
      await page
        .getByRole("button", { name: "Add activity", exact: true })
        .and(visible)
        .first()
        .click();
      await form.getByRole("textbox", { name: /Activity name/ }).fill(title);
      await form.locator("input[type=time]").fill(time);
      await form.getByRole("combobox", { name: /Duration/ }).click();
      await page.getByRole("option", { name: "Custom duration" }).click();
      await form.getByRole("spinbutton", { name: /hours/ }).fill(hours);
    };
    const save = () =>
      form.getByRole("button", { name: "Save activity" }).click();

    async function forms() {
      await nav(page, `/trips/${trip.id}`);
      await step(
        `${size}: a conflict asks, and going back keeps the form`,
        async () => {
          const before = await times();
          await fill("Lunch", "12:00", "2");
          await form
            .getByText(/^Conflicts with Museum.*You can move it/)
            .waitFor();
          await page.screenshot({
            path: path.join(OUT, `p10-notice-${size}.png`),
          });
          await save();
          await ask.getByText("Schedule conflict").waitFor();
          assert.equal(await ask.getByRole("listitem").count(), 2);
          await page.waitForTimeout(400);
          await page.screenshot({
            path: path.join(OUT, `p10-ask-${size}.png`),
          });
          const box = await ask.boundingBox();
          assert.ok(
            box.x >= 0 && box.x + box.width <= page.viewportSize().width,
            "the window fits the screen",
          );
          await page.keyboard.press("Escape");
          await ask.waitFor({ state: "hidden" });
          assert.equal(
            await form
              .getByRole("textbox", { name: /Activity name/ })
              .inputValue(),
            "Lunch",
          );
          await page.waitForTimeout(300);
          assert.ok(
            await form.evaluate((node) =>
              node.contains(document.activeElement),
            ),
            "focus returns to the form",
          );
          assert.deepEqual(await times(), before, "nothing saved");
        },
      );
      await step(`${size}: confirming moves the others and saves`, async () => {
        await save();
        await ask.getByRole("button", { name: "Move 2 and save" }).click();
        await ask.waitFor({ state: "hidden" });
        await form.waitFor({ state: "hidden" });
        const now = await times();
        assert.equal(now.Lunch, "12:00-14:00");
        assert.equal(now[LONG], "14:00-16:00");
        assert.equal(now.Coffee, "16:00-16:30");
        assert.equal(now.Hotel, "15:00-11:00");
      });
      await step(`${size}: a new time on an edit asks too`, async () => {
        const drawer = page.getByRole("dialog").and(visible).first();
        await drawer.waitFor();
        await drawer
          .getByRole("button", { name: /^Edit activity/ })
          .first()
          .click();
        assert.equal(await drawer.getByText(/^Conflicts with/).count(), 0);
        await drawer.locator("input[type=time]").fill("12:30");
        await drawer.getByRole("button", { name: "Save changes" }).click();
        await ask.getByRole("button", { name: "Move 2 and save" }).click();
        await ask.waitFor({ state: "hidden" });
        await drawer.getByRole("button", { name: "Save changes" }).waitFor({
          state: "hidden",
        });
        assert.equal((await times())[LONG], "14:30-16:30");
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
      });
      await step(`${size}: dinner during a hotel stay just saves`, async () => {
        await fill("Dinner", "19:00", "1");
        await page.waitForTimeout(800);
        assert.equal(await form.getByText(/^Conflicts with/).count(), 0);
        await save();
        await form.waitFor({ state: "hidden" });
        assert.equal(await ask.count(), 0);
        assert.equal((await times()).Dinner, "19:00-20:00");
        await page.keyboard.press("Escape");
      });
      await step(`${size}: no room only goes back`, async () => {
        await fill("Show", "18:00", "5.5");
        await save();
        await ask.getByText(/^Dinner has no room that day/).waitFor();
        assert.equal(await ask.getByRole("button").count(), 1);
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, `p10-no-room-${size}.png`),
        });
        await ask.getByRole("button", { name: "Keep editing" }).click();
        await ask.waitFor({ state: "hidden" });
        await page.keyboard.press("Escape");
        await ask.getByRole("button", { name: "Discard", exact: true }).click();
        await form.waitFor({ state: "hidden" });
      });
    }

    async function board() {
      await nav(page, `/trips/${trip.id}?view=plan`);
      // Market goes up into the full gap between Beach and Cave.
      const drop = async () => {
        await page.getByRole("button", { name: "Move Market" }).focus();
        await page.keyboard.press("Space");
        const landing = page.getByText(/^Tue, Apr 6, 1:00\sPM – 2:00\sPM$/);
        for (let i = 0; i < 5 && !(await landing.count()); i++) {
          await page.waitForTimeout(300);
          await page.keyboard.press("ArrowUp");
          await page.waitForTimeout(300);
        }
        await page.keyboard.press("Space");
        await ask.getByText("Schedule conflict").waitFor();
      };
      await step(`${size}: a drop asks, and Cancel puts it back`, async () => {
        await drop();
        await ask.getByRole("button", { name: "Cancel" }).click();
        await ask.waitFor({ state: "hidden" });
        assert.equal((await times()).Market, "17:00-18:00");
      });
      await step(`${size}: Undo brings every moved card back`, async () => {
        const before = await times();
        await drop();
        await ask.getByRole("button", { name: "Move 1 and save" }).click();
        const undo = page.getByRole("button", { name: "Undo", exact: true });
        await undo.last().waitFor();
        const moved = await times();
        assert.equal(moved.Market, "13:00-14:00");
        assert.equal(moved.Cave, "14:00-15:00");
        await undo.last().click();
        await page.getByText("Move undone.").waitFor();
        assert.deepEqual(await times(), before);
      });

      await nav(page, `/trips/${trip.id}/setup?step=activities`);
      await step(`${size}: trip setup asks too`, async () => {
        if (mobile)
          await page
            .getByRole("button", { name: /^Add (an )?activity|^Add another/ })
            .and(visible)
            .first()
            .click();
        await page.locator("#setup-activity").fill("Gallery");
        await page.locator("#setup-activity-start-time").fill("12:30");
        await page
          .getByRole("button", { name: "Add activity", exact: true })
          .and(visible)
          .last()
          .click();
        await ask.getByText("Schedule conflict").waitFor();
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, `p10-setup-${size}.png`),
        });
        await ask.getByRole("button", { name: /^Move \d and save/ }).click();
        await ask.waitFor({ state: "hidden" });
        assert.equal((await times())[LONG], "13:30-15:30");
      });
    }
    await (part === "forms" ? forms() : board());
  } catch (error) {
    if (account === 0) lend(null);
    await step(`${size}: the run finishes`, () => {
      throw error;
    });
  } finally {
    if (results.some(([status]) => status === "FAIL"))
      await shot(page, `p10-failed-${part}-${size}`).catch(() => {});
    if (trip) await call("DELETE", `trips/${trip.id}`);
    await browser.close();
  }
}

await Promise.all([
  check(0, false, "forms"),
  check(1, true, "forms"),
  check(2, false, "board"),
  check(3, true, "board"),
]);
process.exitCode = results.some(([status]) => status === "FAIL") ? 1 : 0;
