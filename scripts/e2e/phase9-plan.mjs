// Edit plan board: add from a day, drag, keyboard, Undo, failed save and roles.
// Desktop, phone and roles run side by side: each size has its own account, days
// and activity, which it deletes again.
import path from "node:path";
import {
  accounts,
  open,
  login,
  step,
  shot,
  tripId,
  results,
  OUT,
} from "./lib.mjs";

const plan = `/trips/${tripId()}?view=plan`;

function onBoard(page, TITLE) {
  const board = page.getByRole("region", { name: "Trip days" });
  const days = board.locator("section");
  const handle = page.getByRole("button", { name: `Move ${TITLE}` });
  const card = board.locator("li", { has: handle });
  const visible = page.locator(":visible");
  const where = async () => {
    const day = await days.filter({ has: handle }).getAttribute("data-date");
    const text = await card.innerText();
    const [time] = text.match(/\d+:\d+\s[AP]M – \d+:\d+\s[AP]M/) ?? ["?"];
    return `${day}, ${time}`;
  };
  const view = async () => {
    await card
      .getByRole("button", { name: /^View details/ })
      .and(visible)
      .click();
    const drawer = page.getByRole("dialog");
    await drawer.waitFor();
    return drawer;
  };
  const remove = async () => {
    const drawer = await view();
    await drawer
      .getByRole("button", { name: /^Delete/ })
      .last()
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: /^Delete/ })
      .click();
    await card.waitFor({ state: "detached" });
  };
  const add = async (day) => {
    await day
      .getByRole("button", { name: /^Add activity on/ })
      .and(visible)
      .click();
    const drawer = page.getByRole("dialog");
    await drawer.waitFor();
    return drawer;
  };
  return { board, days, handle, card, visible, where, view, remove, add };
}

function same(actual, expected, what) {
  if (actual !== expected)
    throw new Error(`${what}: expected "${expected}", got "${actual}"`);
}

