// Trip templates: list filters, cover choice, day grouping, the date strip,
// what the browse and detail pages show to owners and everyone else, making a
// trip from a template on New trip, and sharing one with everyone.
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createLoader } from "./lib/load.mjs";

const load = createLoader({
  globals: { URLSearchParams, Intl, document: { getElementById: () => null } },
});
const plain = (value) => JSON.parse(JSON.stringify(value));
const text = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|\s+/g, " ")
    .replace(/&#x27;/g, "'")
    .trim();

const calls = [];
const apiMock = {
  ApiError: class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  },
  useApi: () => async (path, init) => {
    calls.push([path, init]);
    return [];
  },
};
const lib = load("src/lib/templates.ts", { "@/lib/api": apiMock });

// ---------- list filters ----------
const api = lib.useTemplatesApi();
await api.list({ scope: "discover", q: "  Kyoto ", days: "medium" });
await api.list({ scope: "mine", q: " ", days: "" });
assert.deepEqual(
  calls.map((call) => call[0]),
  [
    "/api/v1/templates?limit=100&scope=discover&q=Kyoto&days=medium",
    "/api/v1/templates?limit=100&scope=mine",
  ],
);

// ---------- cover suggestion ----------
const base = {
  time_zone: "Asia/Manila",
  name: "Weekend away",
  description: "",
  destination: "Somewhere",
  content: { activities: [], prep: [], costs: [] },
};
assert.equal(lib.suggestCover({ ...base, time_zone: "Asia/Tokyo" }), "temple");
assert.equal(lib.suggestCover({ ...base, name: "El Nido by kayak" }), "coast");
assert.equal(
  lib.suggestCover({
    ...base,
    content: { ...base.content, activities: [{ title: "Hawker stalls" }] },
  }),
  "market",
);
assert.equal(
  lib.suggestCover({ ...base, description: "Temple visits" }),
  "hills",
);
// Temple town is only for Japan, whatever the words say.
assert.notEqual(
  lib.suggestCover({ ...base, name: "Temples of Kyoto" }),
  "temple",
);
for (const [kind] of lib.templateCovers) {
  const { SCENES } = load(
    "src/components/features/templates/template-scenes.ts",
  );
  assert.ok(SCENES[kind], `scene for ${kind}`);
}

// ---------- days, main plans, parts of the day ----------
const plan = (ref, day, start_time, duration_minutes, more = {}) => ({
  ref,
  day,
  start_time,
  duration_minutes,
  title: `Plan ${ref}`,
  category: "Activity",
  place: null,
  checklist: [],
  ...more,
});
const template = {
  id: 9,
  name: "Kyoto winter",
  description: "",
  destination: "Kyoto",
  time_zone: "Asia/Tokyo",
  day_count: 3,
  group_size: 3,
  visibility: "public",
  is_mine: false,
  author: { display_name: "Mika", avatar_url: null },
  cost_each: [{ currency: "JPY", amount_minor: "23000" }],
  content: {
    activities: [
      plan(0, 1, "18:30", 90, { title: "Dinner at Gion", category: "Eating" }),
      plan(1, 1, "11:30", 60, { title: "Check in", category: "Rest" }),
      plan(2, 3, "09:00", 60, { title: "Early" }),
      plan(3, 3, "10:00", 60, { title: "Later" }),
    ],
    prep: [
      {
        ref: 0,
        title: "Book dinner",
        kind: "one_person",
        activity_ref: 0,
        day_offset: null,
        due_offset: null,
      },
      {
        ref: 1,
        title: "Visa",
        kind: "everyone",
        activity_ref: null,
        day_offset: -3,
        due_offset: null,
      },
      {
        ref: 2,
        title: "Pack",
        kind: "everyone",
        activity_ref: null,
        day_offset: null,
        due_offset: null,
      },
    ],
    costs: [
      {
        description: "Hotel",
        currency: "JPY",
        amount_minor: "54000",
        amount_basis: "group",
        activity_ref: 1,
        prep_ref: null,
      },
      {
        description: "Set dinner",
        currency: "JPY",
        amount_minor: "5000",
        amount_basis: "per_person",
        activity_ref: 0,
        prep_ref: null,
      },
    ],
  },
};
const days = lib.templateDays(template);
assert.deepEqual(plain(days.map((d) => d.map((p) => p.ref))), [
  [1, 0],
  [],
  [2, 3],
]);
assert.equal(lib.mainPlan(days[0]).title, "Dinner at Gion");
assert.equal(lib.mainPlan(days[2]).title, "Early", "ties go to the earliest");
assert.equal(lib.mainPlan([]), null);
assert.deepEqual(
  ["11:59", "12:00", "16:59", "17:00"].map((t) => lib.partOfDay(t)),
  ["Morning", "Afternoon", "Afternoon", "Evening"],
);

