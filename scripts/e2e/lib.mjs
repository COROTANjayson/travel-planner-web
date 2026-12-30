// Shared helpers for the live end-to-end regression run (see README "Verification").
// Env: E2E_WEB (default http://localhost:3010), E2E_API (reroute /api to another API,
// e.g. http://127.0.0.1:8081), E2E_ACCOUNTS (default ../account.md next to this repo),
// E2E_CHANNEL (e.g. msedge; default bundled Chromium).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const WEB = process.env.E2E_WEB || "http://localhost:3010";
const API = process.env.E2E_API;
const ACCOUNTS =
  process.env.E2E_ACCOUNTS || path.resolve(__dirname, "../../../account.md");
const OUT = path.resolve(__dirname, "../../.scratch/e2e"); // Git-ignored screenshots and snapshots
fs.mkdirSync(OUT, { recursive: true });

// Phase 1 records the sample trip it created or found; later phases open it.
const TRIP_FILE = path.join(OUT, "trip-id.txt");
const tripId = () =>
  process.env.E2E_TRIP ||
  (fs.existsSync(TRIP_FILE)
    ? fs.readFileSync(TRIP_FILE, "utf8").trim()
    : null) ||
  (() => {
    throw new Error("No sample trip yet: run phase1-create.mjs first");
  })();

// account.md: blocks of "email" / "password: x". Index 0 = owner.
function accounts() {
  const text = fs.readFileSync(ACCOUNTS, "utf8");
  const list = [];
  let email = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const pass = line.match(/^password:\s*(.+)$/i);
    if (pass && email) {
      list.push({ email, password: pass[1].trim() });
      email = null;
    } else if (line.includes("@")) email = line.replace(/^email:\s*/i, "");
  }
  return list;
}

async function open({ mobile = false } = {}) {
  const browser = await chromium.launch(
    process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {},
  );
  const context = await browser.newContext(
    mobile
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1366, height: 900 } },
  );
  // The API refuses a token in its first moment when this machine's clock runs
  // slightly behind Auth0's, and the app then signs out. Let each new token age.
  const aged = new Map();
  await context.route(
    (url) => url.toString().startsWith(WEB + "/api/"),
    async (route) => {
      const token = route.request().headers().authorization;
      if (token) {
        if (!aged.has(token))
          aged.set(token, new Promise((done) => setTimeout(done, 1500)));
        await aged.get(token);
      }
      try {
        if (!API) return await route.continue();
        const url = route.request().url().replace(WEB, API);
        await route.fulfill({ response: await route.fetch({ url }) });
      } catch {
        await route.abort().catch(() => {});
      }
    },
  );
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  return { browser, context, page };
}

async function consent(page) {
  // Only Auth0's consent screen: the app has its own "Accept" (invitations).
  if (page.url().startsWith(WEB)) return;
  const accept = page.getByRole("button", { name: /^accept$/i });
  if (await accept.isVisible().catch(() => false)) await accept.click();
}

async function login(page, account, to = "/trips") {
  await page.goto(WEB + to);
  for (let i = 0; i < 40; i++) {
    if (
      page.url().startsWith(WEB) &&
      !(await page.locator("input[name=username]").count())
    ) {
      const signIn = page
        .getByRole("button", { name: /^(log in|sign in)$/i })
        .first();
      if (await signIn.isVisible().catch(() => false))
        await signIn.click({ timeout: 5000 }).catch(() => {});
      else if (i > 3) break;
    }
    if (
      await page
        .locator("input[name=username]")
        .isVisible()
        .catch(() => false)
    ) {
      await page.fill("input[name=username]", account.email);
      await page.fill("input[name=password]", account.password);
      await page
        .locator("button[type=submit][name=action], button[type=submit]")
        .first()
        .click();
    }
    await consent(page);
    await page.waitForTimeout(1000);
  }
  await page.waitForURL((u) => u.toString().startsWith(WEB), {
    timeout: 30000,
  });
  await settle(page);
}

/** Waits for the app's own page: accepts a late consent screen, and presses Try again. */
async function settle(page) {
  for (let i = 0; i < 20; i++) {
    await consent(page).catch(() => {});
    const inApp = page.url().startsWith(WEB);
    const again = page.getByRole("button", { name: "Try again" }).first();
    if (inApp && (await again.isVisible().catch(() => false)))
      await again.click().catch(() => {});
    else if (
      inApp &&
      (await page
        .getByRole("heading", { level: 1 })
        .first()
        .isVisible()
        .catch(() => false))
    )
      return;
    await page.waitForTimeout(1000);
  }
}

// Full page loads re-run Auth0 and may stop on its consent screen.
async function nav(page, to) {
  await page.goto(WEB + to);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    await consent(page);
    if (page.url().startsWith(WEB) && i > 1) break;
  }
  await page.waitForURL((u) => u.toString().startsWith(WEB), {
    timeout: 30000,
  });
  await settle(page);
}

async function shot(page, name) {
  await page.screenshot({
    path: path.join(OUT, name + ".png"),
    fullPage: true,
  });
}

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(["PASS", name]);
    console.log("PASS", name);
  } catch (error) {
    results.push(["FAIL", name, String(error.message).split("\n")[0]]);
    console.log(
      "FAIL",
      name,
      "-",
      String(error.message).split("\n").slice(0, 3).join(" | "),
    );
  }
}

export {
  accounts,
  open,
  login,
  nav,
  consent,
  shot,
  step,
  results,
  tripId,
  TRIP_FILE,
  WEB,
  OUT,
};
