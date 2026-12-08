// Run against the local app with a Playwright Page in a fresh browser context.
export default async function checkLandingBrowser(
  page,
  baseURL = "http://localhost:3010",
) {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  await page.goto(baseURL);
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press("Tab");
  check(
    await page
      .getByRole("link", { name: "Skip to content" })
      .evaluate((element) => element === document.activeElement),
    "The first keyboard stop should skip navigation",
  );
  await page.keyboard.press("Enter");
  check(
    await page.evaluate(() => document.activeElement.id === "main"),
    "The skip link should focus the main content",
  );

  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction(() =>
      [...document.images]
        .filter((image) => image.checkVisibility())
        .every((image) => image.complete && image.naturalWidth > 0),
    );
    if (width < 1024) {
      await page.waitForFunction(() =>
        [...document.querySelectorAll("[data-mobile-route]")].every(
          (route) =>
            route.querySelector("path") &&
            Math.abs(
              route.viewBox.baseVal.width - route.getBoundingClientRect().width,
            ) < 1,
        ),
      );
    }
    const result = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      missingAssets: [...document.images].some(
        (image) =>
          image.checkVisibility() && (!image.complete || !image.naturalWidth),
      ),
      clippedText: [...document.querySelectorAll("h1,h2,h3,p,th,td")]
        .filter(
          (element) =>
            element.checkVisibility() &&
            !element.classList.contains("truncate") &&
            element.scrollWidth > element.clientWidth + 1,
        )
        .map((element) => element.textContent),
      clippedPreviews: [
        ...document.querySelectorAll("#itinerary,#shared-costs,#prep,#people"),
      ].some((section) =>
        [...section.querySelectorAll("figure")]
          .filter((figure) => figure.checkVisibility())
          .some(
            (figure) =>
              figure.getBoundingClientRect().bottom >
              section.getBoundingClientRect().bottom,
          ),
      ),
      brokenAnchors: [...document.querySelectorAll('a[href^="#"]')].some(
        (link) => !document.querySelector(link.getAttribute("href")),
      ),
      mobileRoutes: [...document.querySelectorAll("[data-mobile-route]")]
        .filter((route) => route.checkVisibility())
        .map((route) => {
          const paths = [...route.querySelectorAll("path")];
          const point = (path, end) => {
            const position = path.getPointAtLength(
              end ? path.getTotalLength() : 0,
            );
            const screen = new DOMPoint(position.x, position.y).matrixTransform(
              path.getScreenCTM(),
            );
            return { x: screen.x, y: screen.y };
          };
          return {
            stop: route.dataset.mobileRoute,
            paths: paths.length,
            pin: route.querySelector("g")?.getAttribute("transform"),
            start: paths.length ? point(paths[0], false) : null,
            end: paths.length ? point(paths.at(-1), true) : null,
          };
        }),
    }));
    check(!result.overflow, `Landing page overflows at ${width}px`);
    check(!result.missingAssets, `Landing artwork is missing at ${width}px`);
    if (width < 1024) {
      check(
        result.mobileRoutes.length === 7 &&
          result.mobileRoutes.every((route) => route.paths > 0) &&
          result.mobileRoutes
            .filter((route) => !["opening", "questions"].includes(route.stop))
            .every((route) => route.pin),
        `Mobile route or destination pin is missing at ${width}px`,
      );
      result.mobileRoutes.slice(1).forEach((route, index) => {
        const previous = result.mobileRoutes[index];
        check(
          Math.hypot(
            route.start.x - previous.end.x,
            route.start.y - previous.end.y,
          ) < 1,
          `Mobile route disconnects before ${route.stop} at ${width}px`,
        );
      });
    }
    check(
      !result.clippedText.length,
      `Landing text overflows at ${width}px: ${result.clippedText.join(", ")}`,
    );
    check(!result.clippedPreviews, `A sample panel is clipped at ${width}px`);
    check(
      !result.brokenAnchors,
      `Landing navigation has a missing target at ${width}px`,
    );

    await page
      .getByRole("link", {
        name: "See the example kayak rental payment breakdown",
      })
      .filter({ visible: true })
      .click();
    const target =
      width >= 1024 ? "rental-payments-desktop" : "rental-payments-mobile";
    check(
      await page.evaluate(
        (id) => location.hash === `#${id}` && document.activeElement.id === id,
        target,
      ),
      `The example rental should focus its payment breakdown at ${width}px`,
    );
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Shared costs", exact: true })
    .click();
  check(
    new URL(page.url()).hash === "#shared-costs",
    "Shared costs navigation should reach its chapter",
  );
  check(
    (await page.locator("#questions h3:visible").count()) === 4,
    "All four questions should be readable",
  );
  for (const link of await page
    .getByRole("link", { name: "Plan a trip", exact: true })
    .all()) {
    check(
      (await link.getAttribute("href")) === "/trips/new",
      "Plan a trip should reach the existing trip form",
    );
  }

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(baseURL);
    await page.evaluate(() => scrollTo(0, 0));
    await page.reload();
    const selector =
      width < 1024
        ? '[data-mobile-route="opening"]'
        : 'section[aria-labelledby="landing-heading"] > svg[data-motion-route]';
    await page.waitForFunction(
      (selector) => document.querySelector(selector)?.getAnimations().length,
      selector,
    );
    check(
      await page
        .locator(selector)
        .first()
        .evaluate((route) => getComputedStyle(route).clipPath === "none"),
      "The already-painted hero route must never disappear",
    );
    await page
      .locator("#shared-costs")
      .evaluate((section) => section.scrollIntoView({ behavior: "instant" }));
    const routes =
      width < 1024
        ? [page.locator('[data-mobile-route="shared-costs"]')]
        : [
            page.locator(
              "#shared-costs [data-motion-route]:visible:not([data-rental-arrow])",
            ),
            page.locator("[data-rental-arrow]"),
          ];
    const offsets = [];
    for (const route of routes) {
      check(
        (await route.count()) === 1,
        "Each motion check must select exactly one route",
      );
      await route.waitFor({ state: "visible" });
      check(
        await route.evaluate(
          (route) =>
            route.tagName.toLowerCase() === "svg" &&
            !!route.querySelector("path[stroke-dasharray]"),
        ),
        "Routes need real inline dashed paths, not static images",
      );
      offsets.push(
        await route
          .locator("path[stroke-dasharray]")
          .evaluate((path) => getComputedStyle(path).strokeDashoffset),
      );
    }
    await page.waitForTimeout(1500);
    for (const [index, route] of routes.entries()) {
      check(
        (await route
          .locator("path[stroke-dasharray]")
          .evaluate((path) => getComputedStyle(path).strokeDashoffset)) !==
          offsets[index],
        "The visible dashes must move after scrolling stops",
      );
      check(
        await route.evaluate((route) =>
          route
            .getAnimations()
            .some((a) => a.effect.getTiming().duration === 6000),
        ),
        "Route movement should last six seconds",
      );
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => document.getAnimations().length === 0);
    check(
      await page.evaluate(() => document.getAnimations().length === 0),
      "Reduced motion must stop active animations",
    );
    for (const route of routes)
      check(
        await route.evaluate(
          (route) => getComputedStyle(route).clipPath === "none",
        ),
        "Reduced motion must leave the route visible",
      );
  }
  await page.emulateMedia({ reducedMotion: null });
  return "Landing layouts passed at seven widths; desktop/mobile dashed movement, steady six-second timing, first-paint visibility and reduced motion passed.";
}