// ---------- date strip ----------
assert.equal(lib.lastDay("2027-01-15", 5), "2027-01-19");
const wide = lib.dateStrip("2027-01-15", 5, true);
assert.equal(wide.length, 14);
assert.equal(
  wide[0].date,
  "2027-01-11",
  "starts on the Monday of the leaving week",
);
assert.deepEqual(plain(wide.filter((d) => d.inTrip).map((d) => d.date)), [
  "2027-01-15",
  "2027-01-16",
  "2027-01-17",
  "2027-01-18",
  "2027-01-19",
]);
assert.deepEqual(plain(wide.filter((d) => d.first).map((d) => d.date)), [
  "2027-01-15",
]);
const narrow = lib.dateStrip("2027-01-15", 5, false);
assert.equal(narrow.length, 7);
assert.equal(narrow[0].date, "2027-01-14");

// ---------- money ----------
const money = load("src/lib/money.ts");
assert.equal(
  money.costEachLabel([
    { currency: "JPY", amount_minor: "41320" },
    { currency: "PHP", amount_minor: "50000" },
  ]),
  "JPY 41,320 + PHP 500.00",
);
assert.equal(money.costEachLabel([]), "");
// Decimals follow the API, not Intl: browsers give IDR none.
assert.equal(money.templateMoney("IDR", "15000000"), "IDR 150,000.00");
assert.equal(money.templateMoney("KRW", "15000"), "KRW 15,000");

// ---------- components ----------
const Link = ({ href, children, ...props }) =>
  React.createElement("a", { href, ...props }, children);
const Passthrough = ({ children }) =>
  React.createElement(React.Fragment, null, children);
const Hidden = () => null;
let query;
let params = new URLSearchParams();
const replaced = [];
const uiMocks = {
  "@/lib/api": apiMock,
  "next/link": { default: Link },
  "next/navigation": {
    useRouter: () => ({
      replace: (href) => replaced.push(href),
      push: () => {},
    }),
    usePathname: () => "/templates",
    useSearchParams: () => params,
  },
  "next/dynamic": { default: () => Hidden },
  "@tanstack/react-query": {
    useQuery: () => query,
    useMutation: () => ({
      mutate() {},
      reset() {},
      isPending: false,
      error: null,
    }),
    useQueryClient: () => ({}),
  },
  sonner: { toast: { success() {} } },
  "@/components/shared/trip-dialog": { TripDialog: Hidden },
  "@/components/ui/popover": {
    Popover: Passthrough,
    PopoverTrigger: ({ render, children }) =>
      React.cloneElement(render, {}, children),
    PopoverContent: Hidden,
  },
  "@/components/ui/calendar": { Calendar: Hidden },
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
    ].map((name) => [name, Hidden]),
  ),
  "@/components/features/templates/dialogs/template-form-dialog": {
    TemplateFormDialog: Hidden,
  },
};

