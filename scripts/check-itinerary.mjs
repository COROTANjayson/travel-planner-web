// Run with: node scripts/check-itinerary.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AirplaneIcon,
  CoffeeIcon,
  DotsThreeIcon,
  ForkKnifeIcon,
  MountainsIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { createLoader, isAutoLoaded } from "./lib/load.mjs";
const require = createRequire(import.meta.url);
let activityRequestNumber = 0;
const successToasts = [];
const sonnerMock = {
  toast: { success: (message) => successToasts.push(message) },
};
const load = createLoader({
  mocks: { sonner: sonnerMock },
  globals: {
    Date,
    crypto: {
      randomUUID: () => `activity-test-key-${++activityRequestNumber}`,
    },
    Intl,
    Error,
    TextEncoder,
    URLSearchParams,
    requestAnimationFrame: (callback) => callback(),
  },
});
const time = load("src/lib/activity-time.ts");
// Night bus, Manila: Dec 1 11:00 PM → Dec 2 2:30 AM runs on both days.
{
  const bus = {
    starts_at: "2026-12-01T15:00:00Z",
    ends_at: "2026-12-01T18:30:00Z",
  };
  const runs = (a, date) => time.runsOnDate(a, date, "Asia/Manila");
  assert.deepEqual(
    ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map((d) =>
      runs(bus, d),
    ),
    [false, true, true, false],
  );
  // Ending exactly at midnight doesn't carry into the next day.
  assert.equal(
    runs({ ...bus, ends_at: "2026-12-01T16:00:00Z" }, "2026-12-02"),
    false,
  );
}
// The date picker reaches the whole trip, whatever year it is now.
{
  let calendar;
  const { DateTimePickerSheet } = load(
    "src/components/shared/date-time-picker-sheet.tsx",
    {
      "@/components/shared/trip-dialog": {
        TripDialog: ({ children }) => children,
      },
      "@/components/ui/calendar": {
        Calendar: (props) => {
          calendar = props;
          return null;
        },
      },
      "@/components/ui/button": { Button: "button" },
    },
  );
  renderToStaticMarkup(
    React.createElement(DateTimePickerSheet, {
      id: "start",
      label: "Start",
      zone: "Asia/Manila",
      draft: { value: "2098-12-30T09:00", occurrence: "" },
      minDate: "2098-12-30",
      maxDate: "2099-01-03",
      date: "2098-12-30",
      time: "09:00",
      split: true,
      open: true,
      inspected: { choices: [] },
    }),
  );
  const month = (day) => [day.getFullYear(), day.getMonth() + 1].join("-");
  assert.equal(month(calendar.startMonth), "2098-12");
  assert.equal(month(calendar.endMonth), "2099-1");
}
// Edit plan drops. Manila is UTC+8: 9:00 AM is 01:00Z.
{
  const { dropTime } = load("src/lib/trip-moves.ts");
  const trip = {
    start_date: "2026-11-12",
    end_date: "2026-11-14",
    time_zone: "Asia/Manila",
  };
  const at = (day, from, to) => ({
    starts_at: `2026-11-${day}T${from}:00.000Z`,
    ends_at: `2026-11-${day}T${to}:00.000Z`,
  });
  const moved = at(12, "07:00", "08:00"); // 3–4 PM on the 12th
  const day = [at(13, "01:00", "03:30"), at(13, "10:30", "12:00")];
  const drop = (others, index, item = moved, on = trip) =>
    JSON.parse(JSON.stringify(dropTime(item, "2026-11-13", others, index, on)));
  assert.deepEqual(drop([], 0), at(13, "07:00", "08:00"), "Empty day");
  assert.deepEqual(drop(day, 1), at(13, "07:00", "08:00"), "Its time is free");
  assert.deepEqual(drop(day, 2), at(13, "12:00", "13:00"), "After the last");
  assert.deepEqual(drop(day, 0), at(13, "00:00", "01:00"), "Before the first");
  assert.deepEqual(
    drop([at(13, "01:00", "07:30"), day[1]], 1),
    at(13, "07:30", "08:30"),
    "Time taken: right after the one above, same length",
  );
  // A hotel from 3 PM on the 13th to 11 AM on the 14th.
  const hotel = {
    starts_at: "2026-11-13T07:00:00.000Z",
    ends_at: "2026-11-14T03:00:00.000Z",
  };
  const dinner = at(12, "11:00", "12:00");
  assert.deepEqual(
    drop([hotel], 1, dinner),
    at(13, "11:00", "12:00"),
    "During a stay",
  );
  assert.deepEqual(
    drop([at(13, "11:00", "12:00")], 0, {
      starts_at: "2026-11-12T07:00:00.000Z",
      ends_at: "2026-11-13T03:00:00.000Z",
    }),
    hotel,
    "A stay moved above that day's dinner",
  );
  assert.equal(
    drop([at(13, "01:00", "02:00")], 0, at(12, "02:00", "13:00")),
    null,
    "Too long to fit before the first activity that day",
  );
  assert.equal(
    drop([], 0, moved, {
      ...trip,
      starts_at: "2026-11-12T00:00:00Z",
      ends_at: "2026-11-13T07:30:00Z",
    }),
    null,
    "Past the trip's exact end",
  );
}
assert.equal(
  time.formatActivityDuration("2026-10-24T02:00:00Z", "2026-10-24T03:30:00Z"),
  "1h 30m",
);
assert.equal(
  time.formatActivityDuration("2026-10-24T02:00:00Z", "2026-10-24T02:45:00Z"),
  "45m",
);
assert.equal(
  time.formatActivityDuration("2026-10-24T01:00:00Z", "2026-10-24T05:00:00Z"),
  "4h",
);
assert.equal(
  time.formatActivityDuration("2026-10-24T01:00:00Z", "2026-10-24T01:00:00Z"),
  "0m",
);
assert.equal(
  time.formatActivityDuration("2026-03-08T06:30:00Z", "2026-03-08T07:30:00Z"),
  "1h",
  "Duration measures elapsed time across DST",
);
const sameDayRange = time.formatActivityRange(
  "2026-11-10T00:30:00Z",
  "2026-11-10T03:30:00Z",
  "Asia/Tokyo",
);
assert.match(sameDayRange, /9:30/);
assert.match(sameDayRange, /12:30/);
assert.equal(
  (sameDayRange.match(/2026/g) ?? []).length,
  1,
  "Same-day activity details show the date once",
);
const overnightRange = time.formatActivityRange(
  "2026-11-10T14:30:00Z",
  "2026-11-10T16:30:00Z",
  "Asia/Tokyo",
);
assert.match(overnightRange, /Nov 10/);
assert.match(
  overnightRange,
  /Nov 11/,
  "Overnight details retain both dates in the trip zone",
);
const precise = "2026-10-01T01:23:45.123456Z";
const local = time.instantToLocal(precise, "Asia/Manila");
assert.equal(local.value, "2026-10-01T09:23:45.123456");
assert.equal(time.dateTimeInputValue(local.value), "2026-10-01T09:23:45.123");
assert.equal(time.localToInstant(local.value, "Asia/Manila"), precise);
assert.equal(
  time.localToInstant("2026-10-01T09:00", "Asia/Manila"),
  "2026-10-01T01:00:00Z",
);
assert.equal(
  time.localToInstant("2026-10-01T23:30", "America/Los_Angeles"),
  "2026-10-02T06:30:00Z",
);
assert.throws(() => time.localToInstant("", "UTC"), /required/);
assert.throws(
  () => time.localToInstant("2026-03-08T02:30", "America/New_York"),
  /does not exist/,
);
assert.throws(
  () => time.localToInstant("2026-11-01T01:30", "America/New_York"),
  /occurs twice/,
);
assert.throws(() => time.localToInstant("invalid", "Asia/Manila"), /valid/);
assert.throws(
  () => time.localToInstant("2026-10-01T09:00", "Unknown/Zone"),
  /valid/,
);
assert.equal(
  time.localToInstant("2026-03-08T01:30", "America/New_York"),
  "2026-03-08T06:30:00Z",
);
assert.equal(
  time.localToInstant("2026-03-08T03:30", "America/New_York"),
  "2026-03-08T07:30:00Z",
);
assert.equal(
  time.localToInstant("2026-11-01T01:30", "America/New_York", "earlier"),
  "2026-11-01T05:30:00Z",
);
assert.equal(
  time.localToInstant("2026-11-01T01:30", "America/New_York", "later"),
  "2026-11-01T06:30:00Z",
);
assert.equal(
  time.endAfterMinutes("2026-03-08T06:30:00Z", 60),
  "2026-03-08T07:30:00Z",
  "A one-hour duration crosses the spring DST jump as elapsed time",
);
assert.equal(
  time.endAfterMinutes("2026-11-01T05:30:00Z", 60),
  "2026-11-01T06:30:00Z",
  "A one-hour duration crosses the repeated hour as elapsed time",
);
for (const occurrence of ["earlier", "later"]) {
  const instant = time.localToInstant(
    "2026-11-01T01:30:00.123456",
    "America/New_York",
    occurrence,
  );
  const edited = time.instantToLocal(instant, "America/New_York");
  assert.equal(edited.occurrence, occurrence);
  assert.equal(
    time.localToInstant(edited.value, "America/New_York", edited.occurrence),
    instant,
  );
}
const converted = time.instantToLocal(precise, "America/New_York");
assert.equal(
  time.localToInstant(
    converted.value,
    "America/New_York",
    converted.occurrence,
  ),
  precise,
);
const priorTZ = process.env.TZ;
try {
  for (const deviceZone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
    process.env.TZ = deviceZone;
    assert.equal(time.localToInstant(local.value, "Asia/Manila"), precise);
    assert.equal(
      time.instantToLocal(precise, "Asia/Manila").value,
      local.value,
    );
    assert.match(time.formatActivityTime(precise, "Asia/Manila"), /9:23|09:23/);
  }
} finally {
  if (priorTZ === undefined) delete process.env.TZ;
  else process.env.TZ = priorTZ;
}

class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}
let calls = [],
  response,
  failure;
const client = Object.fromEntries(
  ["invalidateQueries", "cancelQueries", "removeQueries", "setQueryData"].map(
    (method) => [method, async (...args) => calls.push([method, ...args])],
  ),
);
// The Save as template dialog reads loaded activities to suggest a cover.
client.getQueriesData = () => [];
const apiMock = {
  ApiError,
  useApi: () => async (path, init) => {
    calls.push([path, init]);
    if (failure) throw failure;
    return typeof response === "function" ? response(path, init) : response;
  },
};
const trips = load("src/lib/trips.ts", { "@/lib/api": apiMock });
assert.equal(trips.tripDayCount("2026-10-08", "2026-10-08"), 1);
assert.equal(
  trips.tripDayCount("2026-03-07", "2026-03-09"),
  3,
  "Trip length counts inclusive calendar dates across DST",
);
assert.equal(
  trips.tripDayCount("2028-02-28", "2028-03-01"),
  3,
  "Trip length includes leap day",
);
// Header scene and badge: "near" starts exactly 7 days before the trip.
for (const [today, phase, label] of [
  ["2026-12-02", "far", "Upcoming · In 8 days"],
  ["2026-12-03", "near", "Upcoming · In 7 days"],
  ["2026-12-09", "near", "Upcoming · Tomorrow"],
  ["2026-12-10", "ongoing", "Ongoing · Day 1 of 5"],
  ["2026-12-14", "ongoing", "Ongoing · Day 5 of 5"],
  ["2026-12-15", "past", "Past"],
]) {
  const actual = trips.tripPhase("2026-12-10", "2026-12-14", today);
  assert.deepEqual([actual.phase, actual.label], [phase, label], today);
}
assert.equal(
  trips.tripPhase("2026-12-10", "2026-12-10", "2026-12-10").label,
  "Ongoing",
  "A one-day trip does not count its days",
);
const range = (start, end) =>
  trips
    .formatTripDates(start, end, "en-GB")
    .replace(/\s+/g, " ")
    .replace(/\s*–\s*/g, "–");
assert.equal(range("2026-10-08", "2026-10-10"), "8–10 Oct 2026");
assert.equal(range("2026-10-08", "2026-10-08"), "8 Oct 2026");
assert.match(range("2026-10-30", "2026-11-02"), /30 Oct.*2 Nov 2026/);
assert.match(range("2026-12-31", "2027-01-02"), /31 Dec 2026.*2 Jan 2027/);
assert.match(
  trips.formatTripDates("2026-10-08", "2026-10-10", "en-US"),
  /Oct.*8.*10.*2026/,
);
let tripQuery = { data: [] };
let tripOffset = 0,
  tripFilter = "All",
  tripSearch = "";
let tripSearchFocus = 0;
const tripPage = load("src/app/trips/page.tsx", {
  react: {
    ...React,
    useRef: () => ({ current: { focus: () => tripSearchFocus++ } }),
    useState: (initial) =>
      typeof initial === "number"
        ? [
            tripOffset,
            (value) => {
              tripOffset =
                typeof value === "function" ? value(tripOffset) : value;
            },
          ]
        : initial === "All"
          ? [
              tripFilter,
              (value) => {
                tripFilter = value;
              },
            ]
          : [
              tripSearch,
              (value) => {
                tripSearch = value;
              },
            ],
  },
  "next/link": {
    default: ({ children, ...props }) =>
      React.createElement("a", props, children),
  },
  "@tanstack/react-query": { useQuery: () => tripQuery },
  "@/lib/trips": trips,
  "@/components/ui/input": {
    Input: (props) => React.createElement("input", props),
  },
  "@/components/ui/button": {
    Button: ({ children, render, ...props }) => {
      delete props.nativeButton;
      delete props.variant;
      return render
        ? React.cloneElement(render, props, children)
        : React.createElement("button", props, children);
    },
  },
  "@/components/ui/card": Object.fromEntries(
    ["Card", "CardContent", "CardDescription", "CardHeader", "CardTitle"].map(
      (key) => [
        key,
        ({ children }) => React.createElement("div", null, children),
      ],
    ),
  ),
  "@/components/shared/trip-states": { TripError() {}, TripLoading() {} },
});
const today = require("@js-temporal/polyfill").Temporal.Now.plainDateISO("UTC");
const tripFor = (id, start, end) => ({
  id,
  start_date: start.toString(),
  end_date: end.toString(),
  time_zone: "UTC",
});
assert.equal(
  trips
    .orderTrips([
      tripFor(1, today.subtract({ days: 4 }), today.subtract({ days: 2 })),
      tripFor(2, today.add({ days: 2 }), today.add({ days: 4 })),
      tripFor(3, today.subtract({ days: 1 }), today.add({ days: 1 })),
    ])
    .map((trip) => trip.id)
    .join(","),
  "3,2,1",
  "Ongoing and upcoming trips precede past trips",
);
const tripListHtml = () => renderToStaticMarkup(tripPage.default());
assert.match(tripListHtml(), /Where to first\?/);
assert.doesNotMatch(
  tripListHtml(),
  /aria-label="Trip pages"/,
  "Empty lists have no pagination controls",
);
tripQuery = {
  data: [
    { ...tripFor(1, today, today), name: "Cebu", destination: "Cebu City" },
  ],
};
assert.match(tripListHtml(), /View trip/);
const tripCardHtml = tripListHtml().match(
  /<a[^>]*href="\/trips\/1"[\s\S]*?<\/a>/,
)[0];
assert.match(tripCardHtml, /aria-labelledby="trip-1-name"/);
assert.match(
  tripCardHtml,
  /<h2[^>]*id="trip-1-name"[^>]*>Cebu<\/h2>/,
  "The whole-card link is named by its trip heading",
);
assert.match(tripCardHtml, /Cebu City/);
assert.doesNotMatch(
  tripCardHtml,
  /<button|Open itinerary|<a\b[\s\S]*<a\b/,
  "The card has one navigation target without nested controls",
);
assert.doesNotMatch(
  tripListHtml(),
  /lg:grid-cols-3/,
  "Sparse lists use wider cards on desktop",
);
tripQuery = {
  data: Array.from({ length: trips.tripPageSize }, (_, index) => ({
    ...tripFor(index + 1, today, today),
    name: `Trip ${index + 1}`,
    destination: "Cebu",
  })),
};
assert.doesNotMatch(
  tripListHtml(),
  /aria-label="Trip pages"/,
  "One page needs no pagination",
);
assert.match(
  tripListHtml(),
  /href="\/trips\/1"/,
  "Trip cards open their actual itinerary",
);
assert.match(tripListHtml(), /Time zone:.*UTC/);
tripQuery.isSuccess = true;
assert.match(tripListHtml(), /All<span class="[^"]*">10<\/span>/);
assert.match(tripListHtml(), /Ongoing<span class="[^"]*">10<\/span>/);
assert.match(
  tripListHtml(),
  /Upcoming<span class="[^"]*">0<\/span>/,
  "Without a search, counts describe all loaded trips, including empty groups",
);
tripQuery.data.push({
  ...tripFor(99, today, today),
  name: "Extra trip",
  destination: "Cebu",
});
assert.match(
  tripListHtml(),
  /aria-label="Trip pages"/,
  "Multiple pages retain navigation",
);
tripOffset = trips.tripPageSize;
const filterNav = nodes(tripPage.default()).find(
  (child) => child?.props?.["aria-label"] === "Filter trips",
);
filterNav.props.children
  .find((button) => button.key === "Upcoming")
  .props.onClick();
assert.equal(tripOffset, 0, "Changing status returns to the first page");
assert.match(tripListHtml(), /aria-pressed="true"[^>]*>Upcoming/);
assert.match(tripListHtml(), /No upcoming trips/);
assert.match(
  tripListHtml(),
  /0 upcoming trips/,
  "Filter results are announced to screen readers",
);
assert.doesNotMatch(
  tripListHtml(),
  /View trip/,
  "Empty filters do not show unrelated trips",
);
assert.match(
  tripListHtml(),
  /Ongoing<span class="[^"]*">11<\/span>/,
  "Counts still include trips outside the selected filter",
);
const emptyCard = nodes(tripPage.default()).find((child) =>
  child?.props?.className?.split(" ").includes("md:py-16"),
);
emptyCard.props.children.props.children.at(-1).props.onClick();
assert.equal(tripFilter, "All", "The empty-state action restores all trips");
assert.equal(
  tripSearchFocus,
  1,
  "Reset returns keyboard focus to the search field",
);
assert.match(tripListHtml(), /View trip/);
const searchInput = () =>
  nodes(tripPage.default()).find(
    (node) => node.props?.["aria-label"] === "Find a trip or destination",
  );
