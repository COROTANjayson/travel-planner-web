"use client";

import { Temporal } from "@js-temporal/polyfill";
import { moveDate } from "@/lib/activity-time";
import { ApiError, useApi } from "@/lib/api";
import type { Place } from "@/lib/places";

/** A frozen, people-free copy of a trip's plan. Days count from 1. */
export interface TripTemplate {
  id: number;
  author_user_id: number;
  source_trip_id: number | null;
  name: string;
  description: string;
  destination: string;
  destination_place_id: number | null;
  time_zone: string;
  day_count: number;
  group_size: number;
  visibility: "private" | "public";
  /** The author's chosen drawing; null means use the suggestion. */
  cover: TemplateCover | null;
  author: { display_name: string; avatar_url: string | null };
  is_mine: boolean;
  /** One person's share of the costs, one entry per currency. */
  cost_each: { currency: string; amount_minor: string }[];
  content?: TemplateContent;
  created_at: string;
  updated_at: string;
}

export interface TemplateContent {
  activities: TemplateActivity[];
  prep: TemplatePrep[];
  costs: TemplateCost[];
}

// `id` is the trip item's ID; only previews carry it.
export interface TemplateActivity {
  id?: number;
  ref: number;
  title: string;
  category: string;
  day: number;
  /** HH:MM in the template's time zone. */
  start_time: string;
  duration_minutes: number;
  place: Place | null;
  checklist: string[];
}

export interface TemplatePrep {
  id?: number;
  ref: number;
  title: string;
  kind: "one_person" | "everyone";
  activity_ref: number | null;
  /** Days from the first trip day (0 is day 1). */
  day_offset: number | null;
  /** The deadline, counted the same way. */
  due_offset: number | null;
}

export interface TemplateCost {
  id?: number;
  description: string;
  currency: string;
  amount_minor: string;
  amount_basis: "group" | "per_person";
  activity_ref: number | null;
  prep_ref: number | null;
}

export interface TemplateInput {
  name: string;
  description: string;
  cover: TemplateCover;
  visibility: TripTemplate["visibility"];
  /** Saving only: the reviewed trip items to keep; anything else stays out. */
  keep?: TemplateExclude;
  /** The reviewed preview's; the API refuses the save (409) if the trip changed since. */
  fingerprint?: string;
}

/** What saving a trip would keep, with each item's trip ID. */
export interface TemplatePreview {
  time_zone: string;
  day_count: number;
  group_size: number;
  content: TemplateContent;
  fingerprint: string;
}

/** Trip items by ID; `checklist` maps an activity ID to item texts. The review
 * tracks what is unticked, and saving sends what stays (see `keptItems`). */
export interface TemplateExclude {
  activity_ids: number[];
  prep_ids: number[];
  expense_ids: number[];
  checklist: Record<number, string[]>;
}

export const nothingLeftOut = (): TemplateExclude => ({
  activity_ids: [],
  prep_ids: [],
  expense_ids: [],
  checklist: {},
});

/** One line in "Check what people will see". */
export type ReviewItem =
  | { kind: "activity"; id: number }
  | { kind: "check"; id: number; text: string }
  | { kind: "prep"; id: number }
  | { kind: "cost"; id: number };

const flip = <T>(list: T[], value: T) =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

/** Ticks or unticks one line of the review. */
export function toggleLeftOut(
  ex: TemplateExclude,
  item: ReviewItem,
): TemplateExclude {
  switch (item.kind) {
    case "activity":
      return { ...ex, activity_ids: flip(ex.activity_ids, item.id) };
    case "prep":
      return { ...ex, prep_ids: flip(ex.prep_ids, item.id) };
    case "cost":
      return { ...ex, expense_ids: flip(ex.expense_ids, item.id) };
    case "check": {
      const items = flip(ex.checklist[item.id] ?? [], item.text);
      return { ...ex, checklist: { ...ex.checklist, [item.id]: items } };
    }
  }
}

/**
 * Whether a line is ticked, and whether it is left out only because its parent
 * is: an activity takes its checklist and costs, a prep task its costs.
 */
export function reviewState(
  ex: TemplateExclude,
  content: TemplateContent,
  item: ReviewItem,
): { kept: boolean; byParent: boolean } {
  const activityOut = (id?: number) =>
    id !== undefined && ex.activity_ids.includes(id);
  if (item.kind === "activity")
    return { kept: !activityOut(item.id), byParent: false };
  if (item.kind === "prep")
    return { kept: !ex.prep_ids.includes(item.id), byParent: false };
  if (item.kind === "check") {
    const byParent = activityOut(item.id);
    const own = (ex.checklist[item.id] ?? []).includes(item.text);
    return { kept: !byParent && !own, byParent };
  }
  const cost = content.costs.find((c) => c.id === item.id);
  const plan = content.activities.find((a) => a.ref === cost?.activity_ref);
  const task = content.prep.find((p) => p.ref === cost?.prep_ref);
  const byParent =
    activityOut(plan?.id) ||
    (task?.id !== undefined && ex.prep_ids.includes(task.id));
  return {
    kept: !byParent && !ex.expense_ids.includes(item.id),
    byParent,
  };
}