// Detail: a stranger sees who shared it and no owner menu; the author sees the badge and menu.
const { TemplateDetail } = load(
  "src/components/features/templates/template-detail.tsx",
  uiMocks,
);
query = { data: template, isError: false };
const detail = (t) => {
  query = { data: t, isError: false };
  return renderToStaticMarkup(
    React.createElement(TemplateDetail, { id: t.id }),
  );
};
const strangerView = detail(template);
assert.match(text(strangerView), /Shared by Mika/);
assert.doesNotMatch(strangerView, /More template actions/);
assert.match(
  text(strangerView),
  /planned for 3 people · about JPY 23,000 each/,
);
assert.match(
  strangerView,
  /href="\/trips\/new\?template=9&amp;start=\d{4}-\d{2}-\d{2}"/,
);
// Day 1 shows its plans in time order with per-person costs; a free day says so.
assert.match(
  text(strangerView),
  /Check in .*JPY 18,000 each.*Dinner at Gion .*JPY 5,000 each/,
);
assert.match(text(strangerView), /Day 2: Free day/);
// Prep: its own date, else the day of its plan, else any time.
assert.match(text(strangerView), /Book dinner One person · By Day 1/);
assert.match(text(strangerView), /Visa Everyone · 3 days before/);
assert.match(text(strangerView), /Pack Everyone · Any time/);
assert.match(text(strangerView), /Total per person JPY 23,000/);
const ownerView = detail({ ...template, is_mine: true, visibility: "private" });
assert.match(ownerView, /More template actions/);
assert.match(text(ownerView), /Private template · only you can see it/);
assert.doesNotMatch(text(ownerView), /Shared by/);
// No costs: no cost panel and no "about … each".
const free = detail({
  ...template,
  cost_each: [],
  content: { ...template.content, costs: [] },
});
assert.doesNotMatch(text(free), /Cost breakdown|each/);

// Browse: Discover features the newest; empty results explain themselves.
const { TemplateBrowse } = load(
  "src/components/features/templates/template-browse.tsx",
  uiMocks,
);
const browse = () => renderToStaticMarkup(React.createElement(TemplateBrowse));
query = {
  data: [template, { ...template, id: 10, name: "Penang" }],
  isPending: false,
  isError: false,
};
const discover = browse();
assert.match(text(discover), /Just shared by Mika Kyoto winter/);
assert.match(text(discover), /By Mika Penang/);
assert.match(discover, /aria-pressed="true"[^>]*>Discover/);
params = new URLSearchParams("scope=mine");
const mine = browse();
assert.doesNotMatch(
  text(mine),
  /Just shared by/,
  "Saved by me has no featured card",
);
assert.match(mine, /aria-pressed="true"[^>]*>Saved by me/);
query = { data: [], isPending: false, isError: false };
assert.match(text(browse()), /No templates yet .*Go to your trips/);
params = new URLSearchParams("q=atlantis&days=long");
assert.match(text(browse()), /No trips match .*Clear filters/);
assert.match(browse(), /value="atlantis"/);
assert.match(browse(), /aria-pressed="true"[^>]*>A week or more/);
params = new URLSearchParams();
assert.match(text(browse()), /Nothing shared yet/);

// ---------- New trip from a template ----------
assert.equal(
  lib.inviteProblem("ana", []),
  "Enter an email like name@example.com.",
);
assert.match(
  lib.inviteProblem(" ANA@example.com ", ["ana@example.com"]),
  /already on the list/,
);
assert.match(
  lib.inviteProblem("me@example.com", [], "Me@Example.com"),
  /That’s you/,
);
assert.equal(
  lib.inviteProblem(" paolo@example.com ", ["ana@example.com"]),
  null,
);