tripOffset = trips.tripPageSize;
searchInput().props.onChange({ target: { value: "  eXtRa  " } });
assert.equal(tripOffset, 0, "Changing search returns to page one");
assert.match(tripListHtml(), /Extra trip/);
assert.doesNotMatch(tripListHtml(), /Trip 1<\/h2>/);
assert.match(tripListHtml(), /1 trip/);
assert.match(
  tripListHtml(),
  /All<span class="[^"]*">1<\/span>[\s\S]*Ongoing<span class="[^"]*">1<\/span>/,
  "Counts follow the search",
);
tripFilter = "Upcoming";
assert.match(
  tripListHtml(),
  /Ongoing<span class="[^"]*">1<\/span>/,
  "Search counts still include trips outside the selected filter",
);
tripFilter = "All";
tripSearch = "kyoto";
assert.match(tripListHtml(), /No trips found/);
tripSearch = "cebu";
assert.match(tripListHtml(), /Trip 1/, "Search includes destinations");
tripFilter = "Upcoming";
assert.match(tripListHtml(), /No trips found/, "Search and status combine");
tripFilter = "All";
tripSearch = "";
assert.equal(
  (tripListHtml().match(/data-featured="true"/g) || []).length,
  1,
  "Only the first ongoing trip is featured",
);
tripOffset = trips.tripPageSize;
assert.doesNotMatch(
  tripListHtml(),
  /data-featured="true"/,
  "Later pages do not duplicate the featured trip",
);
tripOffset = 0;
const beforeNoOngoing = tripQuery.data;
tripQuery.data = [
  {
    ...tripFor(3, today.add({ days: 2 }), today.add({ days: 5 })),
    name: "Kyoto",
    destination: "Kyoto, Japan",
  },
];
assert.equal(
  (tripListHtml().match(/data-featured="true"/g) || []).length,
  1,
  "With nothing ongoing, the first upcoming trip is featured",
);
const cardClass = (id) =>
  tripListHtml().match(
    new RegExp(
      `<a[^>]*href="/trips/${id}"[^>]*>|<a[^>]*class="([^"]*)"[^>]*href="/trips/${id}"`,
    ),
  )[0];
const soon = (id) => ({
  ...tripFor(id, today.add({ days: id }), today.add({ days: id })),
  name: `Soon ${id}`,
  destination: "Baguio",
});
tripQuery.data = [soon(3), soon(4)];
assert.match(
  cardClass(4),
  /lg:col-span-full/,
  "An upcoming card without a neighbor fills its row",
);
tripQuery.data = [soon(3), soon(4), soon(5)];
for (const id of [4, 5])
  assert.doesNotMatch(
    cardClass(id),
    /lg:col-span-full/,
    "Two upcoming cards sit side by side",
  );
assert.match(tripListHtml(), /Upcoming · In 4 days/);
assert.doesNotMatch(
  tripListHtml(),
  /animate-scene|<mask/,
  "List scenes stay still and never share the header's mask id",
);
tripQuery.data = beforeNoOngoing;
console.log(
  "Trips search/status combinations, search counts, pagination reset and featured selection passed.",
);
const tripDraft = {
  name: " Manila ",
  destination_place_id: 7,
  starts_at: "2026-10-01T01:00:00Z",
  ends_at: "2026-10-01T01:00:00.001Z",
};
assert.equal(trips.tripInput(tripDraft).name, "Manila");
assert.equal(
  trips.validateTrip(tripDraft),
  undefined,
  "Subsecond end time must compare as an instant",
);
assert.match(
  trips.validateTrip({
    ...tripDraft,
    starts_at: tripDraft.ends_at,
    ends_at: tripDraft.starts_at,
  }),
  /after/,
);
const datesOnly = {
  name: "Dates only",
  destination_place_id: 7,
  start_date: "2026-10-01",
  end_date: "2026-10-01",
  starts_at: null,
  ends_at: null,
};
assert.equal(trips.validateTrip(datesOnly), undefined);
assert.equal(trips.tripInput(datesOnly).starts_at, null);
assert.match(
  trips.validateTrip({ ...datesOnly, end_date: "2026-09-30" }),
  /after/,
);
assert.match(
  trips.validateTrip({ ...datesOnly, start_date: "2026-02-30" }),
  /valid/,
);
assert.match(
  trips.validateTrip({ ...datesOnly, starts_at: tripDraft.starts_at }),
  /both/,
);
// Only a conflict that lists activities offers to delete them; confirmed IDs reach the API.
const outsideBody = {
  error: "conflict: outside",
  time_zone: "Asia/Tokyo",
  activities: [{ id: 4, title: "Dinner", starts_at: "2026-12-28T09:00:00Z" }],
  busy: [],
};
assert.equal(
  trips.activitiesOutside(new ApiError(409, "Outside", outsideBody))
    .activities[0].id,
  4,
);
for (const error of [
  null,
  new Error("offline"),
  new ApiError(409, "Changed"),
  new ApiError(409, "Changed", { error: "conflict: changed" }),
  new ApiError(400, "Invalid", outsideBody),
])
  assert.equal(trips.activitiesOutside(error), null);
