# Travel Planner web

Next.js frontend using TypeScript, Tailwind, shadcn/Base UI, Auth0, and TanStack
Query. This is an independent npm/Git project; checks need no API checkout.

## Run locally

Use Node **22.23.2** from [.nvmrc](.nvmrc) and npm (with nvm, run `nvm use 22.23.2`).
Install dependencies with the committed lockfile:

```bash
npm ci
```

Copy [.env.example](.env.example) to `.env.local` only if you do not already have
local settings, then replace the Auth0 placeholders. Create an Auth0 **Single
Page Application** and allow `http://localhost:3010` in Allowed Callback URLs,
Allowed Logout URLs, and Allowed Web Origins. The audience must match the API's
`AUTH0_AUDIENCE`. No Auth0 client secret belongs in this project.

```bash
npm run dev
```

Open `http://localhost:3010`. Authenticated trip workflows need a running API;
`API_BASE_URL` defaults to `http://127.0.0.1:8080`. The browser calls relative
`/api/*` URLs, which Next.js proxies to that server. Public Auth0 values are
embedded at build time; restart development or rebuild after changing them.
Auth0 access tokens use memory storage. Missing Auth0 settings show a setup
message rather than enabling authenticated features.
On reload, Auth0 first attempts to restore the session silently. If the SDK's
previous-login cookie is present but silent restoration fails (for example, when the
browser blocks third-party cookies), the app makes one top-level login redirect
and returns to the same path, query, and fragment. An active Auth0 session can
complete that redirect without asking for credentials. Expired sessions still
require login; new visitors and failed callbacks do not trigger recovery.