// The trip is made first; a failed invite keeps it and names the email.
const startCalls = [];
const startLib = load("src/lib/templates.ts", {
  "@/lib/api": {
    ...apiMock,
    useApi: () => async (path, init) => {
      const body = JSON.parse(init.body);
      startCalls.push([path, body]);
      if (path.endsWith("/trips")) return { trip_id: 42 };
      if (body.email === "paolo@example.com")
        throw new apiMock.ApiError(400, "Invalid invitation");
      return {};
    },
  },
});
const started = await startLib.useTemplatesApi().startTrip(9, {
  start: "2027-01-15",
  name: " Our trip ",
  bringCosts: true,
  emails: ["ana@example.com", "paolo@example.com"],
});
assert.deepEqual(plain(started), {
  trip_id: 42,
  failed: ["paolo@example.com"],
});
assert.deepEqual(plain(startCalls), [
  [
    "/api/v1/templates/9/trips",
    { start_date: "2027-01-15", name: "Our trip", bring_costs: true },
  ],
  [
    "/api/v1/trips/42/invitations",
    { email: "ana@example.com", role: "member" },
  ],
  [
    "/api/v1/trips/42/invitations",
    { email: "paolo@example.com", role: "member" },
  ],
]);

let step = 1;
let mutation;
let companions = {};
const pushed = [];
const toasts = [];
const { NewTripFromTemplate, StartFromTemplate } = load(
  "src/components/features/templates/template-new-trip.tsx",
  {
    ...uiMocks,
    // Static rendering can't click Next, so the step's first state is set here.
    react: {
      ...React,
      useState: (init) => React.useState(init === 1 ? step : init),
    },
    "@auth0/auth0-react": {
      useAuth0: () => ({ user: { email: "me@example.com" } }),
    },
    "next/navigation": {
      ...uiMocks["next/navigation"],
      useRouter: () => ({ push: (href) => pushed.push(href) }),
    },
    "@tanstack/react-query": {
      ...uiMocks["@tanstack/react-query"],
      useQuery: (options) =>
        options.queryKey[0] === "travel-companions"
          ? companions
          : uiMocks["@tanstack/react-query"].useQuery(options),
      useMutation: (options) => {
        mutation = options;
        return { mutate() {}, isPending: false, isSuccess: false, error: null };
      },
      useQueryClient: () => ({ invalidateQueries: async () => {} }),
    },
    sonner: {
      toast: {
        success: (message, options) =>
          toasts.push(["success", message, options]),
        error: (message, options) => toasts.push(["error", message, options]),
      },
    },
  },
);
const newTrip = (t, start = "2027-01-15") => {
  query = { data: t, isError: false };
  return renderToStaticMarkup(
    React.createElement(NewTripFromTemplate, { id: t.id, start }),
  );
};
// Step 1: the template sets the length, so the start picks the end too.
const stepOne = newTrip(template);
assert.match(text(stepOne), /When are you going\?/);
assert.match(text(stepOne), /Kyoto winter 3 days in Kyoto · By Mika Change/);
assert.match(text(stepOne), /Dates\s*Jan 15 – 17, 2027\s*3 days/);
assert.match(text(stepOne), /3 days in Kyoto Trip name/);
assert.match(stepOne, /value="Kyoto winter"/);
assert.match(text(stepOne), /Step 1 of 2/);
assert.match(text(stepOne), /Kyoto · Jan 15 – 17, 2027 · 3 days/);
assert.match(text(newTrip(template, "next week")), /Step 1 of 2/);
// Step 2: invites and the costs switch, which only shows when there are costs.
step = 2;
const stepTwo = newTrip(template);
assert.match(text(stepTwo), /Who’s coming\? Optional/);
assert.match(text(stepTwo), /They’ll join as Members/);
assert.match(
  text(stepTwo),
  /Bring the estimated costs About JPY 23,000 each\. You can edit them later\./,
);
assert.match(text(stepTwo), /Step 2 of 2 .* Back Create trip/);
assert.doesNotMatch(text(stepTwo), /People you’ve travelled with/);
// Past travel companions are offered, never yourself.
companions = {
  data: [
    { user_id: 8, display_name: "Me", email: "ME@example.com" },
    { user_id: 9, display_name: "Maria Cruz", email: "maria@example.com" },
  ],
};
const withCompanions = text(newTrip(template));
assert.match(
  withCompanions,
  /People you’ve travelled with MC Maria Cruz maria@example\.com/,
);
assert.doesNotMatch(withCompanions, /ME@example\.com/);
companions = {};
assert.doesNotMatch(
  newTrip({
    ...template,
    cost_each: [],
    content: { ...template.content, costs: [] },
  }),
  /Bring the estimated costs/,
);
// Results: the trip opens either way; a failed invite says which email and links to People.
await mutation.onSuccess({ trip_id: 42, failed: [] }, ["a@x.co", "b@x.co"]);
await mutation.onSuccess({ trip_id: 43, failed: ["b@x.co"] }, [
  "a@x.co",
  "b@x.co",
]);
assert.deepEqual(pushed, ["/trips/42", "/trips/43"]);
assert.equal(toasts[0][1], "Your trip is ready. 2 people invited.");
assert.equal(toasts[1][0], "error");
assert.equal(
  toasts[1][1],
  "Your trip is ready, but we couldn’t invite b@x.co.",
);
assert.match(
  renderToStaticMarkup(toasts[1][2].action),
  /href="\/trips\/43\?people=open"[^>]*>Open People/,
);
step = 1;