assert.equal(
  trips.tripInput({ ...datesOnly, delete_activity_ids: [4] })
    .delete_activity_ids[0],
  4,
);
const tripsApi = trips.useTripsApi();
for (const operation of [
  () => tripsApi.create(datesOnly),
  () => tripsApi.update(7, datesOnly),
]) {
  response = { id: 7 };
  await operation();
}
assert.deepEqual(successToasts.splice(0), ["Trip created.", "Trip updated."]);
failure = new ApiError(500, "Trip save failed");
await assert.rejects(tripsApi.create(datesOnly));
await assert.rejects(tripsApi.update(7, datesOnly));
assert.equal(
  successToasts.length,
  0,
  "Failed trip saves do not announce success",
);
failure = undefined;
calls = [];
const itinerary = load("src/lib/itinerary.ts", {
  "./expenses": { expenseInput: (input) => input },
  react: {
    useCallback: (callback) => callback,
    useRef: (value) => ({ current: value }),
    useState: (value) => [value, () => {}],
  },
  "@/lib/api": apiMock,
  "@tanstack/react-query": { useQueryClient: () => client },
});
const activity = {
  id: 1,
  trip_id: 7,
  created_by_user_id: 11,
  title: "  Breakfast  ",
  starts_at: "2026-10-01T01:00:00Z",
  ends_at: "2026-10-01T02:00:00Z",
  time_zone: "Asia/Manila",
  notes: "Notes",
  place_id: null,
  place: null,
  category: "Eating",
  checklist: [
    { text: "Reserve table", done: true },
    { text: "Order breakfast", done: false },
  ],
  created_at: precise,
  updated_at: precise,
  version: 3,
};
assert.deepEqual(Object.keys(itinerary.activityInput(activity)).sort(), [
  "category",
  "checklist",
  "ends_at",
  "notes",
  "place_id",
  "starts_at",
  "time_zone",
  "title",
  "version",
]);
assert.equal(
  itinerary.activityInput({ ...activity, category: " Shopping " }).category,
  "Shopping",
);
assert.deepEqual(
  JSON.parse(
    JSON.stringify(
      itinerary.activityInput({
        ...activity,
        checklist: [{ text: " Buy tickets ", done: true, key: 123 }],
      }).checklist,
    ),
  ),
  [{ text: "Buy tickets", done: true }],
);
// A save that would overlap others waits for a yes, then goes again with their moves.
{
  const states = [];
  let slot = 0;
  const hook = load("src/lib/itinerary.ts", {
    "./expenses": { expenseInput: (input) => input },
    react: {
      useCallback: (callback) => callback,
      useRef: (value) => ({ current: value }),
      useState: (value) => {
        const at = slot++;
        if (!(at in states)) states[at] = value;
        return [states[at], (next) => (states[at] = next)];
      },
    },
    "@/lib/api": apiMock,
    "@tanstack/react-query": { useQueryClient: () => client },
  });
  const current = () => {
    slot = 0;
    return hook.useItineraryApi(7, () => {});
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const move = (version = 2) => ({
    id: 5,
    title: "Museum",
    version,
    starts_at: "2026-10-01T01:30:00Z",
    ends_at: "2026-10-01T02:30:00Z",
    new_starts_at: "2026-10-01T02:00:00Z",
    new_ends_at: "2026-10-01T03:00:00Z",
  });
  const refuse = (schedule_conflicts, no_room = null) =>
    new ApiError(409, "Overlaps", { schedule_conflicts, no_room });
  let replies;
  const bodies = [];
  const keys = [];
  response = (path, init) => {
    bodies.push(JSON.parse(init.body));
    keys.push(init.headers["Idempotency-Key"]);
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return reply;
  };
  const begin = async (list) => {
    replies = list;
    bodies.length = keys.length = 0;
    const saving = current().save(activity, undefined, "key");
    await settle();
    return saving;
  };
  // Not awaited through begin: the save stays open until someone decides.
  const start = (list) => {
    const result = begin(list);
    return { result, ready: settle().then(settle) };
  };

  // Keep editing: nothing more is sent and no error shows.
  let save = start([refuse([move()])]);
  await save.ready;
  assert.equal(current().conflict.moves[0].title, "Museum");
  assert.equal(current().pending, true, "The form stays locked while asking");
  current().conflict.decide(false);
  assert.equal(await save.result, null);
  assert.equal(bodies.length, 1);
  assert.equal(current().conflict, null);
  assert.equal(current().error, null);
  assert.equal(current().pending, false);

  // Confirm, with the list changing and the connection dropping on the way.
  save = start([
    refuse([move()]),
    refuse([move(3)]),
    new Error("offline"),
    activity,
  ]);
  await save.ready;
  assert.equal(current().conflict.changed, false);
  current().conflict.decide(true);
  await settle();
  assert.equal(current().conflict.changed, true, "A new list says so");
  current().conflict.decide(true);
  await settle();
  assert.equal(current().conflict.error.message, "offline");
  assert.equal(current().conflict.moves[0].version, 3, "The list stays");
  current().conflict.decide(true);
  const saved = await save.result;
  assert.deepEqual(
    bodies.map((body) => body.move_activities?.[0].version),
    [undefined, 2, 3, 3],
  );
  assert.equal(
    bodies[3].move_activities[0].starts_at,
    "2026-10-01T02:00:00Z",
    "The proposed time is sent back",
  );
  assert.deepEqual(keys, ["key", "key", "key", "key"]);
  assert.equal(saved.moved[0].id, 5, "Undo learns what else moved");
  assert.equal(current().conflict, null);

  // The overlap went away by itself: save without asking again.
  save = start([refuse([]), activity]);
  await save.ready;
  assert.equal((await save.result).id, 1);
  assert.equal(bodies[1].move_activities, undefined);

  // Undo names its own moves, so a refusal never saves just part of it.
  replies = [refuse([])];
  await assert.rejects(
    current().save(
      {
        ...activity,
        move_activities: [{ id: 5, version: 3, starts_at: activity.starts_at }],
      },
      1,
    ),
    /Overlaps/,
  );
  assert.equal(replies.length, 0);

  // Any other refusal closes the question and shows its own error.
  save = start([refuse([move()]), new ApiError(400, "Outside the trip")]);
  await save.ready;
  current().conflict.decide(true);
  await assert.rejects(save.result, /Outside the trip/);
  assert.equal(current().conflict, null);
  successToasts.length = 0;

  const { ScheduleConflictDialog } = load(
    "src/components/features/itinerary/dialogs/schedule-conflict-dialog.tsx",
    {
      "@/components/ui/alert-dialog": Object.fromEntries(
        ["", "Cancel", "Content", "Description", "Footer", "Header", "Title"]
          .map((part) => [
            `AlertDialog${part}`,
            ({ children }) => React.createElement("div", null, children),
          ])
          .concat([["AlertDialogAction", "button"]]),
      ),
      "@/components/shared/trip-states": { TripError: () => "Failed" },
    },
  );
  const dialog = (conflict) =>
    renderToStaticMarkup(
      React.createElement(ScheduleConflictDialog, {
        zone: "Asia/Manila",
        api: {
          conflict: {
            moves: [move()],
            noRoom: null,
            saving: false,
            changed: false,
            error: null,
            decide: () => {},
            ...conflict,
          },
        },
      }),
    );
  const asking = dialog();
  assert.match(
    asking,
    /Schedule conflict<[^]*This activity will move later[^]*Museum/,
  );
  assert.match(asking, /9:30.AM – 10:30.AM/);
  assert.match(asking, /10:00.AM – 11:00.AM/);
  assert.match(asking, /Move 1 and save/);
  const pushed = { ...move(), id: 6, title: "Coffee" };
  pushed.starts_at = "2026-10-01T02:30:00Z";
  pushed.ends_at = "2026-10-01T03:30:00Z";
  assert.match(
    dialog({ moves: [move(), pushed] }),
    /Museum<[^]*Coffee[^]*Move 2 and save/,
    "Activities that are only pushed along are listed too",
  );
  const full = dialog({ moves: [], noRoom: move() });
  assert.match(full, /Museum has no room that day/);
  assert.doesNotMatch(full, /and save/, "No room leaves only the way back");
  calls = [];
  console.log("Schedule conflicts ask first, then move and save together.");
}
const denied = [];
const api = itinerary.useItineraryApi(7, (error) => denied.push(error.status));
const signal = new AbortController().signal;
response = [activity];
await api.list(10, signal);
assert.equal(calls[0][0], "/api/v1/trips/7/activities?limit=10&offset=10");
assert.equal(calls[0][1].signal, signal);
calls = [];
response = (path) =>
  path.includes("offset=0")
    ? Array.from({ length: 100 }, () => activity)
    : [activity];
assert.equal(
  (await api.listRange("2026-10-01T00:00:00Z", "2026-10-04T00:00:00Z", signal))
    .length,
  101,
);
assert.equal(
  calls.length,
  2,
  "The board must load every page in its date window",
);
assert.match(calls[0][0], /start_from=2026-10-01T00%3A00%3A00Z/);
assert.match(calls[1][0], /offset=100/);
assert.equal(calls[1][1].signal, signal);
calls = [];
const conflictPage = Array.from({ length: 10 }, (_, index) => ({
  activity_ids: [index + 1, index + 2],
  overlap_starts_at: activity.starts_at,
  overlap_ends_at: activity.ends_at,
}));
const lastConflict = { ...conflictPage[0], activity_ids: [11, 12] };
response = (path) =>
  path.includes("offset=0") ? conflictPage : [lastConflict];
assert.deepEqual(
  Array.from(await api.conflicts(signal)),
  [...conflictPage, lastConflict],
  "Conflicts must include every page in order",
);
assert.deepEqual(
  calls.map(([path]) => path),
  [
    "/api/v1/trips/7/activities/conflicts?limit=10&offset=0",
    "/api/v1/trips/7/activities/conflicts?limit=10&offset=10",
  ],
);
assert.ok(
  calls.every(([, init]) => init.signal === signal),
  "Every conflict request keeps the query's cancellation signal",
);
for (const { firstPage, requestCount } of [
  { firstPage: [], requestCount: 1 },
  { firstPage: conflictPage, requestCount: 2 },
]) {
  calls = [];
  response = (path) => (path.includes("offset=0") ? firstPage : []);
  assert.deepEqual(Array.from(await api.conflicts(signal)), firstPage);
  assert.equal(
    calls.length,
    requestCount,
    "An empty page ends conflict loading, including after a full page",
  );
}
calls = [];
const conflictFailure = new ApiError(503, "Conflicts unavailable");
response = (path) => {
  if (path.includes("offset=0")) return conflictPage;
  throw conflictFailure;
};
await assert.rejects(
  api.conflicts(signal),
  (error) => error === conflictFailure,
  "A later page failure must reject rather than return partial conflicts",
);
assert.equal(calls.length, 2);
response = (path) => (path.includes("offset=0") ? conflictPage : undefined);
await assert.rejects(
  api.conflicts(signal),
  (error) => error.status === 500,
  "Missing page data must not look like a complete result",
);
calls = [];
const conflictController = new AbortController();
response = (path, init) => {
  init.signal.throwIfAborted();
  if (path.includes("offset=0")) conflictController.abort();
  return conflictPage;
};
await assert.rejects(api.conflicts(conflictController.signal), {
  name: "AbortError",
});
assert.equal(
  calls.length,
  2,
  "Cancellation stops loading without returning partial conflicts",
);
assert.ok(calls.every(([, init]) => init.signal === conflictController.signal));
calls = [];
response = activity;
await api.get(1);
assert.equal(calls[0][0], "/api/v1/trips/7/activities/1");
for (const id of [undefined, 1]) {
  calls = [];
  const saved = await api.save(activity, id);
  assert.equal(saved.id, 1);
  assert.deepEqual(
    successToasts.splice(0),
    [id === undefined ? "Activity created." : "Activity updated."],
    "Each completed activity save emits one success toast",
  );
  assert.equal(calls[0][1].method, id === undefined ? "POST" : "PUT");
  const payload = JSON.parse(calls[0][1].body);
  assert.equal(payload.title, "Breakfast");
  assert.equal(payload.category, "Eating");
  assert.deepEqual(payload.checklist, activity.checklist);
  assert.equal(payload.created_by_user_id, undefined);
  assert.equal(payload.id, undefined);
  assert.equal(payload.version, 3, "A save names the version it was based on");
  assert.equal(calls[0][1].headers["Content-Type"], "application/json");
  assert.ok(
    calls.some(
      (call) =>
        call[0] === "setQueryData" &&
        JSON.stringify(call[1]) === '["trip",7,"activity",1]',
    ),
  );
  assert.deepEqual(
    calls
      .filter((call) => call[0] === "invalidateQueries")
      .map((call) => JSON.stringify(call[1].queryKey))
      .sort(),
    [
      "activities",
      "conflicts",
      "ledger",
      "expense-status",
      "personal-expenses",
      "prep",
    ]
      .map((section) => JSON.stringify(["trip", 7, section]))
      .sort(),
    "Saving without expense_changes refreshes linked finance and Prep data",
  );
}
calls = [];
response = undefined;
assert.equal(await api.remove(1), true);
assert.deepEqual(successToasts.splice(0), ["Activity deleted."]);
assert.equal(calls[0][1].method, "DELETE");
assert.deepEqual(
  calls
    .filter((call) => call[0] === "invalidateQueries")
    .map((call) => JSON.stringify(call[1].queryKey))
    .sort(),
  [
    "activities",
    "conflicts",
    "ledger",
    "expense-status",
    "personal-expenses",
    "prep",
  ]
    .map((section) => JSON.stringify(["trip", 7, section]))
    .sort(),
  "Deleting an activity refreshes its detached financial records and Prep tasks",
);
assert.ok(
  calls.some(
    (call) =>
      call[0] === "removeQueries" &&
      JSON.stringify(call[1].queryKey) === '["trip",7,"activity",1]',
  ),
);
failure = new ApiError(403, "Forbidden");
await assert.rejects(api.save(activity, 1), (error) => error.status === 403);
assert.deepEqual(denied, [403]);
calls = [];
failure = new ApiError(404, "Not found");
await assert.rejects(api.remove(1), (error) =>
  error.message.includes("activity is unavailable"),
);
assert.deepEqual(
  denied,
  [403],
  "Individual activity 404 must not hide the trip",
);
assert.equal(calls.filter((call) => call[0] === "invalidateQueries").length, 2);
calls = [];
failure = new ApiError(
  409,
  "conflict: this activity changed; reload the latest activity before saving",
);
await assert.rejects(api.save(activity, 1), (error) =>
  error.message.includes("latest version is loaded"),
);
assert.deepEqual(
  calls
    .filter((call) => call[0] === "invalidateQueries")
    .map((call) => JSON.stringify(call[1].queryKey))
    .sort(),
  [
    '["trip",7,"activities"]',
    '["trip",7,"activity",1]',
    '["trip",7,"conflicts"]',
  ],
  "A stale activity save reloads the latest activity",
);
assert.deepEqual(denied, [403], "A stale save must not hide the trip");
calls = [];
failure = new ApiError(409, "Reworded conflict");
await assert.rejects(api.save(activity, 1), /Reworded conflict/);
assert.ok(
  calls.some(
    (call) =>
      call[0] === "invalidateQueries" &&
      JSON.stringify(call[1].queryKey) === '["trip",7,"activity",1]',
  ),
  "Any conflict on an update reloads the latest activity",
);
failure = new ApiError(400, "activity local dates must fall within trip dates");
await assert.rejects(api.save(activity), /activity local dates/);
failure = undefined;
let finish;
assert.equal(
  successToasts.length,
  0,
  "Failed activity saves and deletes do not emit success toasts",
);
response = new Promise((resolve) => {
  finish = resolve;
});
calls = [];
const first = api.save(activity);
await api.save(activity);
assert.equal(
  calls.length,
  1,
  "Duplicate submissions must be blocked before rerender",
);
finish(activity);
await first;
assert.deepEqual(
  successToasts.splice(0),
  ["Activity created."],
  "Duplicate submissions do not duplicate success toasts",
);

const wrap = (tag) =>
  function Primitive({ children }) {
    return React.createElement(tag, null, children);
  };
const primitiveMocks = {
  "@/components/ui/button": {
    Button: wrap("button"),
    buttonVariants: () => "button",
  },
  "@/components/ui/card": Object.fromEntries(
    ["Card", "CardContent", "CardHeader", "CardTitle"].map((key) => [
      key,
      wrap("div"),
    ]),
  ),
  "@/components/ui/alert-dialog": {},
  "@/components/shared/trip-dialog": {
    TripDialog: ({ children, open }) =>
      open === false ? null : React.createElement("section", null, children),
  },
  "@/components/features/itinerary/activity-form/activity-form": {},
  "@/components/shared/trip-states": {
    TripError: () => React.createElement("p", null, "Error"),
  },
};
let activityFormState = null,
  activityHookIndex = 0,
  overlapQuery;
const formModule = load(
  "src/components/features/itinerary/activity-form/activity-form.tsx",
  {
    "@/components/features/expenses/activity-expense-drafts": {
      ActivityExpenseDrafts: () => null,
    },
    ...primitiveMocks,
    "@/lib/api": apiMock,
    "@/lib/itinerary": itinerary,
    "@tanstack/react-query": {
      useQuery: (options) => {
        overlapQuery = options;
        return { data: [], isPending: false, isError: false };
      },
    },
    react: {
      useId: () => "activity",
      useEffect: () => {},
      useRef: (value) => {
        if (!activityFormState) return { current: value };
        const index = activityHookIndex++;
        return (activityFormState[index] ??= { current: value });
      },
      useState: (initial) => {
        if (!activityFormState)
          return [
            typeof initial === "function" ? initial() : initial,
            () => {},
          ];
        const index = activityHookIndex++;
        if (!(index in activityFormState))
          activityFormState[index] =
            typeof initial === "function" ? initial() : initial;
        return [
          activityFormState[index],
          (value) => {
            activityFormState[index] =
              typeof value === "function"
                ? value(activityFormState[index])
                : value;
          },
        ];
      },
    },
    "@/lib/activity-time": time,
    "@/components/shared/date-time-field": {
      DateTimeField: ({ draft }) =>
        React.createElement("input", { value: draft.value, readOnly: true }),
    },
    "@/components/ui/alert": {
      Alert: wrap("div"),
      AlertDescription: wrap("p"),
    },
    "@/components/ui/input": {
      Input: (props) => React.createElement("input", props),
    },
    "@/components/ui/label": { Label: wrap("label") },
    "@/components/ui/select": Object.fromEntries(
      [
        "Select",
        "SelectContent",
        "SelectItem",
        "SelectTrigger",
        "SelectValue",
      ].map((key) => [key, wrap("div")]),
    ),
  },
);
let tripFormState = null,
  tripFormHookIndex = 0;
let confirmAnswer = true;
const tripFormModule = load(
  "src/components/features/trips/trip-form.tsx",
  {
    ...primitiveMocks,
    "@/lib/api": apiMock,
    "@/lib/activity-time": time,
    "@/lib/trips": trips,
    "@/components/features/trips/trip-range-fields": {
      TripRangeFields: () => null,
    },
    "@/components/ui/switch": { Switch: wrap("button") },
    "@/components/ui/input": {
      Input: (props) => React.createElement("input", props),
    },
    react: {
      useRef: (value) => ({ current: value }),
      useState: (value) => {
        const initial = typeof value === "function" ? value() : value;
        if (!tripFormState) return [initial, () => {}];
        const index = tripFormHookIndex++;
        if (!(index in tripFormState)) tripFormState[index] = initial;
        return [
          tripFormState[index],
          (next) => {
            tripFormState[index] =
              typeof next === "function" ? next(tripFormState[index]) : next;
          },
        ];
      },
    },
    "@/components/shared/date-time-field": { DateTimeField: () => null },
    "@/components/ui/alert": {
      Alert: wrap("div"),
      AlertDescription: wrap("p"),
    },
    "@/components/ui/label": { Label: wrap("label") },
  },
  { window: { confirm: () => confirmAnswer } },
);
let submittedTrip;
const dateOnlyForm = tripFormModule.TripForm({
  initialValue: { ...datesOnly, destination: "Cebu", time_zone: "Asia/Manila" },
  onSubmit: (input) => {
    submittedTrip = input;
  },
  pending: false,
  submitLabel: "Save changes",
});
assert.match(
  renderToStaticMarkup(dateOnlyForm),
  /id="trip-name"[^>]*required/,
  "Settings open with the trip name ready to edit",
);
dateOnlyForm.props.onSubmit({ preventDefault() {} });
assert.equal(submittedTrip.start_date, datesOnly.start_date);
assert.equal(
  submittedTrip.ends_at,
  null,
  "Date-only form does not invent exact times",
);
const exactTripForm = tripFormModule.TripForm({
  initialValue: {
    ...datesOnly,
    ...tripDraft,
    destination: "Cebu",
    time_zone: "Asia/Manila",
  },
  onSubmit: (input) => {
    submittedTrip = input;
  },
  pending: false,
  submitLabel: "Save changes",
});
exactTripForm.props.onSubmit({ preventDefault() {} });
assert.equal(
  submittedTrip.ends_at,
  tripDraft.ends_at,
  "Editing an exact-time trip preserves timestamp precision",
);
{
  // Trip settings with state that survives between renders.
  const settings = (value) => {
    tripFormState = [];
    submittedTrip = undefined;
    const form = () => {
      tripFormHookIndex = 0;
      return nodes(
        tripFormModule.TripForm({
          initialValue: {
            ...datesOnly,
            destination: "Cebu",
            time_zone: "Asia/Manila",
            ...value,
          },
          onSubmit: (input) => {
            submittedTrip = input;
          },
          pending: false,
          submitLabel: "Save changes",
        }),
      );
    };
    const find = (predicate) => form().find((node) => predicate(node.props));
    return {
      toggle: () => find((props) => props.id === "trip-exact-times")?.props,
      times: () => find((props) => props.setTimes)?.props,
      name: () => find((props) => props.id === "trip-name")?.props,
      choose: (place) => {
        response = () => place;
        return find((props) => props.choose).props.choose({});
      },
      destination: () => find((props) => props.choose).props.destination,
      save: () => form()[0].props.onSubmit({ preventDefault() {} }),
    };
  };
  const previousResponse = response;
  const draft = (start, end) => ({
    start: { value: `${datesOnly.start_date}T${start}`, occurrence: "" },
    end: { value: `${datesOnly.end_date}T${end}`, occurrence: "" },
  });

  let edit = settings();
  assert.equal(edit.times(), undefined, "Date-only trips start with times off");
  edit.toggle().onCheckedChange(true);
  assert.ok(edit.times(), "Turning times on shows both fields");
  edit.times().setTimes(draft("10:00", ""));
  edit.save();
  assert.equal(submittedTrip, undefined, "Both times are needed");
  edit.times().setTimes(draft("10:00", "18:00"));
  edit.save();
  assert.ok(submittedTrip.starts_at && submittedTrip.ends_at);

  edit = settings(tripDraft);
  assert.ok(edit.times(), "Saved times show their fields");
  edit.toggle().onCheckedChange(false);
  assert.equal(edit.times(), undefined);
  edit.save();
  assert.equal(submittedTrip.starts_at, null);
  assert.equal(submittedTrip.ends_at, null);

  edit = settings(tripDraft);
  const tokyo = {
    id: 12,
    name: "Tokyo",
    kind: "city",
    time_zone: "Asia/Tokyo",
  };
  confirmAnswer = false;
  await edit.choose(tokyo);
  assert.equal(edit.destination().name, "Cebu", "Declining keeps the trip");
  assert.ok(
    edit.times().times.start.value.slice(11),
    "Declining keeps the times",
  );
  confirmAnswer = true;
  await edit.choose(tokyo);
  assert.equal(edit.destination().name, "Tokyo");
  assert.equal(
    edit.times().times.start.value.slice(11),
    "",
    "Cleared times open for new ones",
  );
  edit.save();
  assert.equal(submittedTrip, undefined, "Cleared times block the save");
  response = previousResponse;
  tripFormState = null;
}
const creationDates = (end) => ({
  start: { value: "2026-11-12T", occurrence: "" },
  end: { value: `${end}T`, occurrence: "" },
});
const createFromDraft = (name, dates, destinationName = "El Nido") => {
  tripFormHookIndex = 0;
  tripFormState = [
    name,
    { id: 9, name: destinationName, time_zone: "Asia/Manila" },
    dates,
  ];
  submittedTrip = undefined;
  tripFormModule
    .TripForm({
      creating: true,
      onSubmit: (input) => {
        submittedTrip = input;
      },
      pending: false,
      submitLabel: "Create trip",
    })
    .props.onSubmit({ preventDefault() {} });
  tripFormState = null;
  return submittedTrip;
};
assert.equal(
  createFromDraft("", creationDates("2026-11-12")).name,
  "Trip to El Nido",
);
assert.equal(
  createFromDraft("Island weekend", creationDates("2026-11-16")).name,
  "Island weekend",
);
const destinationAtNameLimit = "é".repeat(192);
assert.equal(
  createFromDraft("", creationDates("2026-11-12"), destinationAtNameLimit).name,
  `Trip to ${destinationAtNameLimit}`,
  "A 200-character suggestion fits the API name limit",
);
assert.equal(
  createFromDraft("", creationDates("2026-11-12"), `${destinationAtNameLimit}a`)
    .name,
  "My trip",
  "A 201-character suggestion falls back to the default name",
);
assert.equal(
  createFromDraft("", creationDates("2026-11-10")),
  undefined,
  "A reversed range cannot be submitted",
);

const { TripRangeFields } = load(
  "src/components/features/trips/trip-range-fields.tsx",
  {
    ...primitiveMocks,
    "@/components/ui/calendar": { Calendar: () => null },
    "@/components/ui/popover": {
      Popover: wrap("div"),
      PopoverTrigger: wrap("div"),
      PopoverContent: wrap("div"),
    },
    "@/lib/trips": trips,
    react: {
      useRef: () => ({ current: null }),
      useState(initial) {
        const index = rangeHookIndex++;
        if (!(index in rangeState)) rangeState[index] = initial;
        return [rangeState[index], (value) => (rangeState[index] = value)];
      },
    },
  },
  { window: { matchMedia: () => ({ matches: true }) } },
);
let rangeHookIndex;
const rangeState = [];
let dates = { start: "2026-11-12", end: "2026-11-17" };
let rangeLength;
const rangeControl = (predicate) => {
  rangeHookIndex = 0;
  return nodes(
    TripRangeFields({
      dates,
      onChange: (next) => (dates = next),
      length: rangeLength,
    }),
  ).find((node) => predicate(node.props)).props;
};
const openRange = () =>
  rangeControl(
    (props) => props.render?.props.id === "trip-range",
  ).render.props.onClick({
    currentTarget: { focus() {} },
  });
const chooseEnd = (field) =>
  rangeControl(
    (props) =>
      "aria-pressed" in props && props.children[0].props.children === field,
  ).onClick();
const pickDay = (day, month = 10, year = 2026) =>
  rangeControl((props) => props.mode === "range").onDayClick(
    new Date(year, month, day),
  );
const done = () => rangeControl((props) => props.children === "Done");
const shownMonth = () =>
  rangeControl((props) => props.mode === "range").month.getTime();
openRange();
assert.equal(shownMonth(), new Date(2026, 10, 12).getTime(), "Opens on Start");
pickDay(13);
assert.equal(done().disabled, false);
done().onClick();
assert.equal(dates.start, "2026-11-13");
assert.equal(dates.end, "2026-11-17", "Editing Start preserves End");
openRange();
chooseEnd("End");
pickDay(10);
assert.equal(done().disabled, true, "Done blocks a reversed range");
pickDay(13);
assert.equal(done().disabled, false, "A same-day range is valid");
done().onClick();
assert.equal(dates.start, "2026-11-13");
assert.equal(dates.end, "2026-11-13");
openRange();
pickDay(20);
assert.equal(done().disabled, true, "A Start past End clears End");
pickDay(22);
done().onClick();
assert.equal(dates.start, "2026-11-20");
assert.equal(dates.end, "2026-11-22");
dates = { start: "", end: "" };
openRange();
pickDay(12);
assert.equal(done().disabled, true, "A new range needs an explicit End");
pickDay(12);
assert.equal(done().disabled, false);
done().onClick();
assert.equal(dates.start, "2026-11-12");
assert.equal(dates.end, "2026-11-12");
dates = { start: "2026-11-30", end: "2027-01-02" };
openRange();
chooseEnd("End");
assert.equal(
  shownMonth(),
  new Date(2026, 11, 2).getTime(),
  "End shows its month as the second of two, even after a year boundary",
);
done().onClick();
// A fixed length: Start sets the last day, End sets the first.
rangeLength = 5;
dates = { start: "2026-11-02", end: "2026-11-06" };
openRange();
pickDay(10);
done().onClick();
assert.deepEqual({ ...dates }, { start: "2026-11-10", end: "2026-11-14" });
openRange();
chooseEnd("End");
pickDay(20);
done().onClick();
assert.deepEqual(
  { ...dates },
  { start: "2026-11-16", end: "2026-11-20" },
  "A day picked from End is the last day",
);
rangeLength = undefined;

let submitted;
const form = formModule.ActivityForm({
  initialValue: { ...activity, starts_at: precise },
  tripID: 7,
  tripStart: "2026-10-01",
  tripEnd: "2026-10-03",
  tripStartsAt: null,
  tripEndsAt: null,
  tripZone: "Asia/Manila",
  onSubmit: (input) => {
    submitted = input;
  },
  onCancel: () => {},
  pending: false,
});
const formHtml = renderToStaticMarkup(form);
assert.match(formHtml, /value="2026-10-01T09:23:45\.123456"/);
assert.doesNotMatch(formHtml, /Activity time zone/);
assert.match(formHtml, /Activity name/);
assert.match(formHtml, /e.g. Dinner at the waterfront/);
assert.match(formHtml, /Save activity/);
const newFormHtml = renderToStaticMarkup(
  formModule.ActivityForm({
    tripID: 7,
    initialDate: "2026-10-02",
    tripStart: "2026-10-01",
    tripEnd: "2026-10-03",
    tripStartsAt: null,
    tripEndsAt: null,
    tripZone: "Asia/Manila",
    onSubmit: () => {},
    onCancel: () => {},
    pending: false,
  }),
);
assert.match(newFormHtml, /value="2026-10-02T"/);
assert.match(newFormHtml, /1 hour/);
{
  const { shift } = load("src/components/shared/time-wheel.tsx");
  assert.equal(shift(9, 0, "hour", 1), "10:00");
  assert.equal(shift(11, 30, "hour", 1), "00:30", "Hours wrap within AM");
  assert.equal(shift(23, 0, "hour", 1), "12:00", "Hours wrap within PM");
  assert.equal(shift(9, 55, "minute", 1), "09:00", "Minutes do not carry");
  assert.equal(shift(9, 7, "minute", -1), "09:02");
  assert.equal(shift(9, 0, "period", 1), "21:00");
  assert.equal(shift(21, 0, "period", 1), "09:00");
}
const optionalProps = {
  tripID: 7,
  initialDate: "2026-10-02",
  tripStart: "2026-10-01",
  tripEnd: "2026-10-03",
  tripStartsAt: null,
  tripEndsAt: null,
  tripZone: "Asia/Manila",
  onSubmit() {},
  onCancel() {},
  pending: false,
};
const newActivityForm = nodes(formModule.ActivityForm(optionalProps));
assert.equal(
  newActivityForm.some((node) => node.type === "details"),
  false,
  "When is not collapsible",
);
assert.deepEqual(
  newActivityForm.filter((node) => node.type === "h3"),
  [],
  "Empty optional sections show no headings",
);
assert.deepEqual(
  newActivityForm
    .filter(
      (node) =>
        node.type === "input" && node.props.name === "activity-category",
    )
    .map((node) => [node.props.value, node.props.checked]),
  [
    ["Rest", false],
    ["Eating", false],
    ["Travel", false],
    ["Activity", true],
    ["custom", false],
  ],
  "Category chips default to Activity",
);
assert.ok(
  newActivityForm.some((node) => node.type?.name === "ActivityExpenseDrafts"),
  "The Expenses card stays on new activities",
);
const collapsedHtml = renderToStaticMarkup(
  formModule.ActivityForm({
    ...optionalProps,
    initialStartsAt: "2026-10-02T07:00:00Z",
  }),
);
assert.deepEqual(
  newActivityForm
    .filter((node) => node.props.variant === "secondary")
    .map((node) => node.props["aria-label"]),
  ["Add place", "Add notes", "Add prep task"],
  "Optional sections start as Add more pills",
);
assert.match(collapsedHtml, /Add more/);
for (const input of [/Search for a place/, /Activity notes/, /To-do item 1/]) {
  assert.doesNotMatch(collapsedHtml, input, "Optional inputs start hidden");
}
activityFormState = [];
activityHookIndex = 0;
nodes(formModule.ActivityForm(optionalProps))
  .find((node) => node.props["aria-label"] === "Add place")
  .props.onClick();
activityHookIndex = 0;
const placeOpened = nodes(formModule.ActivityForm(optionalProps));

// Search messages are written for the user, and TripError only shows ApiError text.
const StubTripError =
  primitiveMocks["@/components/shared/trip-states"].TripError;
const placeForm = () => {
  activityHookIndex = 0;
  return nodes(formModule.ActivityForm(optionalProps));
};
const placeError = () =>
  placeForm().find((node) => node.type === StubTripError)?.props.error;
const searchPlaces = () =>
  placeForm()
    .find((node) => ["Search", "Loading…"].includes(node.props.children))
    .props.onClick();
const typePlace = (value) =>
  placeForm()
    .find((node) => node.props.id === "activity-place-search")
    .props.onChange({ target: { value } });
typePlace("a");
searchPlaces();
assert.ok(placeError() instanceof ApiError);
assert.match(placeError().message, /at least 2 characters/);
typePlace("x".repeat(201));
searchPlaces();
assert.ok(placeError() instanceof ApiError);
assert.match(placeError().message, /shorter place name/);
// A repeat click during a search is not a validation failure.
const placeResponse = response;
let finishPlaceSearch;
response = () => new Promise((resolve) => (finishPlaceSearch = resolve));
typePlace("Cebu");
searchPlaces();
assert.equal(placeError(), undefined);
searchPlaces();
assert.equal(
  placeError(),
  undefined,
  "Searching twice must not blame the term",
);
finishPlaceSearch([]);
await new Promise((resolve) => setTimeout(resolve));
response = placeResponse;
activityFormState = null;

tripFormState = [];
let creatingDestination = false;
const destinationForm = () => {
  tripFormHookIndex = 0;
  return nodes(
    tripFormModule.TripForm({
      creating: creatingDestination,
      onSubmit() {},
      pending: false,
      submitLabel: "Create trip",
    }),
  );
};
const destinationError = () =>
  destinationForm().find((node) => node.type === StubTripError)?.props.error;
const searchDestinations = () =>
  destinationForm()
    .find((node) => node.props.children === "Search")
    .props.onClick();
const typeDestination = (value) =>
  destinationForm()
    .find((node) => node.props.id === "trip-destination-search")
    .props.onChange({ target: { value } });
typeDestination("a");
searchDestinations();
assert.ok(destinationError() instanceof ApiError);
assert.match(destinationError().message, /at least 2 characters/);
const destinationResponse = response;
response = () => [{ provider_place_id: "no-kind" }];
typeDestination("Cebu");
searchDestinations();
await new Promise((resolve) => setTimeout(resolve));
assert.ok(destinationError() instanceof ApiError);
assert.match(destinationError().message, /search is unavailable/);
creatingDestination = true;
tripFormState = [];
response = () => [];
calls = [];
typeDestination("Cebu");
const destinationInput = destinationForm().find(
  (node) => node.props.id === "trip-destination-search",
).props;
assert.equal(calls.length, 0, "Typing alone does not search for a destination");
const pressSearchEnter = (isComposing) =>
  destinationInput.onKeyDown({
    key: "Enter",
    nativeEvent: { isComposing },
    preventDefault() {},
  });
pressSearchEnter(true);
assert.equal(calls.length, 0, "Enter during text composition does not search");
pressSearchEnter(false);
assert.equal(calls.length, 1);
assert.equal(calls[0][0], "/api/v1/places/search?scope=destination&q=Cebu");
await new Promise((resolve) => setTimeout(resolve));
assert.ok(
  destinationForm().some((node) =>
    [node.props.children]
      .flat()
      .join("")
      .startsWith("No place matches “Cebu”. Check the spelling"),
  ),
);
typeDestination("Tokyo");
assert.equal(calls.length, 1);
searchDestinations();
assert.equal(calls.length, 2);
assert.equal(calls[1][0], "/api/v1/places/search?scope=destination&q=Tokyo");
await new Promise((resolve) => setTimeout(resolve));
response = destinationResponse;
for (const creating of [false, true]) {
  creatingDestination = creating;
  tripFormState = [
    "Island trip",
    {
      id: 9,
      name: "El Nido",
      address: "Palawan, Philippines",
      time_zone: "Asia/Manila",
    },
  ];
  const selectedDestination = destinationForm();
  assert.ok(
    selectedDestination.some(
      (node) => node.props.children === "Palawan, Philippines · Manila time",
    ),
    "Selected destinations show their address and readable time zone",
  );
  assert.ok(
    !selectedDestination.some(
      (node) => node.props.id === "trip-destination-search",
    ),
    "Search stays hidden until Change is selected",
  );
  selectedDestination
    .find((node) => node.props.children === "Change")
    .props.onClick();
  typeDestination("Tokyo");
  destinationForm()
    .find((node) => node.props.children === "Keep current destination")
    .props.onClick();
  assert.ok(
    destinationForm().some((node) => node.props.children === "El Nido"),
    "Canceling a change preserves the selected destination",
  );
  assert.ok(
    !destinationForm().some(
      (node) => node.props.id === "trip-destination-search",
    ),
  );
  destinationForm()
    .find((node) => node.props.children === "Change")
    .props.onClick();
  response = () => ({
    id: 10,
    name: "Siargao",
    address: "Surigao del Norte, Philippines",
    kind: "region",
    time_zone: "Asia/Manila",
  });
  await destinationForm()
    .find((node) => typeof node.props.choose === "function")
    .props.choose({ provider_place_id: "siargao" });
  assert.ok(
    destinationForm().some((node) => node.props.children === "Siargao"),
    "Choosing a replacement island returns to the destination card",
  );
  assert.ok(
    !destinationForm().some(
      (node) => node.props.id === "trip-destination-search",
    ),
  );
}
response = destinationResponse;
tripFormState = null;
console.log("Place and destination searches show their own messages.");
assert.deepEqual(
  placeOpened
    .filter((node) => node.type === "h3")
    .map((node) => node.props.children),
  ["Place"],
  "A pill opens only its own section",
);
assert.equal(
  placeOpened.some((node) => node.props["aria-label"] === "Add place"),
  false,
  "An opened section's pill goes away",
);
assert.deepEqual(
  newActivityForm
    .filter((node) => node.props.className?.includes("after:content-['*']"))
    .map((node) => node.props.children),
  ["Activity name", "Duration"],
  "Required fields are marked",
);
assert.equal(
  newActivityForm.find((node) => node.props.label === "Start").props.required,
  true,
  "Start time is marked required",
);
assert.match(
  collapsedHtml,
  /Friday, October 2/,
  "A new activity names its fixed day",
);
assert.match(
  collapsedHtml,
  /Ends [^<]* · Asia\/Manila/,
  "One line gives the end time and trip zone",
);
assert.ok(
  collapsedHtml.search(/readonly/i) <
    collapsedHtml.search(/Ends [^<]* · Asia\/Manila/) &&
    collapsedHtml.search(/Ends [^<]* · Asia\/Manila/) <
      collapsedHtml.search(/Duration/),
  "A new activity shows its end time under Start time, before Duration",
);
assert.equal(
  newActivityForm.some((node) => node.props.children === "Cancel"),
  false,
  "Add activity has one action; Back to itinerary is the way out",
);
assert.doesNotMatch(newFormHtml, />60</);
assert.match(newFormHtml, /Save activity/);
form.props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted.starts_at,
  precise,
  "Title-only edits must preserve precision despite the native input display",
);
assert.equal(
  submitted.ends_at,
  activity.ends_at,
  "Unchanged custom durations preserve the exact saved end",
);

