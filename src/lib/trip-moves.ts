import type { LocalDraft } from "@/components/shared/date-time-field";
import {
  boundary,
  inspectLocalTime,
  instantToLocal,
  localDate,
  localToInstant,
  moveDate,
} from "@/lib/activity-time";
import { tripDayCount, type ActivitiesOutside } from "@/lib/trips";

type Interval = { starts_at: string; ends_at: string };
export type TripWindow = {
  start_date: string;
  end_date: string;
  starts_at?: string | null;
  ends_at?: string | null;
};

const ms = (instant: string) => new Date(instant).getTime();

export const tripDays = (trip: TripWindow) =>
  Array.from({ length: tripDayCount(trip.start_date, trip.end_date) }, (_, i) =>
    moveDate(trip.start_date, i),
  );

export const overlaps = (a: Interval, b: Interval) =>
  ms(a.starts_at) < ms(b.ends_at) && ms(b.starts_at) < ms(a.ends_at);

/** Same rule as the API: inside the exact times, or starting and ending on trip days. */
function tripBounds(trip: TripWindow, zone: string) {
  const exact = !!trip.starts_at && !!trip.ends_at;
  return {
    first: ms(exact ? trip.starts_at! : boundary(trip.start_date, zone)),
    last: exact
      ? ms(trip.ends_at!)
      : ms(boundary(moveDate(trip.end_date, 1), zone)) - 1,
  };
}

function tripFit(trip: TripWindow, zone: string) {
  const { first, last } = tripBounds(trip, zone);
  return (from: number, to: number) => from >= first && to <= last;
}

export const fitsTrip = (slot: Interval, trip: TripWindow, zone: string) =>
  tripFit(trip, zone)(ms(slot.starts_at), ms(slot.ends_at));

/** The activity at the same local time in the trip's new zone. */
export function inZone<T extends Interval>(
  activity: T,
  from: string,
  to: string,
): T {
  if (from === to) return activity;
  const local = instantToLocal(activity.starts_at, from).value;
  const choice = inspectLocalTime(local, to).choices[0];
  if (!choice) return activity;
  const length = ms(activity.ends_at) - ms(activity.starts_at);
  return {
    ...activity,
    starts_at: choice.instant,
    ends_at: new Date(ms(choice.instant) + length).toISOString(),
  };
}

const overnight = (activity: Interval, zone: string) =>
  localDate(activity.starts_at, zone) !== localDate(activity.ends_at, zone);

// shortcut: 12 hours tells a hotel from an overnight bus; use the category if long flights get cut.
const isStay = (activity: Interval, zone: string) =>
  overnight(activity, zone) &&
  ms(activity.ends_at) - ms(activity.starts_at) >= 12 * 60 * 60_000;

/**
 * A stay partly on the trip is cut to fit it: to its old time on the first
 * or last day, or else to the trip's own start or end. Null when it has to move instead.
 */
function cutStay(activity: Interval, trip: TripWindow, zone: string) {
  const { first, last } = tripBounds(trip, zone);
  const began = ms(activity.starts_at);
  const ended = ms(activity.ends_at);
  if (ended <= first || began >= last || !isStay(activity, zone)) return null;
  const sameTime = (instant: string, date: string) => {
    const time = instantToLocal(instant, zone).value.slice(11, 16);
    const choice = inspectLocalTime(`${date}T${time}`, zone).choices[0];
    return choice ? ms(choice.instant) : NaN;
  };
  const endAfter = (start: number) => {
    const usual =
      ended <= last ? ended : sameTime(activity.ends_at, trip.end_date);
    if (usual > start && usual <= last) return usual;
    const end = Math.floor(last / 60_000) * 60_000;
    return ended > last && end > start ? end : null;
  };
  const startsLater = began < first;
  let start = began;
  if (startsLater) {
    const usual = sameTime(activity.starts_at, trip.start_date);
    start = usual >= first && endAfter(usual) !== null ? usual : first;
  }
  return endAfter(start) === null ? null : { start, startsLater, endAfter };
}

/**
 * The activity at its new start, keeping its length unless it is a stay that is cut to
 * fit the trip; null while the time is unusable.
 */