// Under plain New trip: three Discover templates, or nothing when none are shared.
query = {
  data: [1, 2, 3, 4].map((id) => ({ ...template, id, name: `Trip ${id}` })),
};
const below = text(
  renderToStaticMarkup(React.createElement(StartFromTemplate)),
);
assert.match(below, /Or start from a template .*Trip 1.*Trip 2.*Trip 3/);
assert.doesNotMatch(below, /Trip 4/);
assert.match(below, /See all templates/);
query = { data: [] };
assert.equal(renderToStaticMarkup(React.createElement(StartFromTemplate)), "");

// ---------- covers: the author's choice wins; saving sends it ----------
assert.equal(lib.templateCover({ ...base, cover: "snow" }), "snow");
assert.equal(
  lib.templateCover({ ...base, time_zone: "Asia/Tokyo", cover: null }),
  "temple",
);
calls.length = 0;
await api.save(5, { name: " Kyoto ", description: " Food ", cover: "market" });
await api.update(9, { name: "Kyoto", description: "", cover: "hills" });
assert.deepEqual(
  calls.map(([path, init]) => [path, init.method, JSON.parse(init.body)]),
  [
    [
      "/api/v1/trips/5/templates",
      "POST",
      { name: "Kyoto", description: "Food", cover: "market" },
    ],
    [
      "/api/v1/templates/9",
      "PATCH",
      { name: "Kyoto", description: "", cover: "hills" },
    ],
  ],
);

// Save: the cover starts as the suggestion from the trip and its loaded plans.
let formProps;
let saveMutation;
const saveToasts = [];
const invalidated = [];
const { SaveTemplateDialog } = load(
  "src/components/features/templates/dialogs/save-template-dialog.tsx",
  {
    ...uiMocks,
    "@/components/features/templates/dialogs/template-form-dialog": {
      TemplateFormDialog: (props) => {
        formProps = props;
        return null;
      },
    },
    "@tanstack/react-query": {
      useMutation: (options) => {
        saveMutation = options;
        return { mutate() {}, reset() {}, isPending: false, error: null };
      },
      useQueryClient: () => ({
        invalidateQueries: async (filters) => invalidated.push(filters),
        getQueriesData: () => [
          [["trip", 5], [{ title: "Hawker stalls at dusk" }]],
        ],
      }),
    },
    sonner: { toast: { success: (...args) => saveToasts.push(args) } },
  },
);
const trip = {
  id: 5,
  name: "Penang",
  destination: "George Town",
  time_zone: "Asia/Kuala_Lumpur",
};
renderToStaticMarkup(
  React.createElement(SaveTemplateDialog, { trip, open: true, setOpen() {} }),
);
assert.deepEqual(plain(formProps.initialValue), {
  name: "Penang",
  description: "",
  cover: "market",
  visibility: "private",
});
assert.equal(formProps.suggested, "market");
assert.equal(formProps.onlyYou, true);
// Editors get no choice; the trip's owner can share, after checking trip 5.
assert.equal(formProps.canShare, false);
assert.equal(formProps.reviewTripID, 5);
renderToStaticMarkup(
  React.createElement(SaveTemplateDialog, {
    trip,
    open: true,
    setOpen() {},
    canShare: true,
  }),
);
assert.equal(formProps.canShare, true);
await saveMutation.onSuccess({ id: 77, visibility: "private" });
assert.equal(saveToasts[0][0], "Saved. Only you can see it.");
assert.match(
  renderToStaticMarkup(saveToasts[0][1].action),
  /href="\/templates\/77"[^>]*>View/,
);
await saveMutation.onSuccess({ id: 78, visibility: "public" });
// A 409 means the trip changed after the check: its list loads again.
invalidated.length = 0;
saveMutation.onError(new apiMock.ApiError(409, "changed"));
saveMutation.onError(new apiMock.ApiError(500, "down"));
assert.deepEqual(plain(invalidated), [
  { queryKey: ["trip", 5, "template-preview"] },
]);
assert.equal(saveToasts[1][0], "Shared with everyone.");
assert.match(
  renderToStaticMarkup(saveToasts[1][1].action),
  /href="\/templates\/78"[^>]*>View/,
);