For a branded login, set the tenant **Friendly Name** to “Travel Planner” under
Auth0 **Settings → General** and configure the logo and colors under
**Branding → Universal Login**. The application name should also be “Travel
Planner”; its application logo is separate from the tenant-wide login logo.
For the first-party web app and its custom API, an administrator can review
**Applications → APIs → [API] → Settings → Access Settings → Allow Skipping User
Consent**. This is an Auth0 tenant permission decision, not a client-side
`prompt` setting. Auth0 may still show a confirmation prompt for a localhost
callback. See Auth0's [Universal Login customization](https://support.auth0.com/center/s/article/universal-login-page-customization),
[consent guidance](https://support.auth0.com/center/s/article/Disable-the-consent-screen-for-login-into-Auth0-applications),
and [friendly-name guidance](https://support.auth0.com/center/s/article/How-to-Change-the-Tenant-Name-Displayed-in-Self-Service-SSO-Setup-Ticket).

## Trip expenses

Open an activity from the itinerary for a short overview: expense total, your share, Notes, and To do.
**View expenses** opens one Expenses screen with **All expenses** and **My expenses** tabs:
**All expenses** lists the activity's costs and their **View payments** screens;
**My Expenses** shows your shares, settled-share Paid total, amounts to pay,
reimbursements, and borrowed money for that activity. Back returns to the
previous view inside the activity window. Existing activity expense links remain
supported. Currency totals stay separate. **Expenses** in the trip header (desktop) or
trip menu (mobile) opens `/trips/{id}/expenses`, with **Group** and **Personal** modes.

**Group** lists every shared expense with per-currency totals, filters, payment
progress and details; owners and editors add, edit, pay and delete there. Its totals
exclude loans. **Personal** shows your share of shared costs, private expenses visible
only to their creator, and money you lent. Private costs stay out of every shared
total. Viewers manage their own private
expenses but not shared costs, payments or loans. **Balances and history** keeps
borrowed money, reimbursements, repayment corrections and unallocated receipts.
Costs without an activity, including those kept after deleting an activity or Prep
task, are ordinary Group rows with the usual permissions. Owners and editors can put
one on an activity later: edit it on the Expenses page, or choose **Add expense →
Existing expense** inside the activity.

**Create trip** is step 1 of 5 (Trip, People, Plan, Prep, Costs). It saves the
trip, then opens the optional steps at `/trips/{id}/setup`, ending in a review. A
trip started from a template takes the same steps, with the template's plans, tasks
and costs already listed. Each row saves when it is added; people are invited when
People continues. Costs added there are estimates, split evenly by everyone on the
trip and split again as people join. This needs the trip field `currency` (API
migration `00032`) and an API that lets an estimate be replaced, so
release the API first. `scripts/check-setup.mjs` covers the steps.

Members, owners, and editors can **Record money lent** to one other active trip
participant through **Add borrow** in the activity's **Borrow list**, always the
last entry in detailed expenses. The signed-in user is always the lender; this
list shows only their loans, with one row per loan, including paid loans.
Loans do not increase activity spending, expense shares, or the personal Paid
total. Only the recipient can **Mark as paid**, for the full outstanding balance
or a partial amount. **Undo** reverses the latest active repayment with a reason
and confirmation. Shared loan history and financial corrections remain under
**History and corrections** in detailed expenses; reverse repayment receipts
before removing a mistaken loan. Viewers cannot record loans or repayments.

Activity creation and editing include an optional Expenses section. Add or edit
costs in a local draft, then **Save activity** commits the activity and cost
changes atomically. Failed saves preserve the whole draft; retries reuse the
same submission key.
Editing after a failed save keeps that key too. If the original save completed,
an edited retry returns a conflict; check the saved record before starting again.

Owners/editors plan per-person or group costs, equal/custom shares, and an optional
coverer/amount. Activity drafts and existing-expense edits keep coverage as a plan,
with no payment or debt. Saving a new expense directly from an activity or Prep
task also records its reservation payment. Editors separately
confirm business payments, including deposits, multiple payers, and member-specific
payments. Default coverage pays the payer's own share first, then other shares.

Each cost opens its own payment screen; custom splitting also has a separate
step. Reservation and paid-cost edit previews come from the API.
Member tracking separates Share, Paid, and Remaining, including amounts still owed
to a business and named members. Only the reimbursement recipient can **Mark
received**. Owners/editors and recipients may correct/reverse existing receipts
with a reason; Receipt history shows the actor and before/after amounts.
Viewers remain read-only. There is no payment submission queue or payment provider.

Paid-cost edits preview the same payment adjustments and balances as the save,
including changes to a linked purchase payment; excess coverage is shown as credit.
Unassigned costs, removed activity names, former members,
existing loans, and historical unallocated receipts remain accessible. Editors can
associate old receipts without recording another payment. Covered-food entry is
deferred. Idempotency keys survive uncertain save failures.

Money uses BigInt and integer minor-unit strings. Apply API migrations through
`00018_activity_versions.sql` before using this web version.
`scripts/check-expenses.mjs` covers calculations, planned coverage, member-specific
payments, permissions, adjustment previews, failed-save recovery, retries, the Group
and Personal pages, and private-expense isolation from the shared ledger cache.

## Trip prep

**Prep** in the trip header or trip menu opens `/trips/{id}/prep`, the group's task list. It
uses `/api/v1/trips/{tripID}/prep-tasks`, so run the API with migrations through
`00031_prep_task_due_date.sql` applied; an older API rejects the `due_date` the app
sends with every task save. Tasks are separate from activity to-dos and come in
two kinds:

- **One person does it:** assigned by an owner or editor, or claimed by anyone
  taking part, and done once that person finishes it.
- **Everyone does it:** each person ticks their own, and the task shows "3 of 5
  ready" and who is left.

A task can also name an activity on the trip, one of the trip's days, or both.
Deleting the activity keeps the task. If the trip's dates later move, a saved date
outside them still shows and can be kept, but any new date must fit the trip.

Owners and editors add, edit, and delete tasks, and can reopen a finished
one-person task. Edit also changes who's on an unfinished task; switching between
one person and everyone starts it over (needs the API's optional `kind` on edit). Members claim, tick, and finish their own. Viewers can read the
list, but aren't counted and can't take tasks. The API computes counts and assignees
on each read, so people joining, leaving, or changing role need no Prep writes. There
are no live updates: other people's changes appear when the list next refetches.

`src/lib/prep.ts` holds the types and `usePrepApi`. Mutations send only a 403 to the
trip page's failure handler; a 404 or 409 means the task moved on, so the section
shows a notice and refetches. `scripts/check-prep.mjs` covers the hook, rows for each
role and task state, dialogs, and the section.

## Project map and conventions

| Location                  | Responsibility                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app`                 | App Router routes, layouts, providers, and shared theme                                                                                                           |
| `src/components/features` | One folder per feature: `account`, `landing`, `trips`, `itinerary`, `expenses`, `prep`, `memberships`. Modals live in `dialogs/`, right-side panels in `drawers/` |
| `src/components/shared`   | UI used by more than one feature, including the `TripDialog` shell                                                                                                |
| `src/components/ui`       | Repo-owned shadcn/Base UI primitives                                                                                                                              |
| `src/lib`                 | API hooks, hand-maintained payload types, permissions for UI, and time helpers                                                                                    |
| `scripts`                 | Focused regression checks, contrast checks, and MapLibre worker copying                                                                                           |

Use TanStack Query for remote state and local React state for UI state. Follow
existing query keys and mutation invalidation. All authenticated requests go
through `useApi`; the Go API remains responsible for data and authorization.
There is no generated OpenAPI client. Update affected types, requests, and
checks together when coordinating a contract change.

Use access tokens, not ID tokens or decoded claims, for API access; `/api/v1/me`
is the API user record. The API refreshes email/verification from validated token
claims or the issuer's subject-matched `/userinfo` response when `openid` tokens
omit email claims. After verifying an email, sign out and sign in again to obtain
fresh profile data. Display name is initialized at creation; users change it with
`PATCH /me` on the dedicated `/profile` page, after which sign-in no longer overwrites it. The account menu links to this page and keeps Log out available. The profile photo
(nullable `avatar_url`) is shrunk in the browser to a 512 px JPEG and sent to
`PUT /me/avatar`; `DELETE /me/avatar` removes it. Handle nullable email and empty
display names. The API's 503 messages are shown as written; other 5xx stay generic. Auth0 callbacks return only to validated local paths.
A 401 clears cached application data and starts reauthentication; logout also
clears user data. A 204 has no JSON body. Show safe 403 permission feedback,
generic 404 for hidden resources, and refresh affected data on 409 conflicts.

Resolve the caller's UI role from `/me` and the participant list; hide privileged
controls until that role is known and refetch permissions after stale-access
failures. Do not optimistically change ownership or roles. Transfer confirmation
names the recipient and explains that the current owner becomes an editor.
Successful transfer refreshes participant, trip, and trip-list data; leaving
clears the affected trip cache and returns to the list.

Invitations appear at `/invitations` for the signed-in user's matching verified
email; the old `/invitations/accept` page redirects there. The inbox shows pending,
unexpired invitations, including those created before signup, with a limited
trip summary. Accept by invitation ID, refresh invitations and trips, then open
the trip ID from the inbox summary. Decline by ID, refresh the inbox, and remain
there. Unavailable invitations use the same safe message and refresh the list.
Block duplicate submissions and retain retry controls for recoverable failures.

Owners invite one or more emails at once (one `POST` each, in order; everyone
joins as Member and roles change later) without copying tokens. Creation/revocation
refreshes the owner's pending list, loading every page with `status=pending`.
Closed history cannot hide pending invitations. Owners can
invite again after a decline. Invitations expire after seven days. No email notification is sent.
Verification changes require signing out and back in to refresh access-token
claims. Never expose cached invitation summaries before verification succeeds.
The API retains token acceptance for existing clients, but the web UI never
shows or stores raw tokens. Keep the existing mutation hooks and query keys.

Owners can also share a **join code** from the People dialog. The code is a link
at `/join/<code>` that makes whoever opens it, signed in with a verified email, a
member. The dialog makes a member code the first time it opens without an active
one; a code expires after seven days (a new one is then made on the next open) and
Reset code replaces it. `/join/[token]` is outside the Trips layout so it works signed
out: it shows a public trip preview (`POST /api/v1/join/preview`), then sends
people to sign in or sign up and back to the same URL. Unlike invitation tokens,
the owner's own code is read back (`GET /trips/{id}/join-link`) to draw the QR.
Send the code only in request bodies, never API URLs, and keep it out of logs.

Read the [UI/UX guide](docs/ui-ux.md) for component conventions, approved design decisions,
and UI review. Reuse primitives before adding one; the shadcn configuration is
in `components.json`. New shadcn primitives belong in `src/components/ui`;
feature compositions belong outside that directory.

### Schedule behavior

- Trips use a resolved city, region (island, province/state) or country
  destination. The API derives destination text and IANA time zone from that
  place.
- Trips support inclusive `start_date`/`end_date`, including same-day trips.
  Optional `starts_at`/`ends_at` must be supplied together as ordered instants.
- Activities always have exact UTC start/end instants and use the trip zone.
  Date-only trips bound both local endpoint dates; precise trips bound the
  entire activity interval. Trip edits excluding saved activities return 409 with
  the affected activities; Trip settings suggests a free time for each, or
  a shorter span for overnight stays (`src/lib/trip-moves.ts`), and resends the edit with `move_activities` and
  `delete_activity_ids` to save everything together.
- Existing instants survive zone changes; do not reinterpret them as device
  local time. Use `src/lib/activity-time.ts` for Temporal conversions, missing
  daylight-saving times, repeated-hour choices, and saved precision.
- The itinerary groups activities by their start date in the trip zone and
  loads every page within its requested date window. Owners/editors can write;
  all participants can read. Adding an activity or changing its time never overlaps
  another: the API answers 409 with `schedule_conflicts` (or `no_room`), the user confirms
  the later times, and the save goes again with `move_activities`. Stays of 12 hours or
  more overnight are exempt. Trip date changes and templates can still leave overlaps.
- Send input fields only. IDs, creator identity, and audit fields come from
  the API; retain the existing cancellation and cache invalidation behavior.
- Activities have a category and an ordered to-do list. The activity form
  offers Rest, Eating, Travel, Activity, or Custom without changing time defaults.
  Custom labels belong to individual entries; existing Sleeping labels remain editable.
- Category/item text is trimmed and limited to 100/200 characters; lists allow
  at most 50 items. Owners/editors add, rename, or remove items in the activity
  form. Compact cards open a details dialog with notes, creator, and a plain
  to-do list for every participant. Entries default to Activity with an empty list.
- The API still stores items as `{text, done}`. Completion is hidden; existing
  values survive edits and new items use `done: false`. No migration is needed.
- The API preserves category/checklist on PUT when omitted or null; explicit
  `[]` clears saved items. The web form sends both fields. Concurrent form
  edits retain the existing last-save-wins behavior.

## Verification

```bash
npm run check
```

| Command                | Coverage                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run format`       | Format source, scripts, configuration, and docs with Prettier                                           |
| `npm run format:check` | Check formatting without changing files                                                                 |
| `npm run lint`         | Existing Next.js/TypeScript ESLint rules                                                                |
| `npm run typecheck`    | Next route type generation and strict TypeScript                                                        |
| `npm test`             | Auth, membership, itinerary/DST, light-theme contrast, Prep, expense, template, and CSS browser scripts |
| `npm run build`        | Production compilation and prerendering                                                                 |
| `npm start`            | Serve an existing production build                                                                      |

Prettier uses its default style from `.prettierrc.json` and skips Git-ignored
files plus the exclusions in `.prettierignore`. Run `npm run format` before
committing; `npm run check` and CI also check formatting. Editors with Prettier
support use the same local version and configuration.

The regression scripts use mocks/static rendering, not an authenticated browser
or a live API. Run an individual `node scripts/check-*.mjs` file for focused
feedback. UI changes also need the browser checks in the UI/UX guide.

`npm test` ends with `scripts/check-browser.mjs`, which serves a production
build on port 3100 (`BROWSER_CHECK_PORT` overrides it), builds first when
`.next` holds none, and runs the exported function in
`scripts/check-css-browser.mjs` in bundled Chromium. That check covers the
preview and landing page at 320, 390 and 1440px, the repayment amount font
size, drawer bounds, keyboard focus, reduced motion and high contrast. It needs
the browser from `npx playwright install chromium`, which `npm ci` does not
download; CI installs it in its own step. `npm run check` builds before testing
so the two share one build.

`npm run e2e` is a separate live end-to-end run, not part of `npm run check`.
It signs in to the running app with the Auth0 test accounts in `account.md`
(next to this repository; `E2E_ACCOUNTS` overrides it), builds a sample
5-day Siargao trip with two invited people, prep tasks and expenses, then
checks invitations, roles, prep, expense totals, repayments, personal expenses,
templates, the "People you’ve travelled with" list, mobile People, the optional
steps after Create trip and the Edit plan board. Every
phase skips sample data that already exists, so it can be re-run; each run
removes and re-invites the sample member once, and the setup and Edit plan phases delete
the trips and activities they make. It needs the API running
(`E2E_API=http://127.0.0.1:8081` reroutes `/api` to another API) and the
bundled Chromium. Screenshots and snapshots go to the Git-ignored
`.scratch/e2e/`. Run one phase with `node scripts/e2e/phase<N>-*.mjs`.

The remaining browser checks stay manual. For shared dialog motion, run the
exported function in `scripts/check-dialog-browser.mjs` with a Playwright Page
and the running app's base URL. It checks drawer and menu-sheet entrances, exits, focus return,
tall-sheet handle dragging, and reduced motion at 320, 390, and 1440px using
the public expense preview.
Development/build automatically copy MapLibre workers into ignored
`public/maplibre/`; never commit generated copies.

[GitHub Actions](.github/workflows/check.yml) runs `npm ci`, installs Chromium,
and runs the same check command independently on pushes and pull requests. Its Auth0 placeholders
validate building, not login. The app self-hosts Manrope through `next/font/local`,
with its license in `src/app/fonts/OFL.txt`; builds do not download fonts.
Network failures must be reported, not bypassed by weakening checks.

## Working with a coding agent

Start the agent in this repository. [AGENTS.md](AGENTS.md) is the shared
instruction entry point; [CLAUDE.md](CLAUDE.md) imports it for Claude.

For example: "Fix the activity save error; preserve entered values and add a
focused regression check." The workflow is: describe the outcome, let the
agent read relevant guidance/code, make a focused change, run checks, review
the diff, report evidence and gaps, then review the result yourself.

The project skill [travel-web-change](.agents/skills/travel-web-change/SKILL.md)
helps trace interactive screen/form changes and choose regression and browser
checks. In Codex, for example: `$travel-web-change Fix the activity save error
without losing entered values.` Codex can also select the skill for matching
tasks. In Claude, ask it to read and follow that linked file for the task;
Codex's skill discovery does not configure Claude automatically.

`AGENTS.md` holds essential rules; `.agents/skills/` groups reusable task
workflows; existing guides hold project knowledge; `scripts/` and
`.github/workflows/` contain executable checks. Keep configuration in the
locations its tool expects. Update existing guidance when behavior changes;
future product ideas do not implicitly authorize implementation.

## As this project grows

The check command, CI workflow, and UI-change skill exist today. The upgrades
below are optional next steps when their trigger occurs, not installed tools
or instructions to build more infrastructure.

| Trigger                                                   | Small next step                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| A change spans sessions or requires coordinated decisions | Save a task implementation plan using the format below                           |
| Manual UI checks repeatedly miss regressions              | Add browser tests for the affected journeys, starting with the actual failures   |
| Web/API payloads frequently drift                         | Consume a versioned client/types generated from a backend-owned OpenAPI contract |
| A subtree develops genuinely different conventions        | Add concise instructions near that code; keep shared rules at the root           |
| A recurring task needs the same explanation               | Refine this skill or add one focused skill with a distinct trigger               |
| Stable architecture boundaries repeatedly get violated    | Add targeted ESLint import restrictions for those boundaries                     |
| More contributors need consistent review ownership        | Configure required CI checks and add ownership rules for the relevant areas      |

For a substantial requested task, record a plan in GitHub Issues when needed.
Local working notes may use ignored `docs/plans/<short-task>.md` files.
`docs/archive/`, `.scratch/`, and generated architecture/setup reports also
stay local. Record: **status** (proposed, active, or completed), **goal**, **acceptance
criteria**, **affected areas**, **implementation steps**, **decisions/progress**,
and **verification**. Keep it current so another session can resume. Activate a
plan only for authorized work; small fixes can stay in the conversation. Do not
create empty plan folders or a permanent document for every small change.

Review these triggers when a recurring failure or coordination cost appears.
Production deployment and operational requirements need their own assessment;
they are outside this coding-workflow roadmap. No agent service or model API
is needed for the current workflow.