/** What the review keeps, named item by item: the API leaves out anything else. */
export function keptItems(
  ex: TemplateExclude,
  content: TemplateContent,
): TemplateExclude {
  const kept = (item: ReviewItem) => reviewState(ex, content, item).kept;
  const activities = content.activities.filter((a) =>
    kept({ kind: "activity", id: a.id! }),
  );
  return {
    activity_ids: activities.map((a) => a.id!),
    prep_ids: content.prep
      .filter((p) => kept({ kind: "prep", id: p.id! }))
      .map((p) => p.id!),
    expense_ids: content.costs
      .filter((c) => kept({ kind: "cost", id: c.id! }))
      .map((c) => c.id!),
    checklist: Object.fromEntries(
      activities.map((a) => [
        a.id!,
        a.checklist.filter((text) => kept({ kind: "check", id: a.id!, text })),
      ]),
    ),
  };
}

export type TemplateScope = "discover" | "mine";
export type TemplateLength = "" | "short" | "medium" | "long";
export interface TemplateFilter {
  scope: TemplateScope;
  q: string;
  days: TemplateLength;
}

export const templateLengths: [TemplateLength, string][] = [
  ["", "Any length"],
  ["short", "Up to 3 days"],
  ["medium", "4–6 days"],
  ["long", "A week or more"],
];

// Cover drawings, in the order the design lists them.
export const templateCovers = [
  ["temple", "Temple town"],
  ["coast", "Coast"],
  ["market", "Food market"],
  ["terraces", "Rice terraces"],
  ["peaks", "Mountains"],
  ["river", "River town"],
  ["pines", "Pine forest"],
  ["city", "City"],
  ["desert", "Desert"],
  ["snow", "Snow"],
  ["countryside", "Countryside"],
  ["hills", "Plain hills"],
] as const;
export type TemplateCover = (typeof templateCovers)[number][0];

// First match wins. Temple town is only for Japan, so it is chosen by time zone instead.
const coverWords: [TemplateCover, RegExp][] = [
  [
    "coast",
    /\b(beach|island|lagoon|bay|coast|kayak|snorkel|dive|diving|boat|sea)\b/i,
  ],
  ["terraces", /\b(rice|terraces?)\b/i],
  ["market", /\b(food|market|hawker|eat|street food|night market)\b/i],
  ["snow", /\b(ski|skiing|snow|glacier)\b/i],
  ["desert", /\b(desert|dunes?|safari)\b/i],
  [
    "peaks",
    /\b(hike|hiking|trek|trekking|mountains?|peaks?|levada|volcano|summit)\b/i,
  ],
  ["pines", /\b(pines?|forest|camping|campsite)\b/i],
  ["river", /\b(river|canal|lanterns?)\b/i],
  ["countryside", /\b(farm|countryside|vineyard|winery|village)\b/i],
  ["city", /\b(city|museum|shopping|skyline|downtown)\b/i],
];

/** The drawing the app suggests for a template; the plain hills when nothing fits. */
export function suggestCover(
  template: Pick<
    TripTemplate,
    "time_zone" | "name" | "description" | "destination"
  > & { content?: { activities: { title: string }[] } },
): TemplateCover {
  if (template.time_zone === "Asia/Tokyo") return "temple";
  const text = [
    template.name,
    template.description,
    template.destination,
    ...(template.content?.activities.map((a) => a.title) ?? []),
  ].join(" ");
  return coverWords.find(([, words]) => words.test(text))?.[0] ?? "hills";
}

/** The cover a template shows: the author's choice, else the suggestion. */
export const templateCover = (template: TripTemplate) =>
  template.cover ?? suggestCover(template);

/** Morning ends at 12:00 and afternoon at 17:00, in the template's time zone. */
export const partOfDay = (startTime: string) =>
  startTime < "12:00"
    ? "Morning"
    : startTime < "17:00"
      ? "Afternoon"
      : "Evening";

/** A day's main plan: the longest one, the earliest on a tie. */
export function mainPlan(plans: TemplateActivity[]) {
  return plans.reduce<TemplateActivity | null>(
    (best, plan) =>
      !best ||
      plan.duration_minutes > best.duration_minutes ||
      (plan.duration_minutes === best.duration_minutes &&
        plan.start_time < best.start_time)
        ? plan
        : best,
    null,
  );
}

