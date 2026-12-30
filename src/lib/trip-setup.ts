import { instantToLocal, localDate } from "@/lib/activity-time";
import type { TripWindow } from "@/lib/trip-moves";

/**
 * The optional steps after Create trip, in order, then the review. `?step=`
 * holds the key. Plan comes before Prep and Costs, so a task or a cost can be
 * linked to an activity.
 */
export const setupSteps = [
  { key: "people", label: "People" },
  { key: "activities", label: "Plan" },
  { key: "prep", label: "Prep" },
  { key: "expenses", label: "Costs" },
] as const;
export type SetupStep = (typeof setupSteps)[number]["key"];
/** "trip" is step 1 again, for a trip that is already saved. */
export type SetupPage = "trip" | SetupStep | "review";
const pages: SetupPage[] = ["trip", ...setupSteps.map((s) => s.key), "review"];

/** Every stop on the track: creating the trip is the first. */
export const trackLabels = ["Trip", ...setupSteps.map((s) => s.label)];

export const setupStep = (value: string | null): SetupPage =>
  pages.find((page) => page === value) ?? "people";

/** The next page's key; null after the review, which opens the trip. */
export const stepAfter = (step: SetupPage): SetupPage | null =>
  pages[pages.indexOf(step) + 1] ?? null;

/** The page before; null before the trip's own details. */
export const stepBefore = (step: SetupPage): SetupPage | null =>
  pages[pages.indexOf(step) - 1] ?? null;

export const setupHref = (tripID: number, step: SetupPage) =>
  `/trips/${tripID}/setup?step=${step}`;

/** 9:00 AM, or the arrival time on the first day when that is later. */
export function openingStart(trip: TripWindow, day: string, zone: string) {
  const arrival =
    trip.starts_at && localDate(trip.starts_at, zone) === day
      ? instantToLocal(trip.starts_at, zone)
      : null;
  return arrival && arrival.value.slice(11, 16) > "09:00"
    ? { ...arrival, value: arrival.value.slice(0, 16) }
    : { value: `${day}T09:00`, occurrence: "" as const };
}

/** When the activity ends, if that is still the day it starts on. */
export function sameDayEnd(
  activity: { starts_at: string; ends_at: string },
  zone: string,
) {
  if (localDate(activity.starts_at, zone) !== localDate(activity.ends_at, zone))
    return null;
  const end = instantToLocal(activity.ends_at, zone);
  return { ...end, value: end.value.slice(0, 16) };
}

/** Where a new row on `day` starts: after that day's last activity, else its opening time. */
export function nextStart(
  trip: TripWindow,
  day: string,
  zone: string,
  activities: { starts_at: string; ends_at: string }[],
) {
  const last = activities
    .filter((activity) => localDate(activity.starts_at, zone) === day)
    .reduce<(typeof activities)[number] | undefined>(
      (a, b) => (a && Date.parse(a.ends_at) >= Date.parse(b.ends_at) ? a : b),
      undefined,
    );
  return (last && sameDayEnd(last, zone)) ?? openingStart(trip, day, zone);
}