const durationProps = {
  tripID: 7,
  initialDate: "2026-10-01",
  initialStartsAt: "2026-10-01T15:30:00Z",
  tripStart: "2026-10-01",
  tripEnd: "2026-10-04",
  tripStartsAt: null,
  tripEndsAt: null,
  tripZone: "Asia/Manila",
  onSubmit: (input) => {
    submitted = input;
  },
  onCancel() {},
  pending: false,
};
function durationForm(props = durationProps) {
  activityHookIndex = 0;
  return formModule.ActivityForm(props);
}
function chooseCustom(props = durationProps) {
  durationSelect(props).props.onValueChange("custom");
}
const durationSelect = (props = durationProps) =>
  nodes(durationForm(props)).find(
    (node) =>
      node.props.onValueChange &&
      nodes(node).some((child) => child.props.id === "activity-duration"),
  );
function enterHours(value, props = durationProps) {
  nodes(durationForm(props))
    .find((node) => node.props.type === "number")
    .props.onChange({ target: { value } });
}
activityFormState = [];
chooseCustom();
assert.equal(
  nodes(durationForm()).some((node) => node.props.label === "End"),
  false,
  "Custom duration replaces the end date/time fields",
);
enterHours("1.5");
durationForm().props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted.ends_at,
  "2026-10-01T17:00:00Z",
  "Fractional hours calculate an overnight end",
);
assert.equal(
  overlapQuery.queryKey[4],
  submitted.ends_at,
  "Overlap checks use the calculated custom end",
);
assert.match(renderToStaticMarkup(durationForm()), /Ends .* on Fri, Oct 2/);
assert.match(
  renderToStaticMarkup(
    durationForm({ ...durationProps, error: new Error("Save failed") }),
  ),
  /value="1.5"/,
  "Failed saves retain the custom hours",
);
for (const value of ["", "0", "-1", "NaN", "Infinity"]) {
  submitted = undefined;
  enterHours(value);
  durationForm().props.onSubmit({ preventDefault() {} });
  assert.equal(submitted, undefined, `Invalid hours ${value} must not submit`);
  assert.equal(overlapQuery.enabled, false);
  const html = renderToStaticMarkup(durationForm());
  assert.match(html, /greater than 0 hours/);
  // Issue #11: min="0" let the browser block -1 with no visible message.
  assert.match(
    html,
    /aria-invalid="true"[^>]*aria-describedby="[^"]*-custom-hours-error"/,
  );
  assert.doesNotMatch(html, /min="0"/);
}
enterHours("100");
durationForm().props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted,
  undefined,
  "Custom durations must stay within the trip dates",
);
assert.match(renderToStaticMarkup(durationForm()), /fit within the trip dates/);
enterHours("49");
assert.match(
  renderToStaticMarkup(durationForm()),
  /Ends .* on Sun, Oct 4/,
  "Multi-day durations show their actual end date",
);
durationSelect().props.onValueChange("30");
durationForm().props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted.ends_at,
  "2026-10-01T16:00:00Z",
  "Switching back to a preset replaces the custom duration",
);
for (const [start, end, date] of [
  ["2026-03-08T06:30:00Z", "2026-03-08T08:00:00Z", "2026-03-08"],
  ["2026-11-01T05:30:00Z", "2026-11-01T07:00:00Z", "2026-11-01"],
]) {
  activityFormState = [];
  const props = {
    ...durationProps,
    initialDate: date,
    initialStartsAt: start,
    tripStart: date,
    tripEnd: date,
    tripZone: "America/New_York",
  };
  chooseCustom(props);
  enterHours("1.5", props);
  durationForm(props).props.onSubmit({ preventDefault() {} });
  assert.equal(
    submitted.ends_at,
    end,
    "Custom hours measure elapsed time across DST changes",
  );
}
activityFormState = null;
console.log(
  "Custom hours, overnight/multi-day ends, validation, presets, failed-save recovery, precision and DST passed.",
);

const checklistForm = (extra = {}) =>
  durationForm({ ...durationProps, ...extra });
const checklistButton = (label) =>
  nodes(checklistForm()).find((node) =>
    React.Children.toArray(node.props.children).includes(label),
  );
const checklistField = (label) =>
  nodes(checklistForm()).find((node) => node.props["aria-label"] === label);
activityFormState = [];
nodes(checklistForm())
  .find(
    (node) =>
      node.props.name === "activity-category" && node.props.value === "custom",
  )
  .props.onChange();
assert.match(renderToStaticMarkup(checklistForm()), /Custom category/);
nodes(checklistForm())
  .find((node) => node.props.id === "activity-custom-category")
  .props.onChange({ target: { value: " Shopping " } });
// Add activity has no To do pill (Figma); the checklist section form adds items.
nodes(checklistForm({ section: "checklist" }))
  .find((node) =>
    React.Children.toArray(node.props.children).includes("Add to-do item"),
  )
  .props.onClick();
checklistField("To-do item 1").props.onChange({
  target: { value: " Buy tickets " },
});
checklistButton("Add to-do item").props.onClick();
checklistField("To-do item 2").props.onChange({
  target: { value: "Visit museum" },
});
checklistForm().props.onSubmit({ preventDefault() {} });
assert.equal(submitted.category, "Shopping");
assert.deepEqual(JSON.parse(JSON.stringify(submitted.checklist)), [
  { text: "Buy tickets", done: false },
  { text: "Visit museum", done: false },
]);
assert.doesNotMatch(
  renderToStaticMarkup(checklistForm()),
  /type="checkbox"|Complete checklist|Sleeping/,
);
assert.match(renderToStaticMarkup(checklistForm()), />To do</);
assert.equal(
  submitted.starts_at,
  durationProps.initialStartsAt,
  "Category changes do not alter start time",
);
assert.match(
  renderToStaticMarkup(checklistForm({ error: new Error("Save failed") })),
  /value=" Buy tickets "/,
  "A failed save retains checklist drafts",
);
checklistField("Remove to-do item 1").props.onClick();
assert.equal(
  checklistField("To-do item 1").props.value,
  "Visit museum",
  "Removing an item retains the following item's draft",
);
for (const text of [" ", "é".repeat(201)]) {
  submitted = undefined;
  checklistField("To-do item 1").props.onChange({ target: { value: text } });
  checklistForm().props.onSubmit({ preventDefault() {} });
  assert.equal(
    submitted,
    undefined,
    "Blank and oversized UTF-8 items cannot save",
  );
}
checklistField("Remove to-do item 1").props.onClick();
checklistForm().props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted.checklist.length,
  0,
  "Removing every item submits an explicit empty list",
);
nodes(checklistForm())
  .find((node) => node.props.id === "activity-custom-category")
  .props.onChange({ target: { value: "é".repeat(101) } });
submitted = undefined;
checklistForm().props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted,
  undefined,
  "Custom categories use the API's 100-character limit",
);
activityFormState = [];
const editChecklistProps = { initialValue: activity };
assert.doesNotMatch(
  renderToStaticMarkup(checklistForm(editChecklistProps)),
  /type="checkbox"/,
);
checklistForm(editChecklistProps).props.onSubmit({ preventDefault() {} });
assert.equal(submitted.category, "Eating");
assert.deepEqual(
  JSON.parse(JSON.stringify(submitted.checklist)),
  activity.checklist,
  "Unchanged form saves preserve category and completion",
);
checklistField("To-do item 1").props.onChange({
  target: { value: "Reserve a different table" },
});
checklistForm(editChecklistProps).props.onSubmit({ preventDefault() {} });
assert.equal(submitted.checklist[0].text, "Reserve a different table");
assert.equal(
  submitted.checklist[0].done,
  true,
  "Renaming preserves hidden historical completion",
);
activityFormState = [];
const sleepingProps = { initialValue: { ...activity, category: "Sleeping" } };
assert.match(
  renderToStaticMarkup(checklistForm(sleepingProps)),
  /Custom category/,
);
checklistForm(sleepingProps).props.onSubmit({ preventDefault() {} });
assert.equal(
  submitted.category,
  "Sleeping",
  "Existing Sleeping activities remain editable as custom categories",
);
assert.deepEqual(Array.from(itinerary.activityCategories), [
  "Rest",
  "Eating",
  "Travel",
  "Activity",
]);
activityFormState = null;
console.log(
  "Custom/legacy categories, plain to-dos, validation, clearing and draft recovery passed.",
);
for (const section of ["details", "place", "notes", "checklist"]) {
  const markup = renderToStaticMarkup(
    formModule.ActivityForm({
      ...optionalProps,
      section,
      initialValue: activity,
    }),
  );
  assert.doesNotMatch(markup, /More activity details|Expenses \(optional\)/);
  assert.equal(markup.includes("Activity name"), section === "details");
  assert.equal(markup.includes("Search for a place"), section === "place");
  assert.equal(markup.includes("Activity notes"), section === "notes");
  assert.equal(markup.includes("Add to-do item"), section === "checklist");
  assert.match(markup, /Cancel/);
}
const emptyChecklistEditor = formModule.ActivityForm({
  ...optionalProps,
  section: "checklist",
  initialValue: { ...activity, checklist: [] },
});
const initialChecklistFields = nodes(emptyChecklistEditor).filter(
  (node) => node.props["aria-label"] === "To-do item 1",
);
assert.equal(
  initialChecklistFields.length,
  1,
  "Add to-do opens one draft field",
);
assert.equal(initialChecklistFields[0].props.value, "");
assert.equal(initialChecklistFields[0].props.autoFocus, true);
const membership = load("src/lib/memberships.ts", {
  react: {},
  "@/lib/api": apiMock,
  "@tanstack/react-query": {},
});
const trip = {
  id: 7,
  start_date: "2026-10-01",
  end_date: "2026-10-03",
  time_zone: "Asia/Manila",
};
const overnight = {
  ...activity,
  id: 2,
  title: "Late visit",
  starts_at: "2026-10-01T15:30:00Z",
  ends_at: "2026-10-01T16:30:00Z",
};
let queryMode = "success";
let boardActivities = [activity, overnight];
let boardPrep = [];
let boardPrepError;
let boardConflicts = [];
let uiState = null,
  hookIndex = 0,
  uiRefs = [],
  refIndex = 0;
