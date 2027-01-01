// Live end-to-end regression run (npm run e2e). It builds, then re-checks, the sample
// Siargao trip on the running app; every phase skips sample data that already exists.
// Needs the web app and API running, Auth0 test accounts in account.md, and the
// bundled Chromium (npx playwright install chromium). See lib.mjs for env options.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const phases = [
  ["phase1-create.mjs", {}],
  ["phase2-itinerary.mjs", {}],
  ["phase3-invite.mjs", { SKIP_ACCEPT: "1" }], // accepting is covered by phase 6's rejoin
  ["phase4-prep-expenses.mjs", {}],
  ["phase5-members.mjs", {}],
  ["phase6-friends.mjs", {}],
  ["phase7-money-cleanup.mjs", {}],
  ["phase8-setup.mjs", {}],
  ["phase9-plan.mjs", {}],
  ["phase10-conflicts.mjs", {}],
];
let pass = 0;
const fails = [];
for (const [file, env] of phases) {
  console.log(`\n=== ${file}`);
  const run = spawnSync("node", [file], {
    cwd: __dirname,
    env: { ...process.env, ...env },
    encoding: "utf8",
    timeout: 15 * 60 * 1000,
  });
  const out = (run.stdout || "") + (run.stderr || "");
  for (const line of out.split("\n")) {
    if (line.startsWith("PASS ")) {
      pass++;
      console.log(line);
    }
    if (line.startsWith("FAIL ")) {
      fails.push(`${file}: ${line}`);
      console.log(line.slice(0, 240));
    }
  }
  if (run.status !== 0)
    fails.push(
      `${file}: crashed (exit ${run.status}) ${out.split("\n").find((l) => /Error/.test(l)) || ""}`,
    );
}
console.log(`\nRESULT: ${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log(f.slice(0, 300));
process.exit(fails.length ? 1 : 0);
