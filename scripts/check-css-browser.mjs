// Run against a local production server with a Playwright Page.
export default async function checkCssBrowser(
  page,
  baseURL = "http://localhost:3100",
) {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  await page.emulateMedia({
    reducedMotion: "no-preference",
    contrast: "no-preference",
  });
  await page.goto(`${baseURL}/mobile-expenses-preview`);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Expenses overflow at ${width}px`,
    );
  }
  // Icon-only buttons stay square: a min-width on the default size stretches them.
  await page.setViewportSize({ width: 390, height: 900 });
  const back = await page
    .getByRole("button", { name: "Back to itinerary", exact: true })
    .boundingBox();
  check(
    back.width === back.height,
    `Icon buttons must be square, got ${back.width}x${back.height}`,
  );
  await page.setViewportSize({ width: 390, height: 900 });
  // The repayment drawer opens from the lent record in Personal.
  await page.getByRole("button", { name: "Personal", exact: true }).click();
  await page
    .getByRole("button", { name: "View Beach-day cash advance", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Record repayment", exact: false })
    .first()
    .click();
  // The loan drawer stays open underneath, so name the repayment dialog.
  const dialog = page.getByRole("dialog", { name: "Confirm money received" });
  await dialog.waitFor();
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const result = await dialog.evaluate((element) => {
      const input = element.querySelector("input");
      const rect = element.getBoundingClientRect();
      return {
        width: rect.width,
        right: rect.right,
        viewport: document.documentElement.clientWidth,
        scroll: element.scrollWidth,
        client: element.clientWidth,
        fontSize: parseFloat(getComputedStyle(input).fontSize),
        bodyTop: getComputedStyle(
          element.querySelector('[data-slot="trip-dialog-body"]'),
        ).paddingTop,
      };
    });
    check(
      result.scroll <= result.client && result.right <= result.viewport + 1,
      `Repayment drawer overflows at ${width}px`,
    );
    check(
      result.bodyTop === "12px",
      `The drawer's own top padding must win, got ${result.bodyTop} at ${width}px`,
    );
    // expense-amount-panel: 36px, stepping up to text-5xl from sm.
    const amountSize = width >= 640 ? 48 : 36;
    check(
      result.fontSize === amountSize,
      `Repayment amount should be ${amountSize}px, got ${result.fontSize}px at ${width}px`,
    );
    check(
      width >= 768
        ? Math.abs(result.width - 680) < 1
        : result.viewport - result.width >= 0 &&
            result.viewport - result.width <= 20,
      `Wrong drawer width at ${width}px`,
    );
  }
  const amount = dialog.getByLabel("Amount received", { exact: true });
  await amount.focus();
  await page.waitForFunction(() => {
    const input = document.querySelector(
      '[data-slot="expense-amount-control"] input',
    );
    return getComputedStyle(input, "::placeholder").opacity === "0";
  });
  const focusStyle = await amount.evaluate((input) => {
    const style = getComputedStyle(input);
    return {
      outline: style.outlineStyle,
      shadow: style.boxShadow,
      underline: style.borderBottomWidth,
      opacity: style.opacity,
    };
  });
  check(
    focusStyle.outline === "none" && focusStyle.shadow === "none",
    "Money inputs must not show a focus box",
  );
  check(
    focusStyle.underline === "2px" && focusStyle.opacity === "1",
    "Keyboard focus must keep the underline and entered amount visible",
  );
  await amount.blur();
  await page.waitForFunction(() => {
    const input = document.querySelector(
      '[data-slot="expense-amount-control"] input',
    );
    return getComputedStyle(input, "::placeholder").opacity === "1";
  });
  await amount.fill("351");
  check(
    (await amount.getAttribute("aria-invalid")) === "true",
    "Overpayments must remain invalid",
  );
  check(
    await dialog
      .getByRole("button", { name: "Confirm received", exact: true })
      .isDisabled(),
    "Invalid amounts must block confirmation",
  );
  await amount.fill("100");
  check(
    (await amount.getAttribute("aria-invalid")) === "false",
    "Corrected amounts must recover",
  );
  check(
    await dialog
      .locator("#repayment-balance")
      .innerText()
      .then((text) => text.includes("250")),
    "Partial repayment must update the balance",
  );
  const appearance = await amount.evaluate((input) => {
    const style = getComputedStyle(input);
    return {
      border: style.borderBottomStyle,
      background: style.backgroundColor,
      color: style.color,
    };
  });
  check(
    appearance.border === "solid" &&
      appearance.background === "rgba(0, 0, 0, 0)",
    "Money entry must retain its underlined ocean appearance",
  );
  check(
    appearance.color === "rgb(189, 210, 206)",
    "The amount must remain readable on ocean",
  );
  await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
  check(
    (await amount.evaluate(
      (input) => getComputedStyle(input, "::placeholder").transitionDuration,
    )) === "0s",
    "Reduced motion must disable the placeholder fade",
  );
  const motion = await dialog.evaluate((element) => ({
    transition: getComputedStyle(element).transitionDuration,
    animation: getComputedStyle(element).animationDuration,
  }));
  // docs/ui-ux.md: reduced motion replaces the slide with a 120ms fade.
  check(
    motion.transition === "0.12s" && motion.animation === "0s",
    `Reduced motion must fade the drawer in 120ms without sliding, got ${motion.transition} and ${motion.animation}`,
  );
  await page.keyboard.press("Tab");
  check(
    await dialog.evaluate((element) =>
      element.contains(document.activeElement),
    ),
    "Keyboard focus escaped the drawer",
  );
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  const header = await page.locator(".app-topbar").evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    blur: getComputedStyle(element).backdropFilter,
  }));
  check(
    header.blur === "none" && header.background === "rgb(250, 252, 250)",
    "High contrast must use an opaque header",
  );
  await page.emulateMedia({
    reducedMotion: "no-preference",
    contrast: "no-preference",
  });
  await page.goto(baseURL);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Landing page overflows at ${width}px`,
    );
  }
  return "CSS browser checks passed: responsive layouts, repayment amount, drawer sizing, keyboard focus, reduced motion and high contrast.";
}