const uiApi = {
  pending: false,
  reset() {},
  async save() {
    return true;
  },
};
const prepCreates = [];
let prepCreateFails = false;
const prepUiApi = {
  async create(input, key, message) {
    if (prepCreateFails) throw new Error("Prep failed");
    prepCreates.push({ input, key, message });
    return true;
  },
};
const prepToasts = [];
const boardQueries = [];
let itineraryNow = "2026-10-23T12:00:00Z";
const temporal = require("@js-temporal/polyfill").Temporal;
let finance = { ledger: {}, currencies: {} };
const components = load("src/components/features/itinerary/itinerary.tsx", {
  "@/components/features/expenses/use-finance": { useFinance: () => finance },
  "next/navigation": {
    useRouter: () => ({ push() {}, replace() {} }),
    useSearchParams: () => new URLSearchParams(),
  },
  "@/lib/money": load("src/lib/money.ts"),
  "@/components/features/expenses/activity-expenses": {
    ActivityExpenses: wrap("section"),
  },
  // Covered in check-prep.mjs.
  "@/components/features/itinerary/activity-prep": {
    ActivityPrep: wrap("section"),
  },
  // Stateful; checked on its own below.
  "@/components/features/itinerary/trip-pages-menu": {
    TripPagesMenu: () =>
      React.createElement("nav", { "aria-label": "Trip pages" }),
  },
  "next/link": { __esModule: true, default: wrap("a") },
  ...primitiveMocks,
  "@/components/shared/trip-states": {
    TripError: ({ title }) => React.createElement("p", null, title ?? "Error"),
  },
  "@/lib/api": apiMock,
  "@/lib/activity-time": time,
  "@/lib/memberships": membership,
  "@js-temporal/polyfill": {
    Temporal: {
      ...temporal,
      Now: {
        zonedDateTimeISO: (zone) =>
          temporal.Instant.from(itineraryNow).toZonedDateTimeISO(zone),
      },
    },
  },
  "@/components/shared/trip-dialog": {
    TripDialog: ({ children, trigger, open }) =>
      React.createElement("section", null, trigger, open ? children : null),
  },
  "@/components/ui/calendar": { Calendar: wrap("div") },
  "@/components/ui/popover": Object.fromEntries(
    ["Popover", "PopoverContent", "PopoverTrigger"].map((key) => [
      key,
      wrap("div"),
    ]),
  ),
  "@/components/ui/alert-dialog": Object.fromEntries(
    [
      "AlertDialog",
      "AlertDialogCancel",
      "AlertDialogContent",
      "AlertDialogDescription",
      "AlertDialogFooter",
      "AlertDialogHeader",
      "AlertDialogTitle",
    ].map((key) => [key, wrap("div")]),
  ),
  "@/lib/itinerary": { ...itinerary, useItineraryApi: () => uiApi },
  "@/lib/prep": { ...load("src/lib/prep.ts"), usePrepApi: () => prepUiApi },
  sonner: { toast: { error: (message) => prepToasts.push(message) } },
  "next/dynamic": {
    __esModule: true,
    default: () => () => React.createElement("div", null, "Map"),
  },
  react: {
    ...React,
    useEffect: () => {},
    useState: (initial) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks -- Test harness switches between SSR and direct handler checks.
      if (!uiState) return React.useState(initial);
      const index = hookIndex++;
      if (!(index in uiState))
        uiState[index] = typeof initial === "function" ? initial() : initial;
      return [
        uiState[index],
        (value) => {
          uiState[index] = value;
        },
      ];
    },
    useRef: (initial) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks -- Same test-only hook adapter as above.
      if (!uiState) return React.useRef(initial);
      return (uiRefs[refIndex++] ??= { current: initial });
    },
  },
  "@tanstack/react-query": {
    useQueryClient: () => client,
    useQueries: () => [],
    useQuery: ({ queryKey }) => (
      boardQueries.push(queryKey),
      {
        isPending: queryMode === "pending",
        isSuccess: queryMode === "success" || queryMode === "empty",
        isError:
          queryKey[2] === "prep" ? !!boardPrepError : queryMode === "error",
        isFetching: false,
        data:
          queryKey[2] === "activities"
            ? queryKey[3] === "detail"
              ? boardActivities.find((a) => a.id === queryKey[4])
              : queryMode === "empty"
                ? []
                : boardActivities
            : queryKey[2] === "prep"
              ? boardPrep
              : boardConflicts,
        error:
          queryKey[2] === "prep"
            ? boardPrepError
            : new ApiError(500, "Failure"),
        refetch: async () => {
          assert.equal(queryKey[2], "prep");
          boardPrepError = undefined;
          boardPrep = [];
        },
      }
    ),
  },
});
const iconPath = (Icon) =>
  renderToStaticMarkup(React.createElement(Icon)).match(/<path d="[^"]+"/)[0];
for (const [category, Icon] of [
  ["Rest", CoffeeIcon],
  ["Eating", ForkKnifeIcon],
  ["Travel", AirplaneIcon],
  ["Activity", MountainsIcon],
  ["Shopping", TagIcon],
  ["Sleeping", TagIcon],
  ["__proto__", TagIcon],
  ["constructor", TagIcon],
  ["A".repeat(100), TagIcon],
]) {
  boardActivities = [{ ...activity, category }];
  const html = renderToStaticMarkup(
    React.createElement(components.Itinerary, {
      trip,
      participants: [],
      canEdit: false,
      onFailure() {},
    }),
  );
  assert.match(html, /class="activity-category[^"]*"/);
  assert.ok(
    html.includes(`data-category="${category}"`),
    "Badges preserve category labels, including custom and legacy values",
  );
  assert.ok(
    html.includes(iconPath(Icon)),
    `${category} has an appropriate icon`,
  );
}
boardActivities = [activity, overnight];
const rangeHtml = renderToStaticMarkup(
  React.createElement(components.Itinerary, {
    trip,
    participants: [],
    canEdit: false,
    onFailure() {},
  }),
);
assert.match(rangeHtml, /2 activities planned/);
// Viewers too get the Expenses and Prep menu on phones.
assert.match(rangeHtml, /<nav aria-label="Trip pages">/);
{
  // Folded: only the toggle. Unfolded: Expenses and Prep links above it.
  const menu = (open) =>
    renderToStaticMarkup(
      React.createElement(
        load("src/components/features/itinerary/trip-pages-menu.tsx", {
          react: {
            ...React,
            useState: () => [open, () => {}],
            useEffect() {},
            useRef: () => ({ current: null }),
            useId: () => "trip-pages",
          },
          "next/link": { __esModule: true, default: "a" },
          "@/components/ui/button": {
            Button: ({ children, render, ...props }) => {
              delete props.nativeButton;
              delete props.variant;
              return render
                ? React.cloneElement(render, props, children)
                : React.createElement("button", props, children);
            },
          },
        }).TripPagesMenu,
        { tripID: 7 },
      ),
    );
  const folded = menu(false);
  assert.match(folded, /aria-expanded="false"/);
  assert.match(folded, /aria-label="Expenses and Prep"/);
  assert.match(folded, /data-open="false"/, "Folded menu hides the page links");
  const unfolded = menu(true);
  assert.match(unfolded, /aria-expanded="true"/);
  assert.match(unfolded, /data-open="true"/);
  assert.match(unfolded, /aria-controls="trip-pages"/);
  for (const page of ["expenses", "prep"])
    assert.ok(
      unfolded.includes(`href="/trips/7/${page}"`),
      `Unfolded menu links to ${page}`,
    );
}
assert.match(
  rangeHtml,
  /ends Fri, Oct 2/,
  "Activity timing identifies an overnight end in the trip zone",
);
boardActivities = [
  { ...overnight, ends_at: "2026-10-01T15:45:00Z" },
  { ...activity, ends_at: "2026-10-02T01:00:00Z" },
  {
    ...activity,
    id: 3,
    starts_at: "2026-10-02T02:00:00Z",
    ends_at: "2026-10-02T03:00:00Z",
  },
];
const summaryHtml = renderToStaticMarkup(
  React.createElement(components.Itinerary, {
    trip,
    participants: [],
    canEdit: false,
    onFailure() {},
  }),
);
assert.match(
  summaryHtml,
  /2 activities planned/,
  "Summary excludes activities starting on other days",
);
assert.doesNotMatch(
  summaryHtml,
  /itinerary-day-timing/,
  "No aggregate day-level time range",
);
assert.equal(
  (summaryHtml.match(/dateTime="2026-10-01T01:00:00Z"/g) ?? []).length,
  1,
  "Activity start is shown once outside its card",
);
assert.equal(
  (summaryHtml.match(/dateTime="2026-10-02T01:00:00Z"/g) ?? []).length,
  1,
  "Activity end is shown once outside its card",
);
boardActivities = [activity, overnight];
for (const role of ["owner", "editor", "member", "viewer", undefined]) {
  const html = renderToStaticMarkup(
    React.createElement(components.Itinerary, {
      trip,
      participants: [],
      canEdit: membership.permissions(role).edit,
      onFailure: () => {},
    }),
  );
  assert.equal(
    html.includes("Add activity"),
    role === "owner" || role === "editor",
  );
  assert.doesNotMatch(
    html,
    /Activity options|Actions for/,
    "Activity cards have no three-dot menu for any role",
  );
  assert.ok(!html.includes(iconPath(DotsThreeIcon)));
  assert.doesNotMatch(
    html,
    /Quick add|Add (Rest|Eating|Travel|Activity|Custom) activity/,
  );
  assert.match(html, /Eating/);
  assert.doesNotMatch(
    html,
    /complete|Reserve table|Former participant|>Notes<|type="checkbox"|Add Sleeping activity/,
    "Cards hide full details and removed category choices",
  );
  assert.match(html, /View details for/);
  assert.match(html, /Trip dates/);
  assert.match(html, /dateTime="2026-10-01"/);
  assert.match(html, /aria-labelledby="day-2026-10-01-heading"/);
  assert.match(html, /itinerary-board/);
  assert.match(html, /ends Fri, Oct 2/);
  assert.doesNotMatch(
    html,
    /No schedule conflicts/,
    "Closed conflict dialog stays hidden",
  );
  assert.match(html, /Day [123] of 3/);
}
for (const [mode, text] of [
  ["pending", "Loading activities"],
  ["empty", "Nothing planned yet"],
  ["error", "Error"],
]) {
  queryMode = mode;
  const html = renderToStaticMarkup(
    React.createElement(components.Itinerary, {
      trip,
      canEdit: false,
      onFailure: () => {},
    }),
  );
  assert.ok(html.includes(text));
}
queryMode = "empty";
const emptyOwner = renderToStaticMarkup(
  React.createElement(components.Itinerary, {
    trip,
    canEdit: true,
    onFailure() {},
  }),
);
assert.match(
  emptyOwner,
  /day-empty[^]*?Add activity[^]*?<\/section>/,
  "Empty day gives editors an inline action",
);
queryMode = "success";
boardPrep = [
  {
    activity: { id: activity.id },
    kind: "one_person",
    assignee: { user_id: 7 },
    completed_at: null,
  },
];
const renderWithPrep = () =>
  renderToStaticMarkup(
    React.createElement(components.Itinerary, {
      trip,
      current: { user_id: 7 },
      canEdit: false,
      onFailure() {},
    }),
  );
assert.match(renderWithPrep(), /1 prep task for you/);
boardPrep[0].completed_at = "2026-10-01T00:00:00Z";
assert.match(renderWithPrep(), /1 of 1 prep done/);
boardPrepError = new ApiError(500, "Failure");
assert.doesNotMatch(renderWithPrep(), /load prep tasks/);
boardPrep = undefined;
assert.match(renderWithPrep(), /load prep tasks/);
uiState = [];
board()
  .find((node) => node.props.title === "Couldn’t load prep tasks")
  .props.retry();
uiState = null;
assert.doesNotMatch(renderWithPrep(), /load prep tasks/);

let prepReadError;
const { ActivityTimeline } = load(
  "src/components/features/itinerary/activity-timeline.tsx",
  {
    "@/lib/api": apiMock,
    "@/lib/prep": { prepKey: () => ["prep"], usePrepApi: () => ({}) },
    "@tanstack/react-query": { useQuery: () => ({ error: prepReadError }) },
    react: { useEffect: (effect) => effect() },
  },
);
const prepAccessFailures = [];
for (const status of [500, 403, 404]) {
  prepReadError = new ApiError(status, "Prep unavailable");
  ActivityTimeline({
    trip,
    selected: "2026-10-01",
    selectedActivities: [activity],
    onFailure: (error) => prepAccessFailures.push(error.status),
  });
}
assert.deepEqual(
  prepAccessFailures,
  [403, 404],
  "Only Prep access failures reach the trip access handler",
);
{
  prepReadError = undefined;
  const text = (n) =>
    typeof n === "string" || typeof n === "number"
      ? String(n)
      : Array.isArray(n)
        ? n.map(text).join("")
        : n?.props
          ? text(n.props.children)
          : "";
  const nightBus = {
    ...activity,
    id: 91,
    starts_at: "2026-12-01T15:00:00Z",
    ends_at: "2026-12-01T18:30:00Z",
  };
  const day = (selected) =>
    text(
      ActivityTimeline({
        trip: { ...trip, time_zone: "Asia/Manila" },
        selected,
        selectedActivities: [nightBus],
        onFailure() {},
      }),
    );
  assert.match(day("2026-12-02"), /Until 2:30 AM · from Tue, Dec 1/);
  assert.match(day("2026-12-01"), /11:00 PM – 2:30 AM · ends Wed, Dec 2/);
}
console.log(
  "Itinerary timezone/DST/precision, board pagination, payloads, permissions, states and cache updates passed.",
);

// Exercise the board's actual event handlers without a browser or extra test dependencies.
function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!React.isValidElement(node)) return [];
  return [
    node,
    ...nodes(
      isAutoLoaded(node.type) ? node.type(node.props) : node.props.children,
    ),
  ];
}
queryMode = "success";
uiState = [];
function board(tripValue = trip, canEdit = true) {
  hookIndex = refIndex = 0;
  return nodes(
    components.Itinerary({
      trip: tripValue,
      participants: [],
      canEdit,
      onFailure() {},
    }),
  );
}
const dialog = () =>
  board().find((node) => node.props.title === "Add activity");
// The drawer holds the form, then its discard confirmation.
const addForm = () => [dialog().props.children].flat()[0];
const inlineForm = (canEdit = true) =>
  [
    ...nodes(details(canEdit).props.children),
    ...nodes(details(canEdit).props.headerContent),
  ].find((node) => node.props.section);
const submitInline = async (input, canEdit = true) => {
  const form = inlineForm(canEdit);
  form.props.formRef({ requestSubmit: () => form.props.onSubmit(input) });
  await nodes(details(canEdit).props.footer)
    .find((node) => node.props.children === "Save changes")
    .props.onClick();
};
const trigger = {
  isConnected: true,
  disabled: false,
  getClientRects: () => [1],
};
const chooseRelativeDay = (offset) => {
  const date = temporal.PlainDate.from(uiState[0])
    .add({ days: offset })
    .toString();
  const bounded =
    date < trip.start_date
      ? trip.start_date
      : date > trip.end_date
        ? trip.end_date
        : date;
  board()
    .find(
      (node) =>
        node.props.className?.split(" ").includes("itinerary-day") &&
        node.key === bounded,
    )
    .props.onClick();
};
const addButton = () =>
  board().find(
    (node) =>
      node.props.onClick &&
      React.Children.toArray(node.props.children).includes("Add activity"),
  );
const dayPanel = (date) =>
  board().find((node) => node.props.id === `day-${date}-details`);
const details = (canEdit = true) =>
  board(trip, canEdit).find(
    (node) =>
      node.props.className?.includes("reference-activity-dialog") &&
      !node.props.className.includes("activity-planning-dialog"),
  );
const detailActions = (canEdit = true) => [
  ...nodes(details(canEdit).props.headerAction),
  ...nodes(details(canEdit).props.titleAction),
  ...nodes(details(canEdit).props.headerContent),
  ...nodes(details(canEdit).props.children),
  ...nodes(details(canEdit).props.footer),
];
const openDetails = (canEdit = true) =>
  board(trip, canEdit)
    .find(
      (node) =>
        node.props["aria-label"] === `View details for ${activity.title}`,
    )
    .props.onClick({ currentTarget: trigger });
for (const role of ["owner", "editor", "member", "viewer"]) {
  const canEdit = membership.permissions(role).edit;
  openDetails(canEdit);
  assert.equal(
    details(canEdit).props.open,
    true,
    `${role} can open activity details`,
  );
  const html = renderToStaticMarkup(details(canEdit).props.children);
  assert.match(html, /Reserve table/);
  assert.match(html, /Order breakfast/);
  assert.match(
    renderToStaticMarkup(details(canEdit).props.footer),
    /Former participant/,
  );
  assert.doesNotMatch(
    html,
    /Created by|Activity options|Edit other activity details/,
    "Management stays in the footer without duplicate editing controls",
  );
  assert.match(html, /Notes/);
  assert.match(html, /To do/);
  assert.doesNotMatch(html, /complete|Done|line-through|type="checkbox"/);
  assert.equal(
    detailActions(canEdit).some(
      (node) => node.props["aria-label"] === "Edit activity details",
    ),
    canEdit,
  );
  assert.equal(
    detailActions(canEdit).some(
      (node) => node.props["aria-label"] === `Delete ${activity.title}`,
    ),
    canEdit,
  );
  assert.match(
    renderToStaticMarkup(details(canEdit).props.description),
    /Asia\/Manila/,
  );
  const schedule = renderToStaticMarkup(details(canEdit).props.description);
  assert.match(schedule, /Thursday, October 1/);
  assert.doesNotMatch(schedule, /60 min/);
  assert.match(
    renderToStaticMarkup(details(canEdit).props.titleAccessory),
    /Eating/,
  );
  assert.doesNotMatch(
    schedule,
    /Eating/,
    "Category belongs above the title, separately from the schedule",
  );
  assert.equal(details(canEdit).props.mobilePresentation, "fullscreen");
  assert.equal(details(canEdit).props.presentation, "detail");
  assert.equal(details(canEdit).props.finalFocus(), trigger);
  details(canEdit).props.onOpenChange(false);
  assert.equal(details(canEdit).props.open, false, "Dismissal closes details");
}
openDetails();
boardActivities = [{ ...activity, ends_at: "2026-10-02T02:00:00Z" }, overnight];
const overnightSchedule = renderToStaticMarkup(details().props.description);
assert.match(overnightSchedule, /Thursday/);
assert.match(overnightSchedule, /Friday/);
assert.match(
  overnightSchedule,
  /Asia\/Manila/,
  "The reference schedule retains the trip zone across dates",
);
boardActivities = [activity, overnight];
openDetails();
boardActivities = [
  {
    ...activity,
    notes: "Refreshed notes",
    checklist: [{ text: "Updated task", done: true }],
  },
  overnight,
];
assert.match(renderToStaticMarkup(details().props.children), /Refreshed notes/);
assert.match(
  renderToStaticMarkup(details().props.children),
  /Updated task/,
  "Details read refreshed board data",
);
boardActivities = [{ ...activity, notes: "", checklist: [] }, overnight];
assert.doesNotMatch(
  renderToStaticMarkup(details(false).props.children),
  /Notes|To do|Place/,
  "Empty optional sections are omitted for readers",
);
boardActivities = [overnight];
assert.equal(
  details().props.open,
  false,
  "A removed activity closes its details",
);
boardActivities = [activity, overnight];
assert.equal(
  details().props.open,
  false,
  "A removed activity does not silently reopen on refresh",
);
openDetails();
chooseRelativeDay(1);
assert.equal(details().props.open, false, "Changing days closes details");
chooseRelativeDay(-1);
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === "Edit activity details")
  .props.onClick();