async function checkSize(mobile) {
  const size = mobile ? "phone" : "desktop";
  const TITLE = `E2E plan board check (${size})`;
  const { browser, page } = await open({ mobile });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await login(page, accounts()[mobile ? 1 : 0], plan);
  const { board, days, handle, card, visible, where, view, remove, add } =
    onBoard(page, TITLE);
  await board.waitFor();
  if (await handle.count()) await remove(); // Left by an interrupted run.
  // Desktop moves between the trip's last two days, phone between its 2nd and 3rd.
  const lastIndex = mobile ? 2 : (await days.count()) - 1;
  const last = days.nth(lastIndex);
  const before = days.nth(lastIndex - 1);
  const lastDay = await last.getAttribute("data-date");
  const beforeDay = await before.getAttribute("data-date");

  await step(`${size}: the board fits the screen`, async () => {
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    if (extra > 0) throw new Error(`page scrolls ${extra}px sideways`);
    // The plan is the page: it starts near the top, and on desktop ends on screen.
    const box = await board.boundingBox();
    const { height } = page.viewportSize();
    if (box.y > height * 0.3) throw new Error(`board starts at ${box.y}px`);
    if (!mobile && box.y + box.height > height)
      throw new Error("board runs past the bottom of the screen");
    await shot(page, `plan-${size}`);
  });

  await step(`${size}: closing a typed-in form asks first`, async () => {
    const drawer = await add(last);
    await drawer.getByLabel(/Activity name/).fill(TITLE);
    await page.keyboard.press("Escape");
    const ask = page.getByRole("alertdialog");
    await ask.getByRole("button", { name: "Discard", exact: true }).click();
    await drawer.waitFor({ state: "hidden" });
    same(await handle.count(), 0, "cards after discard");
  });

  let added = false;
  await step(`${size}: adding uses the day it was opened from`, async () => {
    const drawer = await add(before);
    // The heading names the day ("Monday, March 15"), so the form doesn't ask.
    const heading = await drawer.locator("h2").allInnerTexts();
    const number = Number(beforeDay.slice(-2));
    if (!heading.some((text) => text.endsWith(` ${number}`)))
      throw new Error(`headed "${heading.join(", ")}", not ${beforeDay}`);
    same(await drawer.getByText("Start date").count(), 0, "Start date fields");
    await drawer.getByLabel(/Activity name/).fill(TITLE);
    const time = drawer.locator("input[type=time]");
    if (!(await time.inputValue())) await time.fill("09:00");
    await drawer.getByRole("button", { name: "Save activity" }).click();
    await card.waitFor();
    await drawer.waitFor({ state: "hidden" });
    const placed = await where();
    if (!placed.startsWith(beforeDay)) throw new Error(`landed on ${placed}`);
    added = true;
  });

  // Only what's on screen: a full-page shot resizes the window, which cancels a drag.
  const shotNow = (name) =>
    page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const drag = async (from, to, picture) => {
    if (mobile) {
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, x, y) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y }],
        });
      await touch("touchStart", ...from);
      await page.waitForTimeout(400);
      for (let i = 1; i <= 12; i++) {
        await touch(
          "touchMove",
          from[0] + ((to[0] - from[0]) * i) / 12,
          from[1] + ((to[1] - from[1]) * i) / 12,
        );
        await page.waitForTimeout(40);
      }
      await shotNow(picture);
      await touch("touchEnd");
    } else {
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(...to, { steps: 15 });
      await page.waitForTimeout(300);
      await shotNow(picture);
      await page.mouse.up();
    }
    await page
      .getByText(/^Moved to/)
      .last()
      .waitFor();
    await page.waitForTimeout(500);
  };
  const middle = (box) => [box.x + box.width / 2, box.y + box.height / 2];

  // Every step below moves that activity: without it they would all fail too.
  if (!added) {
    await shot(page, `plan-add-failed-${size}`);
    if (await handle.count()) await remove().catch(() => {});
    await browser.close();
    return;
  }

  await step(`${size}: drag to the top of its day, then Undo`, async () => {
    const start = await where();
    await card.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const top = await before.locator("ul").boundingBox();
    await drag(
      middle(await card.boundingBox()),
      [top.x + top.width / 2, top.y + 4],
      `plan-reorder-${size}`,
    );
    const moved = await where();
    if (!moved.startsWith(beforeDay) || moved === start)
      throw new Error(`${start} -> ${moved}`);
    const first = await before
      .getByRole("button", { name: /^Move / })
      .first()
      .getAttribute("aria-label");
    same(first, `Move ${TITLE}`, "first card");
    await page
      .getByRole("button", { name: "Undo", exact: true })
      .last()
      .click();
    await page.getByText("Move undone.").waitFor();
    await page.waitForTimeout(500);
    same(await where(), start, "after Undo");
  });

  await step(`${size}: drag to another day`, async () => {
    await card.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const list = await last.locator("ul").boundingBox();
    await drag(
      middle(await card.boundingBox()),
      [list.x + list.width / 2, list.y + 4],
      `plan-move-${size}`,
    );
    const moved = await where();
    if (!moved.startsWith(lastDay)) throw new Error(`landed on ${moved}`);
  });

  await step(
    `${size}: a card opens details and stays on the plan`,
    async () => {
      const drawer = await view();
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
      await board.waitFor();
    },
  );

  if (!mobile) {
    const keys = async (...pressed) => {
      await handle.focus();
      for (const key of pressed) {
        await page.keyboard.press(key);
        await page.waitForTimeout(500);
      }
    };
    await step("keyboard: Escape cancels, Space drops", async () => {
      const start = await where();
      await keys("Space", "ArrowLeft", "Escape");
      same(await where(), start, "after Escape");
      await keys("Space", "ArrowLeft", "Space");
      await board
        .locator(`section[data-date="${beforeDay}"]`)
        .filter({ has: handle })
        .waitFor();
    });
    await step("a failed save puts the card back", async () => {
      await page.waitForTimeout(1500);
      const start = await where();
      const path = /\/activities\/\d+$/;
      const fail = (route) =>
        route.request().method() === "PUT"
          ? route.fulfill({
              status: 500,
              contentType: "application/json",
              body: '{"error":"Test failure"}',
            })
          : route.fallback();
      await page.route(path, fail);
      await keys("Space", "ArrowRight", "Space");
      await page
        .getByRole("alert")
        .filter({ hasText: /went wrong|failure/i })
        .waitFor();
      same(await where(), start, "after the failure");
      await page.unroute(path, fail);
    });
  }

  await step(`${size}: delete the test activity`, remove);

  await step(`${size}: Done closes it and Edit plan reopens it`, async () => {
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await board.waitFor({ state: "detached" });
    if (mobile) await page.getByRole("button", { name: "Day options" }).click();
    await page.getByRole("button", { name: "Edit plan" }).and(visible).click();
    await board.waitFor();
    same(errors.join(" | "), "", "page errors");
  });
  await browser.close();
}

// The phone run signs in as the trip's editor; account 3 only views it.
async function checkViewer() {
  const { browser, page } = await open();
  await login(page, accounts()[2], plan);
  await step("a viewer gets the itinerary", async () => {
    await page
      .getByText(/^Day \d+ of/)
      .first()
      .waitFor();
    await page.waitForTimeout(2000);
    same(await onBoard(page, "").board.count(), 0, "boards");
    const button = page.getByRole("button", { name: "Edit plan" });
    same(await button.count(), 0, "Edit plan buttons");
  });
  await browser.close();
}

await Promise.all([checkSize(false), checkSize(true), checkViewer()]);
process.exitCode = results.some(([status]) => status === "FAIL") ? 1 : 0;