// The form: cover preview with Change, the private line, and "Choose a cover".
// States by call order: value, picking, reviewing, left out, stopping.
let stateStart = {};
let stateCall = 0;
const Shown = ({ children }) => React.createElement("div", null, children);
const { TemplateFormDialog } = load(
  "src/components/features/templates/dialogs/template-form-dialog.tsx",
  {
    ...uiMocks,
    react: {
      ...React,
      useState: (init) => {
        const i = stateCall++;
        return React.useState(i in stateStart ? stateStart[i] : init);
      },
    },
    "@/components/ui/alert-dialog": {
      ...Object.fromEntries(
        [
          "AlertDialogCancel",
          "AlertDialogContent",
          "AlertDialogDescription",
          "AlertDialogFooter",
          "AlertDialogHeader",
          "AlertDialogTitle",
        ].map((name) => [name, Shown]),
      ),
      AlertDialog: ({ open, children }) =>
        open ? React.createElement("div", null, children) : null,
    },
    "@/components/shared/trip-dialog": {
      TripDialog: ({ title, description, children, footer }) =>
        React.createElement(
          "div",
          null,
          title,
          " ",
          description,
          children,
          footer,
        ),
    },
  },
);
const form = (extra = {}) => {
  stateCall = 0;
  return renderToStaticMarkup(
    React.createElement(TemplateFormDialog, {
      title: "Save as template",
      description: "Keeps the days.",
      submitLabel: "Save template",
      pendingLabel: "Saving…",
      initialValue: { name: "Kyoto", description: "", cover: "temple" },
      suggested: "temple",
      open: true,
      setOpen() {},
      pending: false,
      error: null,
      onSubmit() {},
      reset() {},
      ...extra,
    }),
  );
};
assert.match(
  text(form({ onlyYou: true })),
  /Temple town Suggested from your plans Change/,
);
assert.match(
  text(form({ onlyYou: true })),
  /Only you will see this template\. Cancel Save template/,
);
assert.doesNotMatch(text(form()), /Only you will see/);
assert.match(
  text(
    form({ initialValue: { name: "Kyoto", description: "", cover: "snow" } }),
  ),
  /Snow Chosen by you/,
);
stateStart = { 1: "coast" };
const picker = form();
assert.match(
  text(picker),
  /^Choose a cover Pick the one that feels most like your trip\./,
);
assert.equal(picker.match(/type="radio"/g).length, 12);
assert.match(picker, /<input[^>]*checked=""[^>]*value="coast"/);
assert.equal(picker.match(/checked=""/g).length, 1);
assert.match(text(picker), /Back Use this cover$/);
stateStart = {};