assert.equal(
  details().props.open,
  true,
  "Editing keeps the activity drawer open",
);
assert.equal(dialog().props.open, false, "No separate edit screen opens");
assert.equal(inlineForm().props.initialValue, activity);
assert.equal(
  inlineForm(false).props.pending,
  true,
  "Lost permission disables editing",
);
queryMode = "error";
assert.equal(
  details().props.open,
  true,
  "A background refresh failure preserves the draft",
);
assert.equal(inlineForm().props.initialValue, activity);
queryMode = "success";
let unauthorizedSave = false;
const originalSave = uiApi.save;
uiApi.save = async () => {
  unauthorizedSave = true;
  return true;
};
await submitInline(activity, false);
assert.equal(unauthorizedSave, false, "Lost permission prevents saves");
uiApi.save = originalSave;
inlineForm().props.onCancel();
assert.equal(
  details().props.open,
  true,
  "Cancel returns to the activity reader",
);
assert.equal(inlineForm(), undefined);
openDetails();
assert.match(
  renderToStaticMarkup(details().props.titleAccessory),
  /data-category="Eating"/,
  "Details reuse the card's category badge",
);
const emptyPlace = detailActions().filter(
  (node) => node.props["data-edit-section"] === "place",
);
assert.equal(emptyPlace.length, 1, "An empty section has one action");
assert.equal(emptyPlace[0].props["aria-label"], undefined);
assert.match(renderToStaticMarkup(emptyPlace[0]), /Add place/);
assert.ok(
  detailActions().some((node) => node.props["aria-label"] === "Edit notes"),
  "A filled section keeps its pencil",
);
for (const section of ["place", "notes", "checklist"]) {
  openDetails();
  detailActions()
    .find((node) => node.props["data-edit-section"] === section)
    .props.onClick();
  assert.equal(inlineForm().props.section, section);
  assert.equal(
    details().props.headerContent,
    undefined,
    "Section editing preserves the activity header",
  );
  assert.ok(
    nodes(details().props.children).some(
      (node) => typeof node.props.onViewChange === "function",
    ),
    "Expenses remain on the page",
  );
  assert.ok(details().props.footer, "Creator and Delete remain visible");
  let sent;
  uiApi.save = async (input) => {
    sent = input;
    return true;
  };
  await submitInline({
    ...activity,
    title: "Must not rename other sections",
    notes: "Edited notes",
    place_id: 9,
    checklist: [{ text: "Changed task", done: true }],
  });
  assert.equal(
    sent.title,
    activity.title,
    "A section save preserves the activity title",
  );
  assert.equal(
    sent.notes,
    section === "notes" ? "Edited notes" : activity.notes,
  );
  assert.equal(sent.place_id, section === "place" ? 9 : activity.place_id);
  assert.equal(
    sent.checklist[0].text,
    section === "checklist" ? "Changed task" : activity.checklist[0].text,
  );
  assert.equal(details().props.open, true);
  assert.equal(inlineForm(), undefined);
}
openDetails();
for (const label of ["Edit notes", "Add place"]) {
  detailActions()
    .find(
      (node) =>
        node.props["aria-label"] === label ||
        React.Children.toArray(node.props.children).includes(label),
    )
    .props.onClick();
}
const sessionForms = () =>
  nodes(details().props.children).filter((node) => node.props.section);
assert.equal(
  sessionForms().length,
  2,
  "Several sections can be edited together",
);
assert.doesNotMatch(renderToStaticMarkup(details().props.footer), />Delete</);
let combinedPayload;
uiApi.save = async (input) => {
  combinedPayload = input;
  return true;
};
for (const form of sessionForms()) {
  form.props.formRef({
    requestSubmit: () =>
      form.props.onSubmit({
        ...activity,
        notes: "Shared draft notes",
        place_id: 9,
      }),
  });
}
await nodes(details().props.footer)
  .find((node) => node.props.children === "Save changes")
  .props.onClick();
assert.equal(combinedPayload.notes, "Shared draft notes");
assert.equal(combinedPayload.place_id, 9);
assert.equal(combinedPayload.title, activity.title);
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === "Edit notes")
  .props.onClick();
inlineForm().props.onDirtyChange(true);
nodes(details().props.footer)
  .find((node) => node.props.children === "Cancel")
  .props.onClick();
assert.ok(inlineForm(), "Dirty Cancel keeps drafts until discard is confirmed");
board()
  .find(
    (node) =>
      node.props.open &&
      renderToStaticMarkup(node.props.children).includes(
        "Discard your changes?",
      ),
  )
  .props.onOpenChange(false);
assert.ok(inlineForm(), "Keep editing preserves the draft");
detailActions()
  .find((node) => node.props["aria-label"] === "Undo changes to notes")
  .props.onClick();
assert.equal(inlineForm(), undefined, "Section Undo returns to reading");
uiApi.save = originalSave;
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === `Delete ${activity.title}`)
  .props.onClick();
assert.equal(
  details().props.open,
  true,
  "Details stay open behind the delete confirmation",
);
const deleteConfirmation = () =>
  board().find(
    (node) => node.props.open && node.props.children?.props?.finalFocus,
  );
assert.equal(deleteConfirmation().props.children.props.finalFocus(), trigger);
finance = {
  ledger: {
    data: {
      expenses: [
        { activity_id: activity.id, currency: "PHP", amount_minor: "240000" },
      ],
      loans: [],
    },
  },
  currencies: { data: [{ code: "PHP", decimals: 2 }] },
};
assert.ok(
  board().some((node) =>
    [node.props.children]
      .flat()
      .includes(" 1 expense (₱2,400) stays in Expenses."),
  ),
  "The delete confirmation names what stays in Expenses",
);
finance = { ledger: {}, currencies: {} };
deleteConfirmation().props.onOpenChange(false);
assert.equal(
  deleteConfirmation(),
  undefined,
  "Cancelling deletion keeps the activity",
);
openDetails();
trigger.isConnected = false;
const detailFallback = {};
uiRefs[2].current = detailFallback;
assert.equal(
  details().props.finalFocus(),
  detailFallback,
  "Missing card falls back to the selected heading",
);
trigger.isConnected = true;
details().props.onOpenChange(false);
console.log(
  "Activity details permissions, refreshed/removed data, edit/delete transitions and focus targets passed.",
);
boardConflicts = [
  {
    activity_ids: [1, 2],
    overlap_starts_at: "2026-10-01T15:30:00Z",
    overlap_ends_at: "2026-10-01T16:30:00Z",
  },
  {
    activity_ids: [3, 4],
    overlap_starts_at: "2026-10-01T15:00:00Z",
    overlap_ends_at: "2026-10-01T16:00:00Z",
  },
];
assert.equal(
  board().some((node) =>
    ["Previous date", "Next date"].includes(node.props["aria-label"]),
  ),
  false,
  "Previous/next arrows are removed",
);
assert.deepEqual(
  board()
    .filter((node) =>
      node.props.className?.split(" ").includes("itinerary-day"),
    )
    .map((node) => node.key),
  ["2026-10-01", "2026-10-02", "2026-10-03"],
);
assert.ok(!dayPanel("2026-10-01").props.hidden);
assert.equal(dayPanel("2026-10-02"), undefined);
chooseRelativeDay(1);
assert.ok(!dayPanel("2026-10-02").props.hidden);
assert.equal(
  board().find((node) => node.props.conflicts).props.conflicts.length,
  1,
  "The second day includes a crossing overlap but excludes one ending at midnight",
);
assert.ok(
  board().some((node) => node.props["aria-label"] === "Tools for Fri, Oct 2"),
);
chooseRelativeDay(1);
assert.equal(
  uiState[0],
  trip.end_date,
  "Day strip reaches the trip's final date",
);
chooseRelativeDay(-1);
assert.ok(dayPanel("2026-10-02"));
chooseRelativeDay(-1);
const singleDay = { ...trip, end_date: trip.start_date };
assert.deepEqual(
  board(singleDay)
    .filter((node) =>
      node.props.className?.split(" ").includes("itinerary-day"),
    )
    .map((node) => node.key),
  [trip.start_date],
  "A one-day trip has one selectable date",
);
boardConflicts = [];
addButton().props.onClick({ currentTarget: trigger });
assert.equal(dialog().props.open, true);
assert.equal(addForm().props.initialDate, "2026-10-01");
assert.equal(
  dialog().props.headerContent.props.children,
  "Thursday, October 1",
  "Add activity is headed by its fixed day",
);
assert.equal(dialog().props.initialFocus, addForm().props.titleRef);
assert.equal(dialog().props.finalFocus(), trigger);
addForm().props.onCancel();
assert.equal(dialog().props.open, false);
// A stale save keeps the draft; the retry builds on the reloaded activity.
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === "Edit notes")
  .props.onClick();
const staleSaves = [];
uiApi.save = async (input) => {
  staleSaves.push(input);
  if (staleSaves.length === 1)
    throw new ApiError(409, "This activity changed elsewhere.");
  return true;
};
const notesDraft = { ...activity, notes: "Owner edit" };
await submitInline(notesDraft);
assert.ok(inlineForm(), "A stale save keeps the notes editor open");
boardActivities = [
  { ...activity, title: "Renamed elsewhere", version: 4 },
  overnight,
];
await submitInline(notesDraft);
assert.deepEqual(
  staleSaves.map((input) => [input.version, input.notes, input.title]),
  [
    [3, "Owner edit", activity.title],
    [4, "Owner edit", "Renamed elsewhere"],
  ],
  "The retry sends the reloaded version with the kept notes draft",
);
assert.equal(inlineForm(), undefined);
boardActivities = [activity, overnight];
uiApi.save = async () => true;
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === "Edit activity details")
  .props.onClick();
assert.equal(inlineForm().props.initialValue, activity);
inlineForm().props.onCancel();
assert.equal(inlineForm(), undefined, "Cancel returns to reading");
assert.equal(details().props.open, true);
openDetails();
detailActions()
  .find((node) => node.props["aria-label"] === "Edit activity details")
  .props.onClick();
uiApi.pending = true;
details().props.onOpenChange(false);
assert.ok(inlineForm(), "Saving blocks dismissal");
uiApi.pending = false;
uiApi.save = async () => {
  throw new Error("Save failed");
};
await submitInline(activity);
assert.ok(inlineForm(), "Failed save retains the inline editor");
assert.equal(inlineForm().props.initialValue, activity);
uiApi.save = async () => true;
await submitInline({
  ...activity,
  starts_at: "2026-10-02T01:00:00Z",
});
assert.equal(inlineForm(), undefined);
assert.equal(uiState[0], "2026-10-02", "Save selects the destination day");
assert.equal(
  board().some((node) => node.props.children === "Activity updated."),
  false,
  "Successful saves no longer insert a banner into the agenda",
);
trigger.isConnected = false;
const heading = {};
uiRefs[2].current = heading;
assert.equal(
  dialog().props.finalFocus(),
  heading,
  "Removed trigger falls back to selected day",
);
const dialogParts = Object.fromEntries(
  [
    "Root",
    "Trigger",
    "Portal",
    "Backdrop",
    "Popup",
    "Title",
    "Description",
    "Close",
  ].map((key) => [key, wrap("div")]),
);
const { TripDialog } = load("src/components/shared/trip-dialog.tsx", {
  react: {
    ...React,
    useRef: (initial) => ({ current: initial }),
    useState: (initial) => [initial, () => {}],
    useEffect() {},
  },
  "@base-ui/react/dialog": { Dialog: dialogParts },
  "@/components/ui/button": {
    Button: wrap("button"),
    buttonVariants: () => "button",
  },
});
let cancelled = false,
  changed = false;
const busyDialog = TripDialog({
  title: "Activity",
  description: "Times",
  busy: true,
  disablePointerDismissal: true,
  onOpenChange: () => {
    changed = true;
  },
});
busyDialog.props.onOpenChange(false, {
  cancel() {
    cancelled = true;
  },
});
assert.equal(cancelled, true);
assert.equal(changed, false);
cancelled = false;
let dismissRequested = false;
const guardedDialog = TripDialog({
  open: true,
  title: "Guarded dismissal",
  onDismissRequest: () => {
    dismissRequested = true;
    return false;
  },
  onOpenChange: () => {
    changed = true;
  },
});
guardedDialog.props.onOpenChange(false, {
  cancel() {
    cancelled = true;
  },
});
assert.equal(
  dismissRequested,
  true,
  "A guarded dismissal is checked immediately",
);
assert.equal(cancelled, true, "A guarded dismissal keeps the dialog visible");
assert.equal(changed, false, "A guarded dismissal does not notify the caller");
const dismissingDialog = TripDialog({
  open: true,
  title: "Dismissal",
  onOpenChange: () => {
    changed = true;
  },
});
dismissingDialog.props.onOpenChange(false, { cancel() {} });
assert.equal(
  changed,
  false,
  "Keep conditional dialogs mounted through their exit",
);
dismissingDialog.props.onOpenChangeComplete(false);
assert.equal(changed, true, "Notify the caller after the exit finishes");
changed = false;
dismissingDialog.props.onOpenChangeComplete(false);
assert.equal(changed, false, "Dismissal completes only once");
assert.equal(busyDialog.props.disablePointerDismissal, true);
assert.equal(
  nodes(busyDialog).find((node) => node.type === dialogParts.Close).props
    .disabled,
  true,
);
const pinnedFooter = React.createElement("button", null, "Edit");
const compactDialog = TripDialog({
  title: "Details",
  description: React.createElement("span", null, "Schedule"),
  className: "activity-details-dialog",
  mobilePresentation: "fullscreen",
  presentation: "detail",
  headerAction: pinnedFooter,
  children: "Long details",
  footer: pinnedFooter,
});
const compactNodes = nodes(compactDialog);
const compactPopup = compactNodes.find(
  (node) => node.type === dialogParts.Popup,
);
assert.match(compactPopup.props.className, /activity-details-dialog/);
assert.equal(compactPopup.props["data-mobile-presentation"], "fullscreen");
const detailReader = compactNodes.find(
  (node) => node.props["data-slot"] === "trip-dialog-reader",
);
assert.ok(
  detailReader,
  "Detail title and content share one reading scroll region",
);
assert.ok(nodes(detailReader).some((node) => node.type === dialogParts.Title));
assert.ok(
  nodes(detailReader).some(
    (node) => node.props["data-slot"] === "trip-dialog-body",
  ),
);
assert.ok(
  !nodes(detailReader).some(
    (node) => node.props["data-slot"] === "trip-dialog-footer",
  ),
);
assert.equal(
  nodes(busyDialog).some(
    (node) => node.props["data-slot"] === "trip-dialog-reader",
  ),
  false,
  "Default dialogs retain their existing layout",
);
assert.equal(
  compactNodes.find((node) => node.props["data-slot"] === "trip-dialog-footer")
    .props.children,
  pinnedFooter,
);
assert.equal(
  compactNodes.find((node) => node.props["data-slot"] === "trip-dialog-body")
    .props.children,
  "Long details",
  "The action footer stays outside scrolling content",
);
console.log(
  "Activity dialog date selection, edit/save/cancel, failed saves, dismissal and focus targets passed.",
);

chooseRelativeDay(-1);
boardActivities = [
  { ...activity, ends_at: "2026-10-01T13:50:00Z" },
  { ...activity, id: 3, ends_at: "2026-10-01T02:00:00Z" },
];
addButton().props.onClick({ currentTarget: trigger });
const addProps = addForm().props;
assert.equal(
  addProps.initialStartsAt,
  "2026-10-01T13:50:00Z",
  "Use latest scheduled end regardless of list order",
);
assert.equal(dialog().props.description, undefined);
{
  // Add activity's prep tasks are created up for grabs after the activity saves.
  const save = uiApi.save;
  uiApi.save = async () => ({ ...activity, id: 41 });
  await addProps.onSubmit(activity, "req", ["Pack dry bags", "Bring cash"]);
  assert.deepEqual(
    prepCreates.map(({ input, key, message }) => [
      input.title,
      input.activity_id,
      input.kind,
      input.assignee_user_id,
      key,
      message,
    ]),
    [
      ["Pack dry bags", 41, "one_person", null, "req-prep-0", ""],
      [
        "Bring cash",
        41,
        "one_person",
        null,
        "req-prep-1",
        "2 prep tasks added.",
      ],
    ],
  );
  prepCreateFails = true;
  addButton().props.onClick({ currentTarget: trigger });
  await addForm().props.onSubmit(activity, "req2", ["Pack dry bags"]);
  assert.match(prepToasts[0], /activity was saved, but some prep tasks/);
  prepCreateFails = false;
  uiApi.save = save;
  addButton().props.onClick({ currentTarget: trigger });
}
const prefilled = formModule.ActivityForm(addProps);
const startField = nodes(prefilled).find(
  (node) => node.props.label === "Start",
);
assert.equal(startField.props.hideDate, true);
assert.equal(startField.props.draft.value, "2026-10-01T21:50:00");
assert.equal(
  nodes(form).find((node) => node.props.label === "Start").props.hideDate,
  false,
  "Editing still allows moving to another date",
);
addForm().props.onCancel();
boardActivities = [overnight];
addButton().props.onClick({ currentTarget: trigger });
assert.equal(
  addForm().props.initialStartsAt,
  undefined,
  "Do not silently move an addition to the next day",
);
addForm().props.onCancel();
console.log(
  "Selected-day additions hide the date picker and start at the latest same-day end.",
);

let mapFailed = false;
const { default: TripMap } = load(
  "src/components/features/itinerary/trip-map.tsx",
  {
    react: { ...React, useEffect() {}, useState: () => [mapFailed, () => {}] },
    "maplibre-gl": {},
    "maplibre-gl/dist/maplibre-gl.css": {},
  },
);
const locatedActivity = {
  ...activity,
  place: {
    name: "Harbor Cafe",
    address: "12 Waterfront Road ".repeat(30).trim(),
  },
};
for (mapFailed of [false, true]) {
  const mapHtml = renderToStaticMarkup(
    React.createElement(TripMap, { activities: [locatedActivity] }),
  );
  assert.equal(mapHtml.includes("map could not load"), mapFailed);
  assert.match(mapHtml, /Harbor Cafe/);
  assert.ok(mapHtml.includes(locatedActivity.place.address));
  assert.doesNotMatch(mapHtml, /class="sr-only">12 Waterfront Road/);
}
assert.match(
  renderToStaticMarkup(React.createElement(TripMap, { activities: [] })),
  /Add a place/,
);
console.log("Map addresses stay visible in both success and failure states.");

