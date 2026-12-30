// The optional steps after Create trip: when the next activity starts, and what
// Skip, Continue and a half-typed row do.
import assert from "node:assert/strict";
import React from "react";
import { createLoader } from "./lib/load.mjs";

let uuid = 0;
const load = createLoader({
  globals: { crypto: { randomUUID: () => `key-${++uuid}` } },
});
const plain = (value) => JSON.parse(JSON.stringify(value));

const setup = load("src/lib/trip-setup.ts");
assert.equal(setup.setupStep(null), "people");
assert.equal(setup.setupStep("nonsense"), "people");
assert.equal(setup.setupStep("expenses"), "expenses");
assert.equal(setup.setupStep("review"), "review");
// Plan comes before Prep and Costs, so a task or a cost can be for an activity.
// "trip" is step 1 again, for a saved trip: Back from People lands there.
const order = ["trip", "people", "activities", "prep", "expenses", "review"];
assert.equal(setup.setupStep("trip"), "trip");
assert.deepEqual(
  order.map((s) => setup.stepAfter(s)),
  [...order.slice(1), null],
);
assert.deepEqual(
  order.map((s) => setup.stepBefore(s)),
  [null, ...order.slice(0, -1)],
);
assert.deepEqual(plain(setup.trackLabels), [
  "Trip",
  "People",
  "Plan",
  "Prep",
  "Costs",
]);
assert.equal(setup.setupHref(7, "prep"), "/trips/7/setup?step=prep");

const zone = "Asia/Manila"; // UTC+8, no clock changes
const wholeDays = {
  start_date: "2027-03-12",
  end_date: "2027-03-16",
  starts_at: null,
  ends_at: null,
};
const arriving = (starts_at) => ({
  ...wholeDays,
  starts_at,
  ends_at: "2027-03-16T10:00:00Z",
});
const opening = (trip, day = "2027-03-12") =>
  plain(setup.nextStart(trip, day, zone, [])).value;
assert.equal(opening(wholeDays), "2027-03-12T09:00");
assert.equal(
  opening(arriving("2027-03-12T06:30:00Z")),
  "2027-03-12T14:30",
  "A late arrival starts the first day",
);
assert.equal(
  opening(arriving("2027-03-11T21:00:00Z")),
  "2027-03-12T09:00",
  "Arriving at 5 AM still starts at nine",
);
assert.equal(
  opening(arriving("2027-03-12T06:30:00Z"), "2027-03-13"),
  "2027-03-13T09:00",
  "Only the first day waits for the arrival",
);
const slot = (starts_at, ends_at) => ({ starts_at, ends_at });
const tour = slot("2027-03-12T01:00:00Z", "2027-03-12T03:00:00Z"); // 9 to 11 AM
const lunch = slot("2027-03-12T04:00:00Z", "2027-03-12T05:00:00Z"); // 12 to 1 PM
const market = slot("2027-03-12T15:30:00Z", "2027-03-12T16:30:00Z"); // past midnight
const after = (activities, day = "2027-03-12") =>
  setup.nextStart(wholeDays, day, zone, activities).value;
assert.equal(after([lunch, tour]), "2027-03-12T13:00", "After the latest one");
assert.equal(after([tour], "2027-03-13"), "2027-03-13T09:00");
assert.equal(
  after([tour, market]),
  "2027-03-12T09:00",
  "An activity that ends past midnight never moves the row to the next day",
);
assert.equal(setup.sameDayEnd(market, zone), null);
assert.equal(setup.sameDayEnd(tour, zone).value, "2027-03-12T11:00");
assert.equal(
  setup.sameDayEnd(slot(lunch.starts_at, "2027-03-12T16:00:00Z"), zone),
  null,
  "Midnight belongs to the next day",
);
// 1:30 AM happens twice when New York's clocks go back on Nov 7, 2027.
assert.deepEqual(
  plain(
    setup.sameDayEnd(
      slot("2027-11-07T05:30:00Z", "2027-11-07T06:30:00Z"),
      "America/New_York",
    ),
  ),
  { value: "2027-11-07T01:30", occurrence: "later" },
);

