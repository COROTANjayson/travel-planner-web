// Run with: node scripts/check-browser.mjs
// Serves a production build on its own port and runs the browser checks that
// need a real engine. The mocked checks in npm test cannot see computed style.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import checkCssBrowser from "./check-css-browser.mjs";

const port = Number(process.env.BROWSER_CHECK_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;
const nextBin = path.join("node_modules", "next", "dist", "bin", "next");

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [nextBin, ...args], {
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`next ${args[0]} failed`)),
    );
  });
}

async function waitForServer(signal) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (signal.exited) throw new Error("The production server exited early.");
    try {
      const response = await fetch(baseURL, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`No production server on ${baseURL} after 60s.`);
}

if (!fs.existsSync(path.join(".next", "BUILD_ID"))) await run(["build"]);

const signal = { exited: false };
const server = spawn(process.execPath, [nextBin, "start", "-p", String(port)], {
  stdio: "ignore",
});
server.on("exit", () => {
  signal.exited = true;
});
let browser;
try {
  await waitForServer(signal);
  browser = await chromium.launch();
  const page = await browser.newPage();
  console.log(await checkCssBrowser(page, baseURL));
} finally {
  await browser?.close();
  server.kill();
}