uiState = [];
uiRefs = [];
boardActivities = [
  activity,
  {
    ...overnight,
    id: 3,
    starts_at: "2026-10-02T01:00:00Z",
    ends_at: "2026-10-02T02:00:00Z",
  },
];
itineraryNow = "2026-10-01T17:00:00Z";
const todayButton = () =>
  board().find(
    (node) =>
      node.props.onClick &&
      React.Children.toArray(node.props.children).includes("Today"),
  );
assert.equal(uiState[0], undefined);
assert.ok(
  dayPanel("2026-10-02"),
  "Initial day uses the trip zone, where it is already Oct 2 while UTC is still Oct 1",
);
assert.equal(
  todayButton(),
  undefined,
  "Today is omitted when already selected",
);
chooseRelativeDay(-1);
assert.ok(todayButton(), "An active trip offers Today after navigating away");
todayButton().props.onClick();
assert.equal(uiState[0], "2026-10-02", "Today returns to the trip-local date");
assert.equal(todayButton(), undefined);
const mapDialog = () =>
  board().find((node) => node.props.title?.startsWith("Places on"));
assert.equal(mapDialog().props.children.props.activities.length, 1);
assert.equal(
  mapDialog().props.children.props.activities[0].id,
  3,
  "Map receives only the selected day's activities",
);
assert.ok(
  board().some(
    (node) =>
      node.props.onClick &&
      React.Children.toArray(node.props.children).includes("View map"),
  ),
  "Map action remains available",
);
const optionsDialog = () =>
  board().find((node) => node.props.title === "Day options");
optionsDialog().props.onOpenChange(true);
assert.equal(optionsDialog().props.open, true);
const optionsTrigger = { ...trigger, isConnected: true };
uiRefs[5].current = optionsTrigger;
board()
  .find(
    (node) =>
      node.props.onClick &&
      React.Children.toArray(node.props.children).includes("View map"),
  )
  .props.onClick({ currentTarget: trigger });
assert.equal(
  optionsDialog().props.open,
  false,
  "Selecting map closes Day options",
);
assert.equal(mapDialog().props.open, true);
assert.equal(
  optionsDialog().props.finalFocus(),
  false,
  "The sheet does not steal map focus",
);
assert.equal(
  mapDialog().props.finalFocus(),
  optionsTrigger,
  "Closing map returns to the settings icon",
);
mapDialog().props.onOpenChange(false);
optionsDialog().props.onOpenChange(true);
const overlapsButton = () =>
  board().find(
    (node) =>
      node.props.onClick &&
      React.Children.toArray(node.props.children).includes("Overlaps"),
  );
assert.equal(
  overlapsButton(),
  undefined,
  "Overlaps stays hidden on a day without overlaps",
);
boardConflicts = [
  {
    activity_ids: [1, 2],
    overlap_starts_at: "2026-01-01T00:00:00Z",
    overlap_ends_at: "2027-01-01T00:00:00Z",
  },
];
overlapsButton().props.onClick({ currentTarget: trigger });
const overlapsDialog = () =>
  board().find((node) => node.props.title?.startsWith("Conflicts on"));
assert.equal(optionsDialog().props.open, false);
assert.equal(overlapsDialog().props.open, true);
assert.equal(overlapsDialog().props.finalFocus(), optionsTrigger);
overlapsDialog().props.onOpenChange(false);
boardConflicts = [];
assert.equal(
  board().some((node) => node.type === "aside"),
  false,
  "No permanent map column competes with the agenda",
);
itineraryNow = "2026-10-04T00:00:00Z";
assert.equal(todayButton(), undefined, "Today is omitted outside the trip");
console.log(
  "Trip-local Today, accessible date selection, and on-demand selected-day map passed.",
);

// The visible rail and range request advance together without unbounded trip fetches.
uiState = [];
uiRefs = [];
const railTrip = { ...trip, end_date: "2026-11-12" };
itineraryNow = "2026-09-30T00:00:00Z";
const railDays = () =>
  board(railTrip, false).filter((node) =>
    node.props.className?.split(" ").includes("itinerary-day"),
  );
assert.equal(railDays().length, 7);
assert.equal(railDays()[0].props["aria-current"], "date");
assert.equal(railDays()[6].props["aria-label"], "Wed, Oct 7");
railDays()[6].props.onClick();
assert.equal(uiState[0], "2026-10-07");
uiState[0] = "2026-10-08";
assert.equal(railDays()[0].props["aria-label"], "Thu, Oct 8");
const windowQuery = boardQueries
  .filter((key) => key[2] === "activities" && key[3] === "board")
  .at(-1);
// From the day before the window, so Oct 7's overnight activity reaches Oct 8.
assert.equal(windowQuery[4], "2026-10-06T16:00:00Z");
assert.equal(windowQuery[5], "2026-10-14T16:00:00Z");
uiState[0] = "2026-11-12";
assert.equal(
  railDays().length,
  1,
  "Final partial week excludes dates beyond trip end",
);
assert.equal(
  railDays()[0].key,
  railTrip.end_date,
  "Final window contains only the final in-range date",
);
console.log(
  "Seven-day rail selection, trip-local window requests, and long-trip boundaries passed.",
);

// Suggested spots: nearest day, closest free time, inside the trip, no mutual overlaps.
let movesNow = "2026-12-01T00:00:00Z";
const tripMoves = load(
  "src/lib/trip-moves.ts",
  {
    "@/lib/api": apiMock,
    "@/lib/trips": trips,
    "@/lib/activity-time": time,
  },
  {
    Date: class extends Date {
      static now() {
        return Date.parse(movesNow);
      }
    },
  },
);
{
  const zone = "Asia/Tokyo";
  const at = (value) => time.localToInstant(value, zone);
  const item = (id, start, end) => ({
    id,
    title: `Activity ${id}`,
    starts_at: at(start),
    ends_at: at(end),
  });
  const suggest = (activities, busy, trip) =>
    activities.map(({ id }) =>
      tripMoves
        .suggestMoves({ activities, busy, time_zone: zone }, trip)
        .get(id)
        ?.value.slice(0, 16),
    );
  const trip = { start_date: "2026-12-10", end_date: "2026-12-13" };
  const bags = item(1, "2026-12-14T10:00", "2026-12-14T11:00");
  const busy = [item(9, "2026-12-13T09:30", "2026-12-13T10:30")];
  assert.deepEqual(
    suggest([bags], [], trip),
    ["2026-12-13T10:00"],
    "A free old time is kept on the nearest day",
  );
  assert.deepEqual(
    suggest(
      [bags, item(2, "2026-12-14T10:00", "2026-12-14T11:00")],
      busy,
      trip,
    ),
    ["2026-12-13T10:30", "2026-12-13T08:30"],
    "Busy times and earlier suggestions are avoided",
  );
  assert.deepEqual(
    suggest([item(3, "2026-12-09T10:00", "2026-12-09T11:00")], [], trip),
    ["2026-12-10T10:00"],
    "A later start moves activities forward",
  );
  const exact = {
    ...trip,
    starts_at: at("2026-12-10T10:00"),
    ends_at: at("2026-12-13T18:00"),
  };
  assert.deepEqual(
    suggest([item(4, "2026-12-13T20:00", "2026-12-13T21:00")], [], exact),
    ["2026-12-13T17:00"],
    "Exact end times are respected",
  );
  assert.deepEqual(
    suggest(
      [bags],
      ["10", "11", "12", "13"].map((day) =>
        item(9, `2026-12-${day}T00:00`, `2026-12-${day}T23:59`),
      ),
      trip,
    ),
    ["2026-12-13T10:00"],
    "A full trip still gets an overlapping suggestion",
  );
  assert.deepEqual(
    suggest([item(5, "2026-12-14T00:00", "2026-12-20T00:00")], [], trip),
    [undefined],
    "An activity longer than the trip has no spot",
  );
  // Overnight stays that began on the trip keep their start and end earlier.
  const stay = (start, end, window, from = start) => {
    const activity = item(10, start, end);
    assert.deepEqual(suggest([activity], busy, window), [start]);
    const slot = tripMoves.movedSlot(
      activity,
      { value: from, occurrence: "" },
      zone,
      window,
    );
    assert.equal(tripMoves.fitsTrip(slot, window, zone), slot.shortened);
    return time.instantToLocal(slot.ends_at, zone).value.slice(0, 16);
  };
  const hotel = ["2026-12-11T15:00", "2026-12-14T11:00"];
  assert.equal(stay(...hotel, trip), "2026-12-13T11:00");
  assert.equal(
    stay(...hotel, { ...exact, ends_at: at("2026-12-13T09:00") }),
    "2026-12-13T09:00",
    "An exact trip end before the usual checkout wins",
  );
  assert.equal(
    stay(...hotel, trip, "2026-12-12T15:00"),
    "2026-12-13T11:00",
    "Changing the start keeps the earlier end",
  );
  assert.equal(
    stay("2026-12-13T15:00", "2026-12-14T11:00", trip),
    "2026-12-13T23:59",
  );
  const bus = item(13, "2026-12-13T22:00", "2026-12-14T06:00");
  assert.deepEqual(
    suggest([bus], [], trip),
    ["2026-12-12T22:00"],
    "An overnight ride moves to another night at its usual time",
  );
  assert.equal(
    tripMoves.movedSlot(
      bus,
      { value: "2026-12-12T22:00", occurrence: "" },
      zone,
      trip,
    ).shortened,
    false,
    "An overnight ride keeps its length",
  );
  assert.deepEqual(
    suggest(
      [item(14, "2026-12-09T19:00", "2026-12-09T20:00")],
      [item(9, "2026-12-10T15:00", "2026-12-13T11:00")],
      trip,
    ),
    ["2026-12-10T19:00"],
    "A saved hotel stay does not block other activities",
  );
  const later = item(11, "2026-12-08T15:00", "2026-12-12T11:00");
  assert.deepEqual(suggest([later], [], trip), ["2026-12-10T15:00"]);
  for (const start of ["2026-12-10T15:00", "2026-12-11T09:00"]) {
    const slot = tripMoves.movedSlot(
      later,
      { value: start, occurrence: "" },
      zone,
      trip,
    );
    assert.equal(
      slot.ends_at,
      new Date(later.ends_at).toISOString(),
      "A stay that began before the trip starts later but still ends on time",
    );
  }
  assert.deepEqual(
    suggest([later], [], { ...exact, starts_at: at("2026-12-10T18:00") }),
    ["2026-12-10T18:00"],
    "An exact trip start after the usual check-in wins",
  );
  const around = item(12, "2026-12-08T15:00", "2026-12-20T11:00");
  assert.deepEqual(suggest([around], [], trip), ["2026-12-10T15:00"]);
  assert.equal(
    tripMoves.movedSlot(
      around,
      { value: "2026-12-10T15:00", occurrence: "" },
      zone,
      trip,
    ).ends_at,
    new Date(at("2026-12-13T11:00")).toISOString(),
    "A stay longer than the trip is cut on both sides",
  );
  assert.equal(
    tripMoves.inZone(bags, zone, "Europe/Paris").starts_at,
    time.localToInstant("2026-12-14T10:00", "Europe/Paris"),
    "A destination change keeps the local time",
  );
  assert.deepEqual(
    suggest([item(10, ...hotel), bags], [], trip),
    ["2026-12-11T15:00", "2026-12-13T10:00"],
    "A shortened stay does not block other suggestions",
  );

  // Upcoming activities are not suggested for times that already passed.
  movesNow = at("2026-12-13T17:10");
  assert.deepEqual(suggest([bags], [], trip), ["2026-12-13T17:30"]);
  assert.deepEqual(
    suggest([item(3, "2026-12-09T10:00", "2026-12-09T11:00")], [], trip),
    ["2026-12-10T10:00"],
    "An activity that already happened can stay in the past",
  );
  movesNow = at("2026-12-13T23:50");
  assert.deepEqual(
    suggest([bags], [], trip),
    ["2026-12-13T10:00"],
    "With no time left, a passed time is better than none",
  );
  movesNow = "2026-01-01T00:00:00Z";

  // Clocks jump from 2 AM to 3 AM on 2026-03-08 in New York.
  const spring = tripMoves.suggestMoves(
    {
      activities: [
        {
          id: 7,
          title: "Late show",
          starts_at: "2026-03-09T06:30:00Z",
          ends_at: "2026-03-09T07:30:00Z",
        },
        {
          id: 8,
          title: "Brunch",
          starts_at: "2026-03-09T15:00:00Z",
          ends_at: "2026-03-09T16:00:00Z",
        },
      ],
      busy: [],
      time_zone: "America/New_York",
    },
    { start_date: "2026-03-07", end_date: "2026-03-08" },
  );
  assert.equal(
    spring.get(7).value.slice(0, 16),
    "2026-03-08T08:00",
    "A time skipped by the clock change is never suggested",
  );
  assert.equal(spring.get(8).value.slice(0, 16), "2026-03-08T11:00");
  assert.equal(
    tripMoves.fitsTrip(
      item(6, "2026-12-13T23:00", "2026-12-14T00:00"),
      trip,
      zone,
    ),
    false,
    "Ending at midnight after the last day does not fit, as in the API",
  );
}

// Shortening a trip over saved activities: move or delete them in one save.
{
  let hook = 0;
  const state = [];
  const sent = [];
  let savedZone = "Asia/Tokyo";
  const update = {
    isPending: false,
    error: null,
    resets: 0,
    reset() {
      this.error = null;
      this.resets++;
    },
    mutate(input, options) {
      sent.push(input);
      this.options = options;
    },
  };
  const fail = (error) => {
    update.error = error;
    update.options.onError(error);
  };
  const PrepSelect = () => null;
  const DateTimeField = () => null;
  const settingsModule = load(
    "src/components/features/trips/dialogs/trip-settings-dialog.tsx",
    {
      ...primitiveMocks,
      "@/lib/api": apiMock,
      "@/lib/trips": trips,
      "@/lib/trip-moves": tripMoves,
      "@/lib/activity-time": time,
      react: {
        useMemo: (make) => make(),
        useState: (initial) => {
          const index = hook++;
          if (!(index in state)) state[index] = initial;
          return [
            state[index],
            (value) => {
              state[index] = value;
            },
          ];
        },
      },
      "@/components/features/prep/prep-select": { PrepSelect },
      "@/components/shared/date-time-field": { DateTimeField },
      "@/components/features/trips/trip-form": { TripForm: () => null },
      "@/components/features/trips/dialogs/delete-trip-dialog": {
        DeleteTripDialog: () => null,
      },
      "@/components/ui/alert-dialog": Object.fromEntries(
        [
          "AlertDialog",
          "AlertDialogAction",
          "AlertDialogCancel",
          "AlertDialogContent",
          "AlertDialogDescription",
          "AlertDialogFooter",
          "AlertDialogHeader",
          "AlertDialogTitle",
        ].map((key) => [key, wrap("div")]),
      ),
    },
  );
  const tree = () => {
    hook = 0;
    return nodes(
      settingsModule.TripSettingsDialog({
        trip: { ...trip, time_zone: savedZone },
        canManage: false,
        editing: true,
        setEditing() {},
        update,
        remove: {},
      }),
    );
  };
  const form = () => tree().find((node) => node.props.onSubmit);
  const text = (label) =>
    tree().find((node) => node.props.children === label && node.props.onClick);
  const named = (label) =>
    tree().find((node) => node.props["aria-label"] === label);
  const resolver = () =>
    tree().find((node) => node.props.outside && node.props.onSave);
  const edit = {
    ...datesOnly,
    start_date: "2026-12-22",
    end_date: "2026-12-27",
  };
  const body = {
    time_zone: "Asia/Tokyo",
    activities: [
      {
        id: 4,
        title: "Nishiki Market",
        starts_at: "2026-12-28T04:00:00Z",
        ends_at: "2026-12-28T05:00:00Z",
      },
      {
        id: 9,
        title: "Dinner at Gion",
        starts_at: "2026-12-28T09:00:00Z",
        ends_at: "2026-12-28T10:00:00Z",
      },
    ],
    busy: [],
  };
  form().props.onSubmit(edit);
  assert.equal(resolver(), undefined);
  fail(new ApiError(409, "Outside", body));
  assert.ok(text("Move 2 and save"));
  const changedNotice =
    "The activities changed. Check the list and save again.";
  const notice = () =>
    tree().some((node) => [node.props.children].flat().includes(changedNotice));
  assert.equal(notice(), false);
  assert.equal(form().props.error, null, "The form does not repeat the error");
  resolver().props.onKeepEditing();
  assert.equal(resolver(), undefined);
  assert.equal(sent.length, 1, "Keep editing sends nothing");

  form().props.onSubmit(edit);
  fail(new ApiError(409, "Outside", body));
  text("Move 2 and save").props.onClick();
  assert.equal(
    JSON.stringify(sent.at(-1).move_activities),
    JSON.stringify([
      { id: 4, starts_at: "2026-12-27T04:00:00Z" },
      { id: 9, starts_at: "2026-12-27T09:00:00Z" },
    ]),
    "Suggested spots are accepted in one click",
  );
  assert.equal(sent.at(-1).delete_activity_ids.length, 0);
  assert.equal(sent.at(-1).end_date, "2026-12-27");
  update.error = null;
  update.isPending = true;
  assert.ok(resolver(), "The window stays open while saving");
  text("Saving…").props.onClick();
  assert.equal(sent.length, 3, "A pending save is not sent twice");
  update.isPending = false;
  fail(new ApiError(500, "Offline"));
  assert.equal(resolver().props.error.message, "Offline");

  tree()
    .find((node) => node.type === PrepSelect)
    .props.onChange("2026-12-25");
  named("Delete Dinner at Gion").props.onClick();
  const refreshed = {
    ...body,
    activities: [
      ...body.activities,
      {
        id: 12,
        title: "Late add",
        starts_at: "2026-12-28T05:00:00Z",
        ends_at: "2026-12-28T06:00:00Z",
      },
    ],
  };
  text("Save changes").props.onClick();
  fail(new ApiError(409, "Outside", refreshed));
  assert.equal(notice(), true, "A refreshed list says that it changed");
  text("Save changes").props.onClick();
  assert.equal(
    JSON.stringify(sent.at(-1).move_activities),
    JSON.stringify([
      { id: 4, starts_at: "2026-12-25T04:00:00Z" },
      { id: 12, starts_at: "2026-12-27T05:00:00Z" },
    ]),
    "A refreshed list keeps earlier choices and only suggests for new activities",
  );
  assert.equal(sent.at(-1).delete_activity_ids.join(), "9");

  tree()
    .find((node) => node.type === DateTimeField)
    .props.onChange({ value: "2026-12-25T", occurrence: "" });
  const before = sent.length;
  assert.equal(text("Save changes").props.disabled, true);
  text("Save changes").props.onClick();
  assert.equal(sent.length, before, "An empty time cannot be saved");

  text("Delete all instead").props.onClick();
  text("Delete 3 and save").props.onClick();
  assert.equal(sent.at(-1).delete_activity_ids.join(), "4,9,12");
  assert.equal(sent.at(-1).move_activities.length, 0);
  update.error = null;
  update.options.onSuccess();
  assert.equal(resolver(), undefined);

  state.length = 0;
  form().props.onSubmit(edit);
  fail(
    new ApiError(409, "Outside", {
      ...body,
      activities: [
        {
          id: 20,
          title: "Hotel",
          starts_at: "2026-12-25T06:00:00Z",
          ends_at: "2026-12-28T02:00:00Z",
        },
      ],
    }),
  );
  assert.equal(notice(), false);
  text("Move 1 and save").props.onClick();
  assert.equal(
    JSON.stringify(sent.at(-1).move_activities),
    JSON.stringify([
      {
        id: 20,
        starts_at: "2026-12-25T06:00:00Z",
        ends_at: "2026-12-27T02:00:00.000Z",
      },
    ]),
    "A stay is sent with its earlier end",
  );

  // An overnight ride is moved whole, and its new end is shown.
  state.length = 0;
  form().props.onSubmit(edit);
  fail(
    new ApiError(409, "Outside", {
      ...body,
      activities: [
        {
          id: 21,
          title: "Night bus",
          starts_at: "2026-12-27T13:00:00Z",
          ends_at: "2026-12-27T21:00:00Z",
        },
      ],
    }),
  );
  assert.ok(
    tree().some((node) =>
      /^Ends .*Dec 27.* 6:00\sAM\.$/.test(
        [node.props.children].flat().join(""),
      ),
    ),
  );
  text("Move 1 and save").props.onClick();
  assert.equal(
    JSON.stringify(sent.at(-1).move_activities),
    JSON.stringify([{ id: 21, starts_at: "2026-12-26T13:00:00Z" }]),
  );

  // Tokyo to Paris: the old time is shown as it was, and the suggestion keeps it.
  state.length = 0;
  form().props.onSubmit(edit);
  fail(new ApiError(409, "Outside", { ...body, time_zone: "Europe/Paris" }));
  assert.ok(
    tree().some((node) =>
      /^Was .*Dec 28.* 1:00\sPM$/.test([node.props.children].flat().join("")),
    ),
  );
  text("Move 2 and save").props.onClick();
  assert.equal(
    sent.at(-1).move_activities[0].starts_at,
    time.localToInstant("2026-12-27T13:00", "Europe/Paris"),
  );
  console.log("Trip edits that leave activities out move or delete them.");
}

