// Run with: node scripts/check-memberships.mjs
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createLoader } from "./lib/load.mjs";
const load = createLoader();
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
let response;
let responses;
let failure;
let calls = [];
const queryClient = Object.fromEntries(
  ["invalidateQueries", "cancelQueries", "removeQueries"].map((method) => [
    method,
    async (options) => calls.push([method, options]),
  ]),
);
const apiModule = {
  ApiError,
  useApi: () => async (path, init) => {
    calls.push([path, init]);
    if (failure) throw failure;
    return responses ? responses.shift() : response;
  },
};
const hooks = {
  ...React,
  useRef: (value) => ({ current: value }),
  useState: (value) => [value, () => {}],
};
const successToasts = [];
const membership = load("src/lib/memberships.ts", {
  sonner: { toast: { success: (message) => successToasts.push(message) } },
  react: hooks,
  "@/lib/api": apiModule,
  "@tanstack/react-query": { useQueryClient: () => queryClient },
});
const owner = {
  user_id: 1,
  display_name: "Alex",
  email: "alex@example.com",
  role: "owner",
};
const other = { user_id: 2, display_name: "Sam", email: null, role: "member" };
const invitation = {
  id: 3,
  trip_id: 7,
  email: "sam@example.com",
  role: "member",
  expires_at: "2030-01-01T00:00:00Z",
  revoked_at: null,
  accepted_at: null,
  declined_at: null,
};
assert.equal(
  membership.participantName({ ...owner, display_name: " " }),
  "Traveler",
);
assert.equal(
  membership.participantName({ ...owner, display_name: " ", email: null }),
  "Traveler",
);
// On trip screens two unnamed people must not both read "Traveler".
assert.equal(membership.memberLabel(owner), "Alex");
assert.equal(
  membership.memberLabel({ ...owner, display_name: " " }),
  "Traveler (alex@example.com)",
);
assert.equal(
  membership.memberLabel({ ...owner, display_name: " ", email: null }),
  "Traveler",
);
for (const [display_name, email, initials] of [
  ["Ana Maria Reyes", null, "AR"],
  ["  cher  ", null, "C"],
  [" ", "sam@example.com", "T"],
  [" ", null, "T"],
  ["😀 Lee", null, "😀L"],
])
  assert.equal(
    membership.participantInitials({ ...owner, display_name, email }),
    initials,
  );
assert.equal(membership.invitationStatus(invitation, 0), "pending");
assert.equal(
  membership.invitationStatus(
    { ...invitation, declined_at: "2029-01-01" },
    Infinity,
  ),
  "declined",
);
assert.equal(
  membership.invitationStatus(invitation, Date.parse(invitation.expires_at)),
  "expired",
);
assert.equal(
  membership.invitationStatus(
    { ...invitation, accepted_at: "2029-01-01" },
    Infinity,
  ),
  "accepted",
);
assert.equal(
  membership.invitationStatus({
    ...invitation,
    accepted_at: "2029-01-01",
    revoked_at: "2029-01-02",
  }),
  "revoked",
);
for (const [hoursLeft, text] of [
  [168, "Expires in 7 days"],
  [167.99, "Expires in 7 days"],
  [145, "Expires in 6 days"],
  [24, "Expires in 1 day"],
  [8, "Expires in 8 hours"],
  [0.5, "Expires in 1 hour"],
])
  assert.equal(
    membership.invitationExpiry(
      invitation,
      Date.parse(invitation.expires_at) - hoursLeft * 3_600_000,
    ),
    text,
  );
for (const [role, expected] of [
  ["owner", [true, true, false]],
  ["editor", [false, true, true]],
  ["member", [false, false, true]],
  ["viewer", [false, false, true]],
  [undefined, [false, false, false]],
]) {
  const allowed = membership.permissions(role);
  assert.deepEqual([allowed.manage, allowed.edit, allowed.leave], expected);
}

const wrap = (tag) =>
  function Primitive({ children }) {
    return React.createElement(tag, null, children);
  };