// ---------- sharing ----------
const priv = { name: "Kyoto", description: "", cover: "temple" };
// Owners choose who can see it; Everyone turns Save into Next when there is a trip to check.
const choice = form({
  canShare: true,
  onlyYou: true,
  reviewTripID: 5,
  initialValue: { ...priv, visibility: "public" },
});
assert.match(
  text(choice),
  /Who can see it\? Only me Nobody else can find it\. Everyone Anyone signed in can find it and use it\. Your name and photo are shown\. Cancel Next$/,
);
assert.match(choice, /<input[^>]*checked=""[^>]*value="public"/);
assert.doesNotMatch(text(choice), /Only you will see/);
// Editing a shared template: the same choice, no check, so it just saves.
assert.match(
  text(
    form({ canShare: true, initialValue: { ...priv, visibility: "public" } }),
  ),
  /Cancel Save template$/,
);
// Editors, and private templates being edited, see only the private line.
const editor = form({
  onlyYou: true,
  reviewTripID: 5,
  initialValue: { ...priv, visibility: "private" },
});
assert.doesNotMatch(text(editor), /Who can see it/);
assert.match(
  text(editor),
  /Only you will see this template\. Cancel Save template$/,
);

// The check: days, then prep, then per-person costs; leaving out an activity takes its children.
const review = {
  time_zone: "Asia/Tokyo",
  day_count: 3,
  group_size: 2,
  content: {
    activities: [
      plan(2, 2, "12:30", 60, { id: 22, title: "Nishiki lunch" }),
      plan(1, 2, "07:30", 60, {
        id: 21,
        title: "Fushimi Inari",
        checklist: ["Bring water", "Return Ana's umbrella"],
      }),
      plan(3, 1, "18:30", 60, { id: 20, title: "Gion dinner" }),
    ],
    prep: [
      {
        id: 31,
        ref: 1,
        title: "Book dinner",
        kind: "one_person",
        activity_ref: 3,
        day_offset: null,
        due_offset: null,
      },
    ],
    costs: [
      {
        id: 41,
        description: "Set dinner",
        currency: "JPY",
        amount_minor: "10000",
        amount_basis: "group",
        activity_ref: 3,
        prep_ref: null,
      },
      {
        id: 42,
        description: "Booking fee",
        currency: "JPY",
        amount_minor: "500",
        amount_basis: "per_person",
        activity_ref: null,
        prep_ref: 1,
      },
    ],
  },
};
const none = lib.nothingLeftOut();
let ex = lib.toggleLeftOut(none, {
  kind: "check",
  id: 21,
  text: "Return Ana's umbrella",
});
assert.deepEqual(plain(ex.checklist), { 21: ["Return Ana's umbrella"] });
assert.deepEqual(
  plain(
    lib.toggleLeftOut(ex, {
      kind: "check",
      id: 21,
      text: "Return Ana's umbrella",
    }).checklist,
  ),
  { 21: [] },
);
ex = lib.toggleLeftOut(ex, { kind: "activity", id: 20 });
const state = (item) => plain(lib.reviewState(ex, review.content, item));
assert.deepEqual(state({ kind: "activity", id: 20 }), {
  kept: false,
  byParent: false,
});
assert.deepEqual(state({ kind: "cost", id: 41 }), {
  kept: false,
  byParent: true,
});
assert.deepEqual(state({ kind: "cost", id: 42 }), {
  kept: true,
  byParent: false,
});
assert.deepEqual(state({ kind: "check", id: 21, text: "Bring water" }), {
  kept: true,
  byParent: false,
});
ex = lib.toggleLeftOut(ex, { kind: "prep", id: 31 });
assert.deepEqual(state({ kind: "cost", id: 42 }), {
  kept: false,
  byParent: true,
});
// Ticking the activity again brings back what it took with it.
assert.deepEqual(
  plain(
    lib.reviewState(
      lib.toggleLeftOut(ex, { kind: "activity", id: 20 }),
      review.content,
      { kind: "cost", id: 41 },
    ),
  ),
  { kept: true, byParent: false },
);