let detailRole = "owner",
  detailHook = 0;
const detailState = [];
let detailParams = new URLSearchParams();
const detailReplaced = [];
let detailQuery = {
  isSuccess: true,
  data: {
    ...trip,
    name: "Cebu & friends",
    destination: "Cebu City",
    starts_at: activity.starts_at,
    ends_at: overnight.ends_at,
  },
};
const detailItinerary = () =>
  React.createElement("div", null, "Itinerary view");
const detailExpenses = () => React.createElement("div", null, "Expenses view");
const detailPrep = () => React.createElement("div", null, "Prep view");
let detailView = "";
const detailRoute = load("src/app/trips/[tripID]/page.tsx", {
  ...primitiveMocks,
  "next/link": {
    default: ({ children, scroll, ...props }) => {
      void scroll;
      return React.createElement("a", props, children);
    },
  },
  "next/navigation": {
    useParams: () => ({ tripID: "7" }),
    useSearchParams: () => detailParams,
    useRouter: () => ({ replace: (href) => detailReplaced.push(href) }),
  },
  react: {
    ...React,
    useCallback: (callback) => callback,
    useRef: (value) => ({ current: value }),
    useState: (initial) => {
      const index = detailHook++;
      if (!(index in detailState)) detailState[index] = initial;
      return [
        detailState[index],
        (value) => {
          detailState[index] = value;
        },
      ];
    },
  },
  "@tanstack/react-query": {
    useQueryClient: () => client,
    useMutation: () => ({ reset() {} }),
    useQuery: ({ queryKey }) =>
      queryKey[0] === "me"
        ? { isSuccess: true, data: { id: 11 } }
        : queryKey[2] === "members"
          ? {
              isSuccess: true,
              data: [
                {
                  user_id: 11,
                  role: detailRole,
                  display_name: "Ana Reyes",
                  email: null,
                },
              ],
            }
          : detailQuery,
  },
  "@/lib/api": apiMock,
  "@/lib/trips": { ...trips, useTripsApi: () => ({}) },
  "@/lib/activity-time": time,
  "@/lib/memberships": { ...membership, useMembershipsApi: () => ({}) },
  "@/components/features/itinerary/itinerary": { Itinerary: detailItinerary },
  "@/components/features/expenses/expenses": { Expenses: detailExpenses },
  "@/components/features/prep/prep": { Prep: detailPrep },
  "@/components/features/memberships/participants": {
    Participants: wrap("div"),
  },
  "@/components/features/memberships/invite-section": {
    InviteSection: wrap("div"),
  },
  "@/components/features/memberships/pending-invitations": {
    PendingInvitations: wrap("div"),
  },
  "@/components/features/trips/trip-form": { TripForm: wrap("div") },
  "@/components/shared/trip-dialog": {
    TripDialog: ({ trigger }) => trigger ?? null,
  },
  "@/components/ui/alert-dialog": Object.fromEntries(
    [
      "AlertDialog",
      "AlertDialogAction",
      "AlertDialogCancel",
      "AlertDialogContent",
      "AlertDialogDescription",
      "AlertDialogFooter",
      "AlertDialogHeader",
      "AlertDialogTitle",
      "AlertDialogTrigger",
    ].map((key) => [key, wrap("div")]),
  ),
  "@/components/shared/trip-states": {
    TripLoading: () => React.createElement("p", null, "Loading trips"),
    TripError: () => React.createElement("p", null, "Trip error"),
    TripNotFound: () => React.createElement("p", null, "Trip not found"),
  },
});
const detailTree = () => {
  detailHook = 0;
  const route = detailRoute.default();
  return route.props.children.type({
    ...route.props.children.props,
    view: detailView || undefined,
  });
};
for (detailRole of ["owner", "editor", "viewer"]) {
  const tree = detailTree();
  const itineraryProps = nodes(tree).find(
    (node) => node.type === detailItinerary,
  ).props;
  assert.equal(itineraryProps.canEdit, detailRole !== "viewer");
  const tools = nodes(tree);
  const peopleDialog = tools.find((node) => node.props.title === "People");
  assert.equal(peopleDialog.props.trigger.props["aria-label"], "People, 1");
  assert.match(renderToStaticMarkup(peopleDialog.props.trigger), />AR</);
  assert.equal(
    tools.some((node) => node.props.title === "Trip settings"),
    detailRole !== "viewer",
  );
  const metadata = renderToStaticMarkup(
    nodes(tree).find((node) =>
      node.props.className?.split(" ").includes("trip-summary"),
    ),
  );
  assert.match(metadata, /Cebu &amp; friends/);
  assert.match(metadata, /Cebu City/);
  assert.ok(
    metadata.includes(
      time.formatActivityRange(
        activity.starts_at,
        overnight.ends_at,
        trip.time_zone,
      ),
    ),
    "Compact context preserves paired exact bounds",
  );
  assert.ok(
    !metadata.includes(trips.formatTripDates(trip.start_date, trip.end_date)),
    "Exact bounds replace the date range instead of repeating it",
  );
  const options = nodes(tree).find(
    (node) => node.props.title === "Trip options",
  );
  assert.equal(
    options.props.description,
    detailQuery.data.name,
    "Mobile options expose the full trip name",
  );
  assert.ok(
    nodes(tree).some((node) => node.props["aria-label"] === "Back to trips"),
    "Desktop back navigation belongs to the trip toolbar",
  );
}
// "?people=open" opens People once; closing it drops the flag and keeps the rest.
detailRole = "owner";
detailState.length = 0;
detailParams = new URLSearchParams("view=prep&people=open");
let flagged = nodes(detailTree()).find((node) => node.props.title === "People");
assert.equal(flagged.props.open, true);
flagged.props.onOpenChange(false);
assert.deepEqual(detailReplaced, ["/trips/7?view=prep"]);
detailParams = new URLSearchParams();
detailState.length = 0;
flagged = nodes(detailTree()).find((node) => node.props.title === "People");
flagged.props.onOpenChange(false);
assert.equal(
  detailReplaced.length,
  1,
  "Without the flag, closing keeps the URL",
);
detailState.length = 0;
detailQuery.data = {
  ...detailQuery.data,
  name: "A long trip name 日本 & friends ".repeat(12),
  destination: "日本 — a destination with a long name ".repeat(6),
  starts_at: null,
  ends_at: null,
};
const longDetail = nodes(detailTree()).find((node) =>
  node.props.className?.split(" ").includes("trip-summary"),
);
assert.ok(
  renderToStaticMarkup(longDetail).includes(detailQuery.data.destination),
  "Compact metadata retains long destinations",
);
assert.ok(
  renderToStaticMarkup(longDetail).includes(
    trips.formatTripDates(trip.start_date, trip.end_date),
  ),
  "Date-only trips show plain dates without invented exact bounds",
);
let mobileOptions = nodes(detailTree()).find(
  (node) => node.props.title === "Trip options",
);
assert.equal(
  mobileOptions.props.description,
  detailQuery.data.name,
  "Long mobile names remain readable in options",
);
nodes(mobileOptions.props.children)
  .find((node) => node.props.onClick)
  .props.onClick();
const peopleDialog = nodes(detailTree()).find(
  (node) => node.props.title === "People",
);
assert.equal(
  peopleDialog.props.open,
  true,
  "Mobile People opens the existing participant dialog",
);
mobileOptions = nodes(detailTree()).find(
  (node) => node.props.title === "Trip options",
);
assert.equal(mobileOptions.props.open, false);
assert.equal(
  mobileOptions.props.finalFocus(),
  false,
  "Closing options does not steal focus from People",
);
const itineraryDateChanged = nodes(detailTree()).find(
  (node) => node.type === detailItinerary,
).props.onDateChange;
itineraryDateChanged("2026-10-02");
detailView = "expenses";
const expenseTree = detailTree();
assert.equal(
  nodes(expenseTree).find((node) => node.type === detailExpenses).props.active,
  true,
);
assert.equal(
  nodes(expenseTree).some((node) => node.type === detailItinerary),
  false,
);
assert.ok(
  nodes(expenseTree).some(
    (node) =>
      node.props["aria-label"] === "Back to itinerary" &&
      node.props.render?.props.href === "/trips/7",
  ),
  "Expenses page links back to the itinerary",
);
assert.equal(
  nodes(expenseTree).some((node) => node.props["aria-current"] === "page"),
  false,
  "The pill view switch is gone",
);
detailView = "";
const itineraryTree = nodes(detailTree());
assert.deepEqual(
  itineraryTree
    .filter((node) => node.props.render?.props.href?.startsWith("/trips/7/"))
    .map((node) => node.props.render.props.href),
  ["/trips/7/expenses", "/trips/7/prep"],
  "Desktop nav links to the separate pages; phones use the itinerary's floating buttons",
);
assert.ok(
  nodes(
    itineraryTree.find((node) => node.props.title === "Trip options").props
      .children,
  ).every((node) => !node.props.render?.props.href),
  "The mobile trip menu leaves Expenses and Prep to the floating buttons",
);
assert.equal(
  itineraryTree.some((node) => node.type === detailPrep),
  false,
  "Prep only renders on its own page",
);
detailView = "prep";
const prepTree = nodes(detailTree());
assert.equal(
  prepTree.find((node) => node.type === detailPrep).props.canEdit,
  true,
);
assert.equal(
  prepTree.some((node) => node.type === detailItinerary),
  false,
);
assert.equal(
  prepTree.find((node) => node.type === detailExpenses).props.active,
  false,
);
assert.ok(prepTree.some((node) => node.props.children === "Trip prep"));
detailView = "";
assert.ok(nodes(expenseTree).some((node) => node.props.title === "People"));
detailView = "";
const cachedTrip = detailQuery.data;
detailQuery = {
  data: cachedTrip,
  isError: true,
  error: new ApiError(500, "Offline"),
};
const staleTripTree = detailTree();
assert.ok(
  nodes(staleTripTree).some((node) => node.type === detailExpenses),
  "A failed background trip refresh must not unmount ledger drafts",
);
assert.ok(
  nodes(staleTripTree).some((node) =>
    node.props.className?.split(" ").includes("trip-summary"),
  ),
);
assert.ok(
  nodes(staleTripTree).some((node) => node.props.error?.message === "Offline"),
);
detailQuery = {
  data: cachedTrip,
  isError: true,
  error: new ApiError(404, "Removed"),
};
assert.match(renderToStaticMarkup(detailTree()), /Trip not found/);
detailQuery = { isPending: true };
assert.match(renderToStaticMarkup(detailTree()), /Loading trips/);
assert.equal(
  nodes(detailTree()).some((node) =>
    node.props.className?.includes("mobile-trip-header"),
  ),
  false,
  "Loading leaves shell navigation available",
);
detailQuery = { isError: true, error: new ApiError(500, "Unavailable") };
assert.match(renderToStaticMarkup(detailTree()), /Trip error/);
assert.equal(
  nodes(detailTree()).some((node) =>
    node.props.className?.includes("mobile-trip-header"),
  ),
  false,
  "Failed loads leave shell navigation available",
);
console.log(
  "Compact trip context, exact bounds, role tools, full mobile name and loading/error navigation passed.",
);

activityFormState = [];
const stagedCost = {
  id: -1,
  description: "Inn",
  currency: "PHP",
  amount_minor: "400000",
  payer_user_id: 0,
  split_mode: "equal",
  shares: [{ user_id: 1 }],
  incurred_on: "2026-10-01",
};
const drafts = nodes(durationForm()).find(
  (node) => node.type?.name === "ActivityExpenseDrafts",
);
assert.equal(
  drafts.props.date,
  "2026-10-01",
  "Costs start on the activity's day",
);
drafts.props.onChange([stagedCost]);
submitted = undefined;
durationForm().props.onSubmit({ preventDefault() {} });
assert.equal(submitted.expense_changes.length, 1);
assert.equal(
  submitted.expense_changes[0].id,
  undefined,
  "Temporary draft IDs never reach the API",
);
assert.equal(submitted.expense_changes[0].description, "Inn");
assert.equal(
  itinerary.activityInput(submitted).expense_changes[0].amount_minor,
  "400000",
);
console.log(
  "Activity saves include staged costs without persisting temporary draft IDs.",
);

activityFormState = [];
const activityAttempts = [];
const retryProps = {
  ...durationProps,
  error: new Error("Response lost after commit"),
  onSubmit: (input, key) => activityAttempts.push({ input, key }),
};
durationForm(retryProps).props.onSubmit({ preventDefault() {} });
nodes(durationForm(retryProps))
  .find((node) => node.props.id === "activity-title")
  .props.onChange({ target: { value: "Edited after failed save" } });
durationForm(retryProps).props.onSubmit({ preventDefault() {} });
nodes(durationForm(retryProps))
  .find((node) => node.type?.name === "ActivityExpenseDrafts")
  .props.onChange([stagedCost]);
durationForm(retryProps).props.onSubmit({ preventDefault() {} });
assert.equal(activityAttempts.length, 3);
assert.equal(activityAttempts[1].input.title, "Edited after failed save");
assert.equal(activityAttempts[2].input.expense_changes.length, 1);
assert.ok(activityAttempts[0].key);
assert.ok(
  activityAttempts.every((attempt) => attempt.key === activityAttempts[0].key),
  "Editing activity fields or costs after a failed save must not create a new submission",
);

// Activity finance steps replace the reader contents and keep the selected activity.
queryMode = "success";
boardActivities = [activity];
uiState = [];
uiRefs = [];
openDetails();
details();
const financeSection = () =>
  nodes(details().props.children).find(
    (n) => typeof n.props.onViewChange === "function",
  );
assert.equal(financeSection().props.view, "overview");
financeSection().props.onViewChange("details");
assert.equal(details().props.title, "Expenses");
assert.equal(details().props.open, true);
assert.doesNotMatch(
  renderToStaticMarkup(details().props.children),
  /Reserve table|Order breakfast|Activity options/,
);
financeSection().props.onViewChange("loans");
assert.equal(details().props.title, "Borrow list");
assert.equal(details().props.backLabel, "Back to expenses");
details().props.onBack();
assert.equal(financeSection().props.view, "details");
details().props.onBack();
assert.equal(financeSection().props.view, "overview");
financeSection().props.onViewChange("personal");
assert.equal(details().props.title, "Expenses");
assert.equal(details().props.backLabel, "Back to activity");
assert.equal(details().props.headerAction, undefined);
assert.equal(details().props.titleAction, false);
assert.equal(
  details().props.footer,
  false,
  "Expenses hide activity management",
);
details().props.onBack();
assert.equal(financeSection().props.view, "overview");
details().props.onOpenChange(false);
details();
openDetails();
details();
assert.equal(
  financeSection().props.view,
  "overview",
  "Reopening an activity starts with its short overview",
);
let backed = false;
const stepDialog = TripDialog({
  title: "Expenses",
  description: "Activity",
  presentation: "detail",
  backLabel: "Back to activity",
  backCloses: false,
  onBack: () => {
    backed = true;
  },
  children: "Expenses",
});
const backButton = nodes(stepDialog).find(
  (n) =>
    n.props.onClick && [n.props.children].flat().includes("Back to activity"),
);
backButton.props.onClick();
assert.equal(backed, true);
assert.equal(
  nodes(stepDialog).some((n) => n.type === dialogParts.Close),
  false,
  "A step Back button does not close the activity window",
);
// Issue #9: a capped field says why input stopped, and only at the limit.
const { LengthHint } = load("src/components/shared/length-hint.tsx");
const hint = (value) =>
  renderToStaticMarkup(
    React.createElement(LengthHint, {
      value,
      max: 200,
      label: "Activity names",
    }),
  );
assert.doesNotMatch(hint("日".repeat(199)), /can be up to/);
assert.match(
  hint("日".repeat(200)),
  /Activity names can be up to 200 characters\./,
);
// Below the limit nothing renders, so the field keeps its container spacing.
assert.equal(hint("日".repeat(199)), "");
assert.match(hint("日".repeat(200)), /role="alert"/);
console.log(
  "Activity finance steps, contextual Back and overview reset passed.",
);