// Hooks run once per call here, with refs and state kept between calls.
let slots = [];
let at = 0;
let effects = [];
const react = {
  ...React,
  useRef: (initial) => (slots[at] ??= { current: initial }) && slots[at++],
  useState: (initial) => {
    const index = at++;
    if (!(index in slots)) slots[index] = initial;
    return [
      slots[index],
      (next) =>
        (slots[index] = typeof next === "function" ? next(slots[index]) : next),
    ];
  },
  useEffect: (run) => effects.push(run),
};
const Actions = () => null;
const parts = load("src/components/features/trips/setup/setup-parts.tsx", {
  react,
  "@/components/shared/trip-dialog": { TripDialog: () => null },
  "@/components/features/templates/template-new-trip": { Actions },
});
const fresh = () => {
  slots = [];
  effects = [];
};
const hook = (run) => {
  at = 0;
  return run();
};

fresh();
{
  const keys = [];
  const save = (row, result) =>
    hook(() => parts.useKeyedSave())(row, async (key) => {
      keys.push(key);
      if (result instanceof Error) throw result;
      return result;
    });
  const taxi = { title: "Taxi", amount: 500 };
  await assert.rejects(save(taxi, new Error("Offline")));
  assert.equal(await save({ ...taxi }, { id: 1 }), true);
  assert.equal(keys[1], keys[0], "A retry can't add the row twice");
  assert.equal(await save({ ...taxi }, { id: 2 }), true);
  assert.notEqual(keys[2], keys[1], "The same row can be added again");
  await assert.rejects(save(taxi, new Error("Offline")));
  await save({ ...taxi, amount: 600 }, { id: 3 });
  assert.notEqual(keys[4], keys[3], "An edited row is a new row");
}

fresh();
{
  let focused = 0;
  const name = { current: { focus: () => focused++ } };
  let outcome = async () => "Van";
  const entry = () => {
    effects = [];
    const row = hook(() => parts.useRowEntry(() => outcome(), name));
    effects.forEach((run) => run());
    return row;
  };
  assert.equal(await entry().add(), true);
  assert.equal(entry().added, "Van added.");
  assert.equal(focused, 1, "Focus returns to the name for the next row");
  focused = 0;
  outcome = async () => {
    throw new Error("Offline");
  };
  assert.equal(await entry().add(false), false, "A failed save is not added");
  focused = 0;
  assert.equal(entry().added, "");
  assert.equal(focused, 1, "Focus returns to the row that failed");
  let finish;
  outcome = () => new Promise((resolve) => (finish = resolve));
  const slow = entry().add();
  assert.equal(await entry().add(), false, "A second tap is ignored");
  finish("Boat");
  assert.equal(await slow, true);
}

const footer = (props) => {
  const log = [];
  const { props: actions } = parts.StepFooter({
    step: "prep",
    filled: false,
    busy: false,
    typed: false,
    add: async () => log.push("add") > 0,
    next: () => log.push("next"),
    back: () => log.push("back"),
    ...props,
  });
  return { ...actions, log, button: actions.primary.props };
};
assert.equal(footer().button.children, "Skip for now");
assert.equal(footer({ filled: true }).button.children, "Continue");
assert.equal(
  footer({ filled: true, label: "Invite 2 and continue" }).button.children,
  "Invite 2 and continue",
);
assert.equal(footer().button.children, "Skip for now", "A label needs a row");
assert.equal(footer({ busy: true }).button.disabled, true);
// One solid button at a time: Add until something is saved and nothing is typed.
assert.equal(footer().button.variant, "outline");
assert.equal(footer({ filled: true, typed: true }).button.variant, "outline");
assert.equal(footer({ filled: true }).button.variant, "default");
assert.equal(footer({ step: "people" }).hint, "Step 2 of 5");
assert.equal(footer({ step: "expenses" }).hint, "Step 5 of 5");
{
  const { back, secondary, log } = footer();
  assert.equal(back.props.children, "Back");
  assert.equal(secondary, null, "One way forward");
  back.props.onClick();
  assert.deepEqual(log, ["back"]);
}
for (const [props, expected] of [
  [{}, ["next"]],
  [{ filled: true }, ["next"]],
  [{ filled: true, typed: true }, ["add", "next"]],
]) {
  const { button, log } = footer(props);
  await button.onClick();
  assert.deepEqual(log, expected);
}
{
  const { button, log } = footer({ typed: true, add: async () => false });
  await button.onClick();
  assert.deepEqual(log, [], "A row that can't be added keeps the step open");
}
console.log(
  "Trip setup steps, next start times, retries and half-typed rows passed.",
);