/** Activities grouped by day, 1 to day_count, each day sorted by start time. */
export function templateDays(
  template: Pick<TripTemplate, "day_count" | "content">,
) {
  const days: TemplateActivity[][] = Array.from(
    { length: template.day_count },
    () => [],
  );
  for (const activity of template.content?.activities ?? [])
    days[activity.day - 1]?.push(activity);
  for (const day of days)
    day.sort((a, b) => a.start_time.localeCompare(b.start_time));
  return days;
}

/** The trip's last day when it leaves on `leave` (YYYY-MM-DD). */
export const lastDay = (leave: string, dayCount: number) =>
  moveDate(leave, dayCount - 1);

/**
 * Days on the closing banner's strip: two weeks from the Monday of the leaving
 * week on wide screens, one week from the day before on phones.
 */
export function dateStrip(leave: string, dayCount: number, wide: boolean) {
  const first = Temporal.PlainDate.from(leave);
  const from = wide
    ? first.subtract({ days: first.dayOfWeek - 1 })
    : first.subtract({ days: 1 });
  const end = lastDay(leave, dayCount);
  return Array.from({ length: wide ? 14 : 7 }, (_, i) => {
    const date = from.add({ days: i }).toString();
    return {
      date,
      inTrip: date >= leave && date <= end,
      first: date === leave,
    };
  });
}

export type NewTripInput = {
  start: string;
  name: string;
  bringCosts: boolean;
  emails: string[];
};

/** Why an email can't be added to the invite list, or null when it can. */
export function inviteProblem(
  email: string,
  added: string[],
  me?: string,
): string | null {
  const value = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return "Enter an email like name@example.com.";
  if (value === me?.toLowerCase())
    return "That’s you. You’re already on the trip.";
  if (added.includes(value)) return "That email is already on the list.";
  return null;
}

export const templateNameMax = 200;
export const templateDescriptionMax = 500;
export const templatesKey = ["templates"];
export const templateKey = (id: number) => ["templates", id];

export function validTemplateID(value: string): number | null {
  if (!/^[0-9]+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

export function todayIn(zone: string) {
  return Temporal.Now.zonedDateTimeISO(zone).toPlainDate().toString();
}

export function useTemplatesApi() {
  const api = useApi();
  async function read<T>(path: string, init?: RequestInit): Promise<T> {
    const result = await api<T>(path, init);
    if (result === undefined)
      throw new ApiError(500, "Something went wrong. Please try again.");
    return result;
  }
  const json = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const trimmed = (input: TemplateInput) => ({
    name: input.name.trim(),
    description: input.description.trim(),
    cover: input.cover,
    visibility: input.visibility,
    ...(input.keep && { keep: input.keep, fingerprint: input.fingerprint }),
  });
  return {
    list: (filter: TemplateFilter, signal?: AbortSignal) => {
      const query = new URLSearchParams({ limit: "100", scope: filter.scope });
      if (filter.q.trim()) query.set("q", filter.q.trim());
      if (filter.days) query.set("days", filter.days);
      return read<TripTemplate[]>(`/api/v1/templates?${query}`, { signal });
    },
    preview: (tripID: number, signal?: AbortSignal) =>
      read<TemplatePreview>(`/api/v1/trips/${tripID}/templates/preview`, {
        signal,
      }),
    get: (id: number, signal?: AbortSignal) =>
      read<TripTemplate>(`/api/v1/templates/${id}`, { signal }),
    save: (tripID: number, input: TemplateInput) =>
      read<TripTemplate>(
        `/api/v1/trips/${tripID}/templates`,
        json("POST", trimmed(input)),
      ),
    update: (id: number, input: TemplateInput) =>
      read<TripTemplate>(
        `/api/v1/templates/${id}`,
        json("PATCH", trimmed(input)),
      ),
    remove: (id: number) =>
      api<void>(`/api/v1/templates/${id}`, { method: "DELETE" }),
    /**
     * Makes the trip, then invites each email as a Member. A failed invite
     * keeps the trip; its email comes back in `failed`.
     */
    startTrip: async (id: number, input: NewTripInput) => {
      const { trip_id } = await read<{ trip_id: number }>(
        `/api/v1/templates/${id}/trips`,
        json("POST", {
          start_date: input.start,
          name: input.name.trim(),
          bring_costs: input.bringCosts,
        }),
      );
      const failed: string[] = [];
      for (const email of input.emails) {
        try {
          await api(
            `/api/v1/trips/${trip_id}/invitations`,
            json("POST", { email, role: "member" }),
          );
        } catch {
          failed.push(email);
        }
      }
      return { trip_id, failed };
    },
  };
}