export function movedSlot(
  activity: Interval,
  draft: LocalDraft,
  zone: string,
  trip: TripWindow,
): (Interval & { shortened: boolean }) | null {
  try {
    const starts_at = localToInstant(draft.value, zone, draft.occurrence);
    const start = ms(starts_at);
    const end = start + ms(activity.ends_at) - ms(activity.starts_at);
    const stay = cutStay(activity, trip, zone);
    const cut =
      stay && (stay.startsLater || !tripFit(trip, zone)(start, end))
        ? stay.endAfter(start)
        : null;
    return {
      starts_at,
      ends_at: new Date(cut ?? end).toISOString(),
      shortened: cut !== null,
    };
  } catch {
    return null;
  }
}

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const halfHours = Array.from(
  { length: 48 },
  (_, i) =>
    `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
);

/**
 * A new start for each activity: a free time on the nearest trip day, as close as
 * possible to its old time of day. Upcoming activities avoid times that already passed,
 * a stay partly on the trip is cut to fit, and an overnight ride tries its old time on
 * other days first. Null when it is longer than the trip.
 */
export function suggestMoves(
  { activities, busy, time_zone: zone }: ActivitiesOutside,
  trip: TripWindow,
): Map<number, LocalDraft | null> {
  const fits = tripFit(trip, zone);
  // Other activities happen during a stay, so stays never count as taken.
  const taken = busy
    .filter((slot) => !isStay(slot, zone))
    .map((slot) => [ms(slot.starts_at), ms(slot.ends_at)]);
  const tripDates = tripDays(trip).map((date) => {
    const midnight = ms(boundary(date, zone));
    const length = ms(boundary(moveDate(date, 1), zone)) - midnight;
    return { date, midnight, ordinary: length === 24 * 60 * 60_000 };
  });
  // Converting every candidate is slow; only days when the clocks change need it.
  const startOf = (day: (typeof tripDates)[number], time: string) => {
    if (day.ordinary) return day.midnight + minutes(time) * 60_000;
    const choice = inspectLocalTime(`${day.date}T${time}`, zone).choices[0];
    return choice ? ms(choice.instant) : null;
  };
  const suggestions = new Map<number, LocalDraft | null>();
  const now = Date.now();
  for (const activity of activities) {
    const began = ms(activity.starts_at);
    const stay = cutStay(activity, trip, zone);
    if (stay) {
      suggestions.set(
        activity.id,
        instantToLocal(new Date(stay.start).toISOString(), zone),
      );
      continue;
    }
    const soonest = began < now ? -Infinity : now;
    const length = ms(activity.ends_at) - began;
    const old = ms(`${localDate(activity.starts_at, zone)}T00:00Z`);
    const time = instantToLocal(activity.starts_at, zone).value.slice(11, 16);
    const distance = (option: string) =>
      Math.abs(minutes(option) - minutes(time));
    const times = [
      time,
      ...[...halfHours].sort((a, b) => distance(a) - distance(b)),
    ];
    const away = (date: string) => Math.abs(ms(`${date}T00:00Z`) - old);
    const days = [...tripDates].sort((a, b) => away(a.date) - away(b.date));
    const find = (free: boolean, from: number, options = times) => {
      for (const day of days)
        for (const option of options) {
          // Free alternatives stay between 8 AM and 9:30 PM; the old time is always fine.
          if (free && option !== time && (option < "08:00" || option > "21:30"))
            continue;
          const start = startOf(day, option);
          if (start === null || start < from || !fits(start, start + length))
            continue;
          if (free && taken.some(([a, b]) => a < start + length && start < b))
            continue;
          taken.push([start, start + length]);
          return instantToLocal(new Date(start).toISOString(), zone);
        }
      return null;
    };
    // With no free time left, fit it in anyway; overlaps are allowed and shown.
    suggestions.set(
      activity.id,
      (overnight(activity, zone) ? find(true, soonest, [time]) : null) ??
        find(true, soonest) ??
        find(false, soonest) ??
        find(true, -Infinity) ??
        find(false, -Infinity),
    );
  }
  return suggestions;
}

/**
 * Where an activity lands when dropped before `others[index]` on `date` (the
 * day's other activities, in start order). Its own clock time if that gap fits
 * it, else right after the one above, or ending as the first one starts. The
 * length never changes. Other activities happen during a stay, so only a
 * stay's start counts. Null when that leaves the day or the trip's times.
 */
export function dropTime(
  moved: Interval,
  date: string,
  others: Interval[],
  index: number,
  trip: TripWindow & { time_zone: string },
): Interval | null {
  const zone = trip.time_zone;
  const length = ms(moved.ends_at) - ms(moved.starts_at);
  const needed = isStay(moved, zone) ? 0 : length;
  const floor = Math.max(
    ...others
      .slice(0, index)
      .map((a) => ms(isStay(a, zone) ? a.starts_at : a.ends_at)),
  );
  const ceiling =
    index < others.length ? ms(others[index].starts_at) : Infinity;
  const clock = instantToLocal(moved.starts_at, zone).value.split("T")[1];
  // Its own day keeps the exact instant, so a repeated clock hour can't shift it.
  const own =
    localDate(moved.starts_at, zone) === date
      ? moved.starts_at
      : inspectLocalTime(`${date}T${clock}`, zone).choices[0]?.instant;
  const start =
    own && ms(own) >= floor && ms(own) + needed <= ceiling
      ? ms(own)
      : index > 0
        ? floor
        : ceiling - needed;
  if (!Number.isFinite(start)) return null;
  const slot = {
    starts_at: new Date(start).toISOString(),
    ends_at: new Date(start + length).toISOString(),
  };
  return localDate(slot.starts_at, zone) === date && fitsTrip(slot, trip, zone)
    ? slot
    : null;
}