query = { data: review, isSuccess: true, isFetching: false, error: null };
stateStart = {
  2: true,
  3: lib.toggleLeftOut(
    lib.toggleLeftOut(none, {
      kind: "check",
      id: 21,
      text: "Return Ana's umbrella",
    }),
    { kind: "activity", id: 20 },
  ),
};
const checking = form({
  canShare: true,
  reviewTripID: 5,
  initialValue: { ...priv, visibility: "public" },
});
assert.equal(
  text(checking),
  "Check what people will see Untick anything you’d rather keep to yourself. Your own trip won’t change. " +
    "Day 1 Gion dinner Left out " +
    "Day 2 Fushimi Inari 07:30 Bring water Return Ana's umbrella Left out Nishiki lunch 12:30 " +
    "Before you go Book dinner " +
    "Costs, per person Set dinner Left out Booking fee JPY 500 " +
    "Back Share with everyone",
);
assert.equal(checking.match(/type="checkbox"/g).length, 8);
assert.doesNotMatch(checking, /disabled=""[^>]*>Share with everyone/);
// While the list reloads, sharing waits for it.
query = { data: review, isSuccess: true, isFetching: true, error: null };
assert.match(
  form({
    canShare: true,
    reviewTripID: 5,
    initialValue: { ...priv, visibility: "public" },
  }),
  /disabled=""[^>]*>Share with everyone/,
);
assert.equal(checking.match(/disabled=""/g).length, 1);
stateStart = {};

// Sharing names what stays, so items added after the check stay out. Unticked
// here: Gion dinner (taking its cost), Book dinner (taking its fee) and one checklist item.
const keep = lib.keptItems(ex, review.content);
assert.deepEqual(plain(keep), {
  activity_ids: [22, 21],
  prep_ids: [],
  expense_ids: [],
  checklist: { 22: [], 21: ["Bring water"] },
});
assert.deepEqual(plain(lib.keptItems(none, review.content)), {
  activity_ids: [22, 21, 20],
  prep_ids: [31],
  expense_ids: [41, 42],
  checklist: { 22: [], 21: ["Bring water", "Return Ana's umbrella"], 20: [] },
});
// The body sent when sharing, and where the check reads from.
calls.length = 0;
await api.save(5, { ...priv, visibility: "public", keep, fingerprint: "f1" });
await api.update(9, { ...priv, visibility: "private" });
await api.preview(5);
assert.deepEqual(
  calls.map(([path, init]) => [path, init?.body && JSON.parse(init.body)]),
  [
    [
      "/api/v1/trips/5/templates",
      {
        ...priv,
        visibility: "public",
        keep: {
          activity_ids: [22, 21],
          prep_ids: [],
          expense_ids: [],
          checklist: { 22: [], 21: ["Bring water"] },
        },
        fingerprint: "f1",
      },
    ],
    ["/api/v1/templates/9", { ...priv, visibility: "private" }],
    ["/api/v1/trips/5/templates/preview", undefined],
  ],
);

// Sharing after the trip changed: say so above the reloaded list.
query = { data: review, isSuccess: true, isFetching: false, error: null };
stateStart = { 2: true };
const changed = (error) =>
  text(
    form({
      canShare: true,
      reviewTripID: 5,
      initialValue: { ...priv, visibility: "public" },
      error,
    }),
  );
assert.match(
  changed(new apiMock.ApiError(409, "the trip changed")),
  /^Check what people will see .* The trip changed while you were checking\. Check the updated list\. Day 1/,
);
assert.match(
  changed(new apiMock.ApiError(500, "Server down")),
  /Server down Day 1/,
);
stateStart = {};

// Going back to Only me asks before it stops sharing.
stateStart = { 4: true };
const stopping = text(
  form({ canShare: true, initialValue: { ...priv, visibility: "public" } }),
);
assert.match(
  stopping,
  /Stop sharing this template\? Other people won’t find it anymore\. Trips they already made stay theirs\. Keep sharing Stop sharing Cancel Save template$/,
);
stateStart = {};

console.log("Template checks passed.");
