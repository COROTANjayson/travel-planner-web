// Run with a Playwright Page against a running web app; no login or API writes.
export default async function checkDialogBrowser(
  page,
  baseURL = "http://localhost:3010",
) {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  await page.goto(`${baseURL}/mobile-expenses-preview`);
  const dragHandle = async (
    distance,
    holdMs,
    flick = 0,
    from = '[data-slot="trip-dialog-handle"]',
  ) => {
    const box = await page.locator(from).boundingBox();
    // Near the right edge: empty space in the Back row, still inside the full-width handle.
    const x = box.x + box.width - 16;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, { steps: 5 });
    await page.waitForTimeout(holdMs);
    if (flick) await page.mouse.move(x, y + distance + flick, { steps: 3 });
    await page.mouse.up();
  };
  for (const [width, reduced] of [
    [1440, false],
    [390, false],
    [320, true],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.evaluate(() => {
      window.dialogMotion = [];
      window.recordDialogMotion = (event) => {
        if (!event.target.matches(".trip-dialog")) return;
        window.dialogMotion.push({
          ending: event.target.hasAttribute("data-ending-style"),
          property: event.propertyName,
          transforms: event.target
            .getAnimations()
            .flatMap((animation) =>
              animation.effect
                .getKeyframes()
                .flatMap((frame) => (frame.transform ? [frame.transform] : [])),
            ),
        });
      };
      document.addEventListener("transitionrun", window.recordDialogMotion);
    });
    const opener = page.getByRole("button", {
      name: "Balances and history",
      exact: true,
    });
    await opener.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector(".trip-dialog")?.getAnimations().length === 0,
    );
    const sample = await dialog.evaluate((element) => ({
      rect: element.getBoundingClientRect().toJSON(),
      viewport: document.documentElement.clientWidth,
      transform: getComputedStyle(element).transform,
      duration: getComputedStyle(element).transitionDuration,
    }));
    check(sample.rect.right <= sample.viewport + 1, "Drawer overflows");
    check(
      sample.transform === "none",
      "Drawer never reached its resting place",
    );
    if (width >= 768) {
      await dragHandle(200, 0, 0, ".activity-detail-navigation");
      check(
        (await dialog.evaluate((element) => element.style.transform)) === "",
        "Desktop drawer moved when its Back row was dragged",
      );
    }
    if (reduced) {
      check(
        sample.duration === "0.12s",
        "Reduced motion should keep a brief fade",
      );
      await page.keyboard.press("Escape");
    } else {
      await dialog.getByRole("button", { name: "Back to expenses" }).click();
    }
    await dialog.waitFor({ state: "detached" });
    const events = await page.evaluate(() => {
      document.removeEventListener("transitionrun", window.recordDialogMotion);
      return window.dialogMotion;
    });
    check(
      events.some((event) => !event.ending),
      "Missing entrance animation",
    );
    check(
      events.some((event) => event.ending),
      "Exit was cut off by unmounting",
    );
    if (reduced) {
      check(
        events.every((event) => event.property === "opacity"),
        "Reduced motion still slides",
      );
    } else {
      const path = width >= 768 ? "translateX(100%)" : "translateY(100%)";
      check(
        events.some((event) => event.transforms.includes(path)),
        "Wrong drawer direction",
      );
    }
    check(
      await opener.evaluate((element) => element === document.activeElement),
      "Focus did not return to the opener",
    );
  }
  // Tall-sheet handle: short slow drag springs back, long drag closes,
  // reduced motion ignores the drag.
  const history = page.getByRole("button", {
    name: "Balances and history",
    exact: true,
  });
  const drawer = page.getByRole("dialog");
  const settle = () =>
    page.waitForFunction(
      () =>
        document.querySelector(".trip-dialog")?.getAnimations().length === 0,
    );
  for (const reduced of [false, true]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await history.click();
    await drawer.waitFor();
    await settle();
    if (reduced) {
      await dragHandle(200, 0);
      // Outlast the 120ms fade so a wrong close has finished unmounting.
      await page.waitForTimeout(400);
      check(
        (await drawer.count()) === 1,
        "Reduced motion drag closed the sheet",
      );
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "detached" });
      continue;
    }
    await dragHandle(40, 400);
    await settle();
    check(
      (await drawer.evaluate((element) => element.style.transform)) === "",
      "Short drag did not spring back",
    );
    // A slow pull ending in a flick closes, though it stays under 120px.
    await dragHandle(60, 400, 30);
    await drawer.waitFor({ state: "detached" });
    // Reopening proves the drag-close did not leave the dialog stuck closing.
    await history.click();
    await drawer.waitFor();
    await settle();
    // A long pull from the Back row's empty space closes even after a pause.
    await dragHandle(200, 400, 0, ".activity-detail-navigation");
    await drawer.waitFor({ state: "detached" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Personal", exact: true }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Close dialog" }).click();
  await sheet.waitFor({ state: "detached" });
  check(
    await page
      .getByRole("button", { name: "Add", exact: true })
      .evaluate((element) => element === document.activeElement),
    "Menu sheet lost focus on close",
  );
  return "Drawer and menu-sheet motion, exit lifetime, reduced motion, sheet dragging and focus passed.";
}
