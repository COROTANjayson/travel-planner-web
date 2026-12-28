import { instantToLocal, localDate } from "@/lib/activity-time";
import type { TripWindow } from "@/lib/trip-moves";

/** The optional steps after Create trip, in order. `?step=` holds the key. */
export const setupSteps = [
  { key: "people", label: "People" },
  { key: "prep", label: "Prep" },
  { key: "activities", label: "Activities" },
  { key: "expenses", label: "Expenses" },
] as const;
export type SetupStep = (typeof setupSteps)[number]["key"];

export const setupStep = (value: string | null): SetupStep =>
  setupSteps.find((step) => step.key === value)?.key ?? "people";

/** The next step's key; null after the last one, which opens the trip. */
export const stepAfter = (step: SetupStep): SetupStep | null =>
  setupSteps[setupSteps.findIndex((s) => s.key === step) + 1]?.key ?? null;

export const setupHref = (tripID: number, step: SetupStep) =>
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