let invitationQuery;
let membersQuery = {};
let companionQuery = {};
const membershipMocks = {
  "@tanstack/react-query": {
    useQuery: ({ queryKey }) =>
      queryKey[0] === "travel-companions"
        ? companionQuery
        : queryKey[2] === "members"
          ? membersQuery
          : (invitationQuery ?? {}),
  },
  "@/lib/memberships": {
    ...membership,
    useMembershipsApi: () => ({ pending: false }),
  },
  "@/lib/api": apiModule,
  "next/navigation": { useRouter: () => ({}) },
  "@/components/ui/button": {
    Button: ({ children, "aria-label": label }) =>
      React.createElement("button", { "aria-label": label }, children),
  },
  "@/components/ui/input": { Input: wrap("input") },
  "@/components/ui/label": { Label: wrap("label") },
  "@/components/ui/card": Object.fromEntries(
    ["Card", "CardContent", "CardHeader", "CardTitle"].map((key) => [
      key,
      wrap("div"),
    ]),
  ),
  "@/components/ui/select": Object.fromEntries(
    [
      "Select",
      "SelectContent",
      "SelectItem",
      "SelectTrigger",
      "SelectValue",
    ].map((key) => [key, wrap("div")]),
  ),
  "@/components/ui/alert-dialog": {},
  "@/components/shared/trip-states": {},
};
const components = Object.assign(
  {},
  ...["participants", "invite-form", "pending-invitations"].map((file) =>
    load(`src/components/features/memberships/${file}.tsx`, membershipMocks),
  ),
);
for (const role of ["owner", "editor", "member", "viewer", undefined]) {
  const current = role ? { ...owner, role } : undefined;
  const html = renderToStaticMarkup(
    React.createElement(components.Participants, {
      id: 7,
      participants: [owner, other],
      current,
      onFailure: () => {},
    }),
  );
  assert.equal(
    html.includes('aria-label="Role for Sam: member"'),
    role === "owner",
  );
  assert.equal(html.includes("Leave trip"), !!role && role !== "owner");
}

const waitingHtml = (query) => {
  invitationQuery = query;
  return renderToStaticMarkup(
    React.createElement(components.PendingInvitations, {
      id: 7,
      onFailure: () => {},
    }),
  );
};
const waitingInvitation = {
  ...invitation,
  expires_at: new Date(Date.now() + 6 * 86_400_000).toISOString(),
};
const closedInvitations = [
  { accepted_at: "2029-01-01" },
  { declined_at: "2029-01-01" },
  { revoked_at: "2029-01-01" },
  { expires_at: "2020-01-01T00:00:00Z" },
].map((change, index) => ({
  ...waitingInvitation,
  id: 10 + index,
  email: `closed${index}@example.com`,
  ...change,
}));
const waiting = waitingHtml({
  isSuccess: true,
  data: [waitingInvitation, ...closedInvitations],
});
assert.match(waiting, /Waiting to join/);
assert.match(waiting, /sam@example\.com/);
assert.match(waiting, /Expires in 6 days/);
assert.equal((waiting.match(/>Revoke</g) || []).length, 1);
assert.doesNotMatch(
  waiting,
  /closed\d@example\.com/,
  "Only pending invitations are listed",
);
assert.equal(
  waitingHtml({ isSuccess: true, data: closedInvitations }),
  "",
  "Without pending invitations the section disappears",
);
assert.match(waitingHtml({ isPending: true }), /Loading invitations/);
invitationQuery = undefined;
assert.match(
  renderToStaticMarkup(
    React.createElement(components.InviteForm, { id: 7, onFailure: () => {} }),
  ),
  /No email is sent/,
  "The invite form never implies email delivery",
);
// Several emails at once: any separator, order kept, repeats dropped.
assert.deepEqual(
  [...components.parseEmails(" a@x.com, b@x.com;\nA@X.com  c@x.com,, ")],
  ["a@x.com", "b@x.com", "c@x.com"],
);
// Trip setup's chips: bad addresses stay to fix, taken ones are left out, repeats once.
assert.deepEqual(
  JSON.parse(
    JSON.stringify(
      components.addEmails(
        ["a@x.com"],
        "A@x.com, b@x.com nope c@x.com, in@x.com",
        ["IN@x.com", null],
      ),
    ),
  ),
  {
    list: ["a@x.com", "b@x.com", "c@x.com"],
    rest: "nope",
    problem: "Check nope. in@x.com is already on the trip or invited.",
  },
);
assert.deepEqual(
  JSON.parse(JSON.stringify(components.addEmails([], "d@x.com", []))),
  {
    list: ["d@x.com"],
    rest: "",
    problem: "",
  },
);
// A batch stops at the first failure and reports how many went out.
assert.equal(
  await components.inviteEach(
    ["a@x.com", "b@x.com", "c@x.com"],
    async (email) => {
      if (email === "b@x.com") throw new Error("409");
    },
  ),
  1,
  "Only the first invite counts as sent; b and c stay in the box",
);
assert.equal(await components.inviteEach(["a@x.com"], async () => {}), 1);
// Past travel companions show under the email box, minus anyone already in or invited.
companionQuery = {
  data: [
    { user_id: 1, display_name: "Alex", email: "alex@example.com" },
    { user_id: 4, display_name: "Maria Cruz", email: "maria@example.com" },
    { user_id: 5, display_name: "Sam", email: "SAM@example.com" },
  ],
};
membersQuery = { data: [owner] };
invitationQuery = {
  data: [
    {
      ...invitation,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
  ],
};
const picker = renderToStaticMarkup(
  React.createElement(components.InviteForm, { id: 7, onFailure: () => {} }),
);
assert.match(picker, /People you’ve travelled with/);
assert.match(picker, /Maria Cruz/);
assert.match(picker, /maria@example\.com/);
assert.doesNotMatch(picker, /alex@example\.com/, "Members are not suggested");
assert.doesNotMatch(
  picker,
  /SAM@example\.com/i,
  "Pending invitees are not suggested",
);
companionQuery = { data: [] };
assert.doesNotMatch(
  renderToStaticMarkup(
    React.createElement(components.InviteForm, { id: 7, onFailure: () => {} }),
  ),
  /People you’ve travelled with/,
  "No companions, no list",
);
companionQuery = {};
membersQuery = {};
invitationQuery = undefined;

const api = membership.useMembershipsApi(7);
responses = [
  Array.from({ length: 100 }, (_, id) => ({ ...invitation, id })),
  [{ ...invitation, id: 101 }],
];
assert.equal((await api.invitations()).length, 101);
assert.equal(
  calls[0][0],
  "/api/v1/trips/7/invitations?status=pending&limit=100&offset=0",
);
assert.equal(
  calls[1][0],
  "/api/v1/trips/7/invitations?status=pending&limit=100&offset=100",
);
responses = undefined;
calls = [];
response = [owner, other];
await api.members();
assert.equal(calls[0][0], "/api/v1/trips/7/members");
calls = [];
response = { ...invitation, token: "test-token" };
const created = await api.create(" sam@example.com ", "member");
assert.equal(created.token, "test-token");
assert.equal(
  calls[0][1].body,
  JSON.stringify({ email: "sam@example.com", role: "member" }),
);
assert.equal(calls[0][1].headers["Content-Type"], "application/json");
assert.equal(JSON.stringify(calls.slice(1)).includes("test-token"), false);
assert.equal(JSON.stringify(calls[1][1].queryKey), '["trip",7,"invitations"]');
assert.deepEqual(successToasts.splice(0), ["Invitation created."]);
calls = [];
response = other;
await api.updateRole(2, "editor");
assert.deepEqual(successToasts.splice(0), ["Participant role updated."]);
assert.equal(calls[0][1].method, "PUT");
assert.equal(calls[0][1].body, '{"role":"editor"}');
assert.deepEqual(
  calls
    .slice(1)
    .map((call) => JSON.stringify(call[1].queryKey))
    .sort(),
  [
    '["trip",7,"members"]',
    '["trip",7,"prep"]',
    '["trip",7]',
    '["trips"]',
  ].sort(),
);
calls = [];
response = undefined;
await api.transfer(2);
assert.deepEqual(successToasts.splice(0), ["Ownership transferred."]);
assert.equal(calls[0][0], "/api/v1/trips/7/transfer-ownership");
assert.equal(calls[0][1].body, '{"user_id":2}');
calls = [];
await api.remove(2);
assert.deepEqual(successToasts.splice(0), ["Participant removed."]);
calls = [];
await api.remove(2, true);
assert.equal(successToasts.length, 0);
assert.equal(calls[0][1].method, "DELETE");
assert.deepEqual(
  calls.slice(1).map((call) => call[0]),
  ["cancelQueries", "removeQueries", "invalidateQueries"],
);
calls = [];
response = other;
await api.accept(3);
assert.deepEqual(successToasts.splice(0), ["Invitation accepted."]);
assert.equal(calls[0][0], "/api/v1/invitations/3/accept");
assert.equal(calls[0][1].body, undefined);
assert.equal(calls.length, 3);
assert.equal(JSON.stringify(calls[1][1].queryKey), '["invitations"]');
assert.equal(JSON.stringify(calls[2][1].queryKey), '["trips"]');
for (const condition of [
  "wrong email",
  "unverified",
  "expired",
  "revoked",
  "replaced",
  "already used",
  "declined",
]) {
  failure = new ApiError(400, `${condition}: secret-token`);
  await assert.rejects(
    api.accept(3),
    (error) =>
      error.message === membership.acceptanceError &&
      !error.message.includes("secret-token"),
  );
}
failure = undefined;
calls = [];
response = [invitation];
await api.receivedInvitations();
assert.equal(calls[0][0], "/api/v1/invitations");
calls = [];
response = undefined;
await api.decline(3);
assert.equal(calls[0][0], "/api/v1/invitations/3/decline");
assert.equal(calls[0][1].method, "POST");
assert.equal(JSON.stringify(calls[1][1].queryKey), '["invitations"]');
assert.equal(
  calls.length,
  2,
  "Decline refreshes invitations without joining a trip",
);
assert.deepEqual(successToasts.splice(0), ["Invitation declined."]);
for (const action of [api.accept, api.decline]) {
  failure = new ApiError(404, "private details");
  calls = [];
  await assert.rejects(
    action(3),
    (error) => error.message === membership.acceptanceError,
  );
  assert.equal(
    JSON.stringify(calls[1][1].queryKey),
    '["invitations"]',
    "Stale actions refresh the inbox",
  );
}
for (const status of [403, 404, 409]) {
  calls = [];
  failure = new ApiError(status, "State changed");
  await assert.rejects(api.updateRole(2, "viewer"));
  assert.ok(
    calls.some(
      (call) =>
        call[0] === "invalidateQueries" &&
        JSON.stringify(call[1].queryKey) === '["trip",7,"members"]',
    ),
  );
}
failure = undefined;
calls = [];
assert.equal(
  successToasts.length,
  0,
  "Rejected membership updates do not announce success or expose tokens",
);
let finish;
response = new Promise((resolve) => {
  finish = resolve;
});
const first = api.transfer(2);
await api.transfer(2);
assert.equal(
  calls.length,
  1,
  "Repeated submissions are blocked before the next render",
);
finish();
await first;
assert.deepEqual(
  successToasts.splice(0),
  ["Ownership transferred."],
  "A duplicate submission emits just one success toast",
);

let errorStatus = 409;
const realApi = load(
  "src/lib/api.ts",
  {
    react: { useCallback: (callback) => callback },
    "@auth0/auth0-react": {
      useAuth0: () => ({
        getAccessTokenSilently: async () => "fake-access-token",
      }),
    },
    "@tanstack/react-query": { useQueryClient: () => queryClient },
  },
  {
    Headers,
    fetch: async () =>
      new Response(
        JSON.stringify({ error: "transfer ownership before leaving" }),
        { status: errorStatus },
      ),
  },
);
await assert.rejects(
  realApi.useApi()("/api/v1/trips/7/members/1"),
  (error) =>
    error.status === 409 &&
    error.message === "Transfer ownership before leaving",
);
errorStatus = 403;
await assert.rejects(
  realApi.useApi()("/api/v1/trips/7"),
  (error) =>
    error.message === "You do not have permission to access this resource.",
);
errorStatus = 404;
await assert.rejects(
  realApi.useApi()("/api/v1/trips/7"),
  (error) => error.message === "The requested resource was not found.",
);
const received = {
  id: 3,
  trip_id: 7,
  trip_name: "Cebu together",
  destination: "Cebu City",
  start_date: "2026-11-07",
  end_date: "2026-11-08",
  role: "member",
  inviter_name: "Alex",
  expires_at: "2030-01-01T00:00:00Z",
};
let profile = {
  isSuccess: true,
  data: { email: "sam@example.com", email_verified: true },
};
let inboxResult = { data: [received] };
let inboxOptions;
let actionState = null;
let focused = 0;
let nextActionError;
const navigation = [];
const pageActions = [];
const pageApi = {
  pending: false,
  error: null,
  receivedInvitations: () => {},
  accept: async (id) => {
    pageActions.push(["accept", id]);
    if (nextActionError) throw nextActionError;
    return other;
  },
  decline: async (id) => {
    pageActions.push(["decline", id]);
    if (nextActionError) throw nextActionError;
    inboxResult = { data: [] };
  },
};
const inboxPage = load("src/app/invitations/page.tsx", {
  react: {
    ...React,
    useRef: () => ({ current: { focus: () => focused++ } }),
    useState: () => [
      actionState,
      (value) => {
        actionState = value;
      },
    ],
  },
  "@/lib/api": apiModule,
  "@/lib/memberships": {
    invitationExpiry: membership.invitationExpiry,
    useMembershipsApi: () => pageApi,
  },
  "@/lib/trips": { formatTripDates: (start, end) => `${start} – ${end}` },
  "next/navigation": {
    useRouter: () => ({ replace: (path) => navigation.push(path) }),
  },
  "@tanstack/react-query": {
    useQuery: (options) => {
      if (options.queryKey[0] === "me") return profile;
      inboxOptions = options;
      return inboxResult;
    },
  },
  "@/components/ui/button": {
    Button: ({ children, ...props }) =>
      React.createElement("button", props, children),
  },
  "@/components/shared/trip-states": {
    TripError: ({ error }) =>
      React.createElement("p", { role: "alert" }, error.message),
  },
}).default;
function elements(node, type) {
  if (!React.isValidElement(node)) return [];
  return [
    ...(node.type === type ||
    (type === "button" && typeof node.props.onClick === "function")
      ? [node]
      : []),
    ...React.Children.toArray(node.props.children).flatMap((child) =>
      elements(child, type),
    ),
  ];
}
const pageHtml = () => renderToStaticMarkup(inboxPage());
assert.match(pageHtml(), /Cebu together/);
assert.match(pageHtml(), /Cebu City/);
assert.match(pageHtml(), /Invited by Alex/);
assert.match(pageHtml(), /Join as member/);
// Same relative wording as the trip's pending invitations, not a raw timestamp.
assert.match(pageHtml(), /Expires in [\d,]+ days</);
assert.equal(inboxOptions.enabled, true);
assert.doesNotMatch(pageHtml(), /token/i);
await elements(inboxPage(), "button")[0].props.onClick();
// Event handlers dispatch asynchronously; let their continuation complete.
await new Promise(setImmediate);
assert.deepEqual(pageActions.splice(0), [["accept", 3]]);
assert.deepEqual(navigation.splice(0), ["/trips/7"]);
actionState = null;
await elements(inboxPage(), "button")[1].props.onClick();
await new Promise(setImmediate);
assert.deepEqual(pageActions.splice(0), [["decline", 3]]);
assert.equal(navigation.length, 0);
assert.equal(focused, 1);
assert.match(pageHtml(), /No pending invitations/);
inboxResult = { data: [received] };
nextActionError = new Error("Try again");
await elements(inboxPage(), "button")[0].props.onClick();
await new Promise(setImmediate);
assert.equal(navigation.length, 0, "Failed acceptance does not navigate");
assert.equal(actionState, null, "Failed actions can be retried");
pageApi.pending = true;
assert.ok(
  elements(inboxPage(), "button").every((button) => button.props.disabled),
);
await elements(inboxPage(), "button")[0].props.onClick();
assert.equal(pageActions.length, 1, "Pending actions cannot submit again");
pageApi.pending = false;
profile = {
  isSuccess: true,
  data: { email: "sam@example.com", email_verified: false },
};
assert.match(pageHtml(), /Verify sam@example.com/);
assert.equal(inboxOptions.enabled, false);
assert.doesNotMatch(pageHtml(), /Cebu together|Auth0/);
profile = { isSuccess: true, data: { email: null, email_verified: true } };
assert.match(pageHtml(), /Your account has no email address/);
profile = { isPending: true };
assert.match(pageHtml(), /Checking your email/);
profile = { isError: true, error: new Error("Profile unavailable") };
assert.match(pageHtml(), /Profile unavailable/);
profile = {
  isSuccess: true,
  data: { email: "sam@example.com", email_verified: true },
};
inboxResult = { isPending: true };
assert.match(pageHtml(), /Loading invitations/);
inboxResult = { isError: true, error: new Error("Inbox unavailable") };
assert.match(pageHtml(), /Inbox unavailable/);
// Issue #8: a failed /me says so instead of silently hiding owner tools.
const stub = (name) =>
  function Stub() {
    return React.createElement("i", null, name);
  };
const { TripPeopleDialog } = load(
  "src/components/features/trips/dialogs/trip-people-dialog.tsx",
  {
    "@/components/features/memberships/invite-form": {
      InviteForm: stub("invite"),
    },
    "@/components/features/memberships/qr-invite": {
      QrInvite: stub("qr"),
    },
    "@/components/features/memberships/participants": {
      Participants: stub("participants"),
    },
    "@/components/features/memberships/pending-invitations": {
      PendingInvitations: stub("pending"),
    },
    "@/components/shared/trip-dialog": { TripDialog: wrap("section") },
    "@/components/shared/trip-states": {
      TripError: ({ title, retry }) =>
        React.createElement("b", null, title, retry && " Try again"),
    },
    "@/components/ui/button": { Button: wrap("button") },
  },
);
const peopleHtml = (me, canManage) =>
  renderToStaticMarkup(
    React.createElement(TripPeopleDialog, {
      id: 7,
      members: { isSuccess: true, data: [owner, other] },
      me: { ...me, refetch: async () => {} },
      current: undefined,
      canManage,
      peopleOpen: true,
      setPeopleOpen: () => {},
      setPermissionBlocked: () => {},
      handleFailure: () => {},
    }),
  );
const meFailed = peopleHtml(
  { isError: true, error: new ApiError(503, "x") },
  false,
);
assert.match(meFailed, /Your account couldn&#x27;t load\. Try again/);
assert.match(meFailed, /participants/);
const meLoaded = peopleHtml({ isSuccess: true, data: { id: 1 } }, true);
assert.doesNotMatch(meLoaded, /couldn/);
assert.match(meLoaded, /participants.*pending.*invite.*qr/);
// A failed refetch keeps the last known user, so no error replaces the tools.
assert.doesNotMatch(
  peopleHtml({ isError: true, error: new Error("x"), data: { id: 1 } }, true),
  /couldn/,
);
// Join codes: owner calls, the public preview, and the QR helper.
failure = undefined;
calls = [];
response = {
  role: "member",
  token: "t".repeat(43),
  expires_at: "2030-01-01T00:00:00Z",
};
const joinApi = membership.useMembershipsApi(7);
assert.equal((await joinApi.joinLink()).token.length, 43);
assert.equal(calls[0][0], "/api/v1/trips/7/join-link");
// The fake api fails every call while `failure` is set, so 404 then POST fails too.
failure = new ApiError(404, "missing");
calls = [];
await assert.rejects(joinApi.joinLink());
assert.equal(calls[1]?.[1]?.method, "POST", "No active code makes one");
assert.equal(
  calls[1][1].body,
  JSON.stringify({ role: "member" }),
  "The code it makes joins people as members",
);
failure = new ApiError(500, "broken");
await assert.rejects(joinApi.joinLink(), (error) => error.status === 500);
failure = undefined;
calls = [];
await joinApi.createJoinLink("viewer", "New join code ready.");
assert.equal(calls[0][0], "/api/v1/trips/7/join-link");
assert.equal(calls[0][1].method, "POST");
assert.equal(calls[0][1].body, JSON.stringify({ role: "viewer" }));
assert.equal(
  JSON.stringify(
    calls
      .filter(([name]) => name === "invalidateQueries")
      .map(([, o]) => o.queryKey),
  ),
  JSON.stringify([["trip", 7, "join-link"]]),
  "Making or resetting a code refreshes only the code",
);
calls = [];
response = { user_id: 9, role: "member" };
await joinApi.join("a".repeat(43));
assert.equal(
  calls[0][0],
  "/api/v1/join",
  "The code travels in the body, not the path",
);
assert.equal(calls[0][1].method, "POST");
assert.equal(calls[0][1].body, JSON.stringify({ token: "a".repeat(43) }));
assert.ok(
  calls.some(
    ([name, o]) => name === "invalidateQueries" && o.queryKey[0] === "trips",
  ),
);
assert.equal(
  membership.joinUrl("abc", "https://app.example"),
  "https://app.example/join/abc",
);

const fetched = [];
let previewStatus = 200;
const publicMembership = load(
  "src/lib/memberships.ts",
  {
    sonner: { toast: { success() {} } },
    react: hooks,
    "@/lib/api": apiModule,
    "@tanstack/react-query": { useQueryClient: () => queryClient },
  },
  {
    fetch: async (url, init) => {
      fetched.push([url, init]);
      return {
        status: previewStatus,
        ok: previewStatus < 400,
        json: async () => ({ trip_id: 7 }),
      };
    },
  },
);
assert.equal(
  (await publicMembership.fetchJoinPreview("secret".padEnd(43, "x"))).trip_id,
  7,
);
assert.equal(fetched[0][0], "/api/v1/join/preview");
assert.ok(
  !fetched[0][0].includes("secret"),
  "The preview request never puts the code in the URL",
);
assert.equal(
  fetched[0][1].headers.Authorization,
  undefined,
  "The preview sends no credentials",
);
previewStatus = 404;
assert.equal(await publicMembership.fetchJoinPreview("x".repeat(43)), null);
previewStatus = 500;
await assert.rejects(
  publicMembership.fetchJoinPreview("x".repeat(43)),
  (error) => error.status === 500,
);

const { qrPath, qrSvg } = load("src/lib/qr.ts", {});
const code = qrPath("https://example.com/join/" + "a".repeat(43));
assert.ok(
  code.size >= 29 && (code.size - 17) % 4 === 0,
  "A valid QR grid size",
);
assert.equal(code.d.match(/M/g).length > 100, true);
assert.match(qrSvg("https://example.com"), /^<svg[^>]+viewBox="-2 -2 /);

const nextConfig = load("next.config.ts", {}, { process: { env: {} } }).default;
const redirects = await nextConfig.redirects();
assert.equal(redirects[0].source, "/invitations/accept");
assert.equal(redirects[0].destination, "/invitations");
assert.equal(redirects[0].permanent, false);
console.log(
  "Membership permissions, participant controls, statuses, requests, cache updates, and safe acceptance errors passed.",
);
