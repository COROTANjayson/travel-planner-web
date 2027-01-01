"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MagnifyingGlassIcon, MapPinIcon } from "@phosphor-icons/react";
import { CategoryField } from "@/components/features/itinerary/activity-form/category-field";
import { DeleteActivityDialog } from "@/components/features/itinerary/dialogs/delete-activity-dialog";
import { ScheduleConflictDialog } from "@/components/features/itinerary/dialogs/schedule-conflict-dialog";
import { PrepSelect } from "@/components/features/prep/prep-select";
import {
  AddStep,
  AddedHead,
  AddedList,
  AddedRow,
  NothingYet,
  StepFooter,
  noteClass,
  noteSize,
  useDrawer,
  useNewRows,
  useRowEntry,
  useKeyedSave,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { zoneLabel } from "@/components/features/trips/trip-phase";
import {
  DateTimeField,
  type LocalDraft,
} from "@/components/shared/date-time-field";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  dateLabel,
  endAfterMinutes,
  instantToLocal,
  localDate,
  localToInstant,
  monthDay,
  timeLabel,
} from "@/lib/activity-time";
import { ApiError, useApi } from "@/lib/api";
import {
  activityCategories,
  allActivities,
  allActivitiesKey,
  useItineraryApi,
  type Activity,
  type ActivityInput,
} from "@/lib/itinerary";
import type { Place, PlaceCandidate } from "@/lib/places";
import { fitsTrip, tripDays } from "@/lib/trip-moves";
import { nextStart, sameDayEnd } from "@/lib/trip-setup";
import { cn } from "@/lib/utils";

const durations = [
  { value: "30", label: "30 min" },
  { value: "60", label: "1 hour" },
  { value: "120", label: "2 hours" },
  { value: "custom", label: "Custom" },
];
const weekday = (date: string) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
const timeRange = (start: string, end: string, zone: string) =>
  new Intl.DateTimeFormat(undefined, {
    timeZone: zone,
    timeStyle: "short",
  }).formatRange(new Date(start), new Date(end));

/** Activities, day by day: the chosen day sets where the next one goes and which day's list shows. */
export function ActivitiesStep({
  trip,
  onFailure,
  next,
  back,
}: SetupStepProps) {
  const zone = trip.time_zone;
  const read = useApi();
  const api = useItineraryApi(trip.id, onFailure);
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
    retry: false,
  });
  const rows = activities.data ?? [];
  const days = tripDays(trip);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(trip.start_date);
  const [category, setCategory] = useState<string>("Activity");
  const [custom, setCustom] = useState("");
  // Null follows the day's saved activities until a time is chosen here.
  const [chosen, setChosen] = useState<LocalDraft | null>(null);
  const start = chosen ?? nextStart(trip, day, zone, rows);
  const [minutes, setMinutes] = useState("60");
  const [hours, setHours] = useState("1");
  const [extra, setExtra] = useState("30");
  const [place, setPlace] = useState<Place | null>(null);
  const [problem, setProblem] = useState("");
  const [editing, setEditing] = useState<Activity | null>(null);
  const [removing, setRemoving] = useState<Activity | null>(null);
  const drawer = useDrawer();
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const clear = () => {
    setProblem("");
    if (api.error) api.reset();
  };
  const length =
    minutes === "custom"
      ? Number(hours || 0) * 60 + Number(extra || 0)
      : Number(minutes);
  /** When it starts and ends, or null while the time or length isn't usable. */
  const slot = () => {
    if (start.value.length < 16 || !Number.isInteger(length) || length <= 0)
      return null;
    try {
      const starts_at = localToInstant(start.value, zone, start.occurrence);
      return { starts_at, ends_at: endAfterMinutes(starts_at, length) };
    } catch {
      return null;
    }
  };
  const when = slot();
  const early =
    !!when &&
    !!trip.starts_at &&
    Date.parse(when.starts_at) < Date.parse(trip.starts_at);
  const fresh = useNewRows(activities.data?.map((activity) => activity.id));
  const onDay = rows
    .filter((activity) => localDate(activity.starts_at, zone) === day)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));

  function reset() {
    // An edited activity's length doesn't carry over to the next new one.
    if (editing) setMinutes("60");
    setEditing(null);
    setTitle("");
    setCategory("Activity");
    setCustom("");
    setPlace(null);
    setChosen(null);
    clear();
  }

  const { add, added } = useRowEntry(async () => {
    let input: ActivityInput;
    try {
      if (!title.trim()) throw new Error("Name the activity first.");
      if (start.value.length < 16) throw new Error("Choose a start time.");
      if (!Number.isInteger(length) || length <= 0)
        throw new Error("Enter how long it takes.");
      if (category === "custom" && !custom.trim())
        throw new Error("Name the custom category.");
      const starts_at = localToInstant(start.value, zone, start.occurrence);
      input = {
        title: title.trim(),
        starts_at,
        ends_at: endAfterMinutes(starts_at, length),
        time_zone: zone,
        notes: editing?.notes ?? "",
        place_id: place?.id ?? null,
        category: category === "custom" ? custom.trim() : category,
        checklist: editing?.checklist ?? [],
        ...(editing ? { version: editing.version } : {}),
      };
      if (!fitsTrip(input, trip, zone))
        throw new Error(
          trip.starts_at
            ? "Activity must fit within the trip's start and end times."
            : "Activity dates must fit within the trip dates.",
        );
    } catch (cause) {
      setProblem((cause as Error).message);
      return null;
    }
    setProblem("");
    const saved = editing
      ? !!(await api.save(input, editing.id, undefined, ""))
      : await keyed(input, (key) => api.save(input, undefined, key, ""));
    if (!saved) return null;
    reset();
    // The next one follows the day's last plan. Past midnight there is no
    // later time on this day, so the time stays.
    setChosen(editing || sameDayEnd(input, zone) ? null : start);
    drawer.setOpen(false);
    return input.title;
  }, name);

  const typed = !drawer.phone && !!title.trim();
  const planned = (date: string) =>
    rows.filter((activity) => localDate(activity.starts_at, zone) === date)
      .length;
  const form = (
    <>
      <div className="space-y-2">
        <FormField
          ref={name}
          id="setup-activity"
          label="Activity"
          placeholder="e.g. Island hopping"
          autoComplete="off"
          required
          maxLength={200}
          aria-invalid={!!problem && !title.trim()}
          aria-describedby={problem ? "setup-problem" : undefined}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clear();
          }}
        />
        <LengthHint value={title} max={200} label="Names" />
      </div>
      <CategoryField
        small
        prefix="setup-activity"
        categoryChoice={category}
        setCategoryChoice={setCategory}
        customCategory={custom}
        setCustomCategory={setCustom}
      />
      <div className="space-y-2">
        <div className="grid grid-cols-2 items-start gap-3">
          <DateTimeField
            id="setup-activity-start"
            label="Start"
            zone={zone}
            draft={start}
            onChange={(draft) => {
              setChosen(draft);
              clear();
            }}
            split
            hideDate
            bareLabel
            invalid={early}
            required
            timeWheel
          />
          <div className="min-w-0 space-y-2">
            <PrepSelect
              id="setup-activity-duration"
              label="Duration"
              required
              options={durations}
              value={minutes}
              onChange={(value) => {
                setMinutes(value);
                clear();
              }}
            />
            {minutes === "custom" && (
              <div className="flex items-center gap-2">
                {[
                  { label: "Hours", unit: "h", value: hours, set: setHours },
                  { label: "Minutes", unit: "m", value: extra, set: setExtra },
                ].map((field) => (
                  <label
                    key={field.label}
                    className="flex min-w-0 flex-1 items-center gap-1 text-sm text-muted-foreground"
                  >
                    <Input
                      aria-label={field.label}
                      inputMode="numeric"
                      autoComplete="off"
                      className="min-w-0 px-1.5 text-center tabular-nums"
                      value={field.value}
                      onChange={(event) => {
                        field.set(event.target.value.replace(/\D/g, ""));
                        clear();
                      }}
                    />
                    <span aria-hidden="true">{field.unit}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        {early ? (
          <p className={`${noteSize} text-destructive`}>
            You arrive at {timeLabel(trip.starts_at!, zone)}. Pick a later
            start.
          </p>
        ) : (
          when && (
            <p className={noteClass}>
              {!chosen &&
                (onDay.length
                  ? "After that day’s last plan. "
                  : trip.starts_at &&
                      day === trip.start_date &&
                      start.value.slice(11, 16) > "09:00"
                    ? "Starts when you arrive. "
                    : "")}
              Ends {timeLabel(when.ends_at, zone)} · {zoneLabel(zone)}
            </p>
          )
        )}
      </div>
      <PlaceField place={place} setPlace={setPlace} />
    </>
  );
  const list = (
    <>
      {activities.isError && !activities.data && (
        <TripError
          title="Your activities couldn’t load"
          error={activities.error}
          retry={() => void activities.refetch()}
          pending={activities.isFetching}
        />
      )}
      {onDay.length ? (
        <>
          <AddedHead
            title={dateLabel(day)}
            detail={`${onDay.length} planned`}
          />
          <AddedList label={`Activities on ${dateLabel(day)}`}>
            {onDay.map((activity) => (
              <AddedRow
                key={activity.id}
                fresh={fresh.includes(activity.id)}
                title={activity.title}
                sub={[
                  timeRange(activity.starts_at, activity.ends_at, zone),
                  activity.place?.name,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                disabled={api.pending}
                editing={editing?.id === activity.id}
                onEdit={() => {
                  if (editing?.id === activity.id) return reset();
                  const from = instantToLocal(activity.starts_at, zone);
                  const total = Math.round(
                    (Date.parse(activity.ends_at) -
                      Date.parse(activity.starts_at)) /
                      60000,
                  );
                  const known = (
                    activityCategories as readonly string[]
                  ).includes(activity.category);
                  clear();
                  setEditing(activity);
                  setTitle(activity.title);
                  setCategory(known ? activity.category : "custom");
                  setCustom(known ? "" : activity.category);
                  setChosen({ ...from, value: from.value.slice(0, 16) });
                  setMinutes(
                    durations.some((d) => d.value === String(total))
                      ? String(total)
                      : "custom",
                  );
                  setHours(String(Math.floor(total / 60)));
                  setExtra(String(total % 60));
                  setPlace(activity.place);
                  drawer.setOpen(true);
                  name.current?.focus();
                }}
                onRemove={() => {
                  api.reset();
                  setRemoving(activity);
                }}
              />
            ))}
          </AddedList>
          {trip.source_template_id && (
            <p className={noteClass}>
              From the template. Edit or remove anything.
            </p>
          )}
        </>
      ) : (
        activities.data && (
          <NothingYet
            title={`${dateLabel(day)} is open`}
            line="What you add shows up here, in time order."
          />
        )
      )}
    </>
  );
  return (
    <div className="space-y-7 laptop:space-y-4">
      <div
        role="group"
        aria-label="Day"
        className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0"
      >
        {days.map((date) => {
          const count = planned(date);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === day}
              className={cn(
                "flex w-[88px] shrink-0 flex-col items-center gap-0.5 rounded-xl border p-2.5 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-w-[88px] md:flex-1 laptop:grid laptop:grid-cols-[auto_auto] laptop:items-baseline laptop:justify-center laptop:gap-x-1.5 laptop:gap-y-0 laptop:py-1.5",
                date === day
                  ? "border-[var(--ocean)] bg-[var(--ocean)] text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-input",
              )}
              onClick={() => {
                setDay(date);
                if (!editing) setChosen(null);
                else
                  setChosen({
                    value: `${date}T${start.value.slice(11, 16)}`,
                    occurrence: "",
                  });
                clear();
              }}
            >
              <span className="text-[11px] leading-4 laptop:justify-self-end">
                {weekday(date)}
              </span>
              <span
                className={cn(
                  "text-2xl leading-[31px] font-semibold laptop:justify-self-start laptop:text-base laptop:leading-5",
                  date !== day && "text-foreground",
                )}
              >
                {monthDay(date).day}
              </span>
              <span className="text-[11px] leading-4 laptop:col-span-2">
                {count ? `${count} planned` : "Open day"}
              </span>
            </button>
          );
        })}
      </div>
      <AddStep
        noun="activity"
        editing={!!editing}
        filled={rows.length > 0}
        typed={typed}
        drawer={drawer}
        busy={api.pending && !removing}
        problem={problem}
        error={api.error && !removing && <TripError error={api.error} />}
        status={added}
        onAdd={() => void add()}
        // An unsaved edit is dropped; a new row keeps what was typed.
        onDrawerClose={() => editing && reset()}
        added={list}
      >
        {form}
      </AddStep>
      <StepFooter
        step="activities"
        filled={typed || rows.length > 0}
        busy={api.pending}
        typed={typed}
        add={() => add(false)}
        next={next}
        back={back}
      />
      <ScheduleConflictDialog api={api} zone={zone} />
      {removing && (
        <DeleteActivityDialog
          trip={trip}
          onFailure={onFailure}
          deleting={removing}
          setDeleting={setRemoving}
          onDeleted={() => {
            if (editing?.id === removing.id) reset();
          }}
          canEdit
          api={api}
          finalFocus={name}
        />
      )}
    </div>
  );
}

/** A place picked from the search results. Enter, or the magnifier, searches. */
function PlaceField({
  place,
  setPlace,
}: {
  place: Place | null;
  setPlace: (place: Place | null) => void;
}) {
  const api = useApi();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceCandidate[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(work: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await work();
    } catch (cause) {
      setError(cause);
    } finally {
      setPending(false);
    }
  }
  const search = () =>
    run(async () => {
      const term = query.trim();
      const size = new TextEncoder().encode(term).length;
      if (size < 2 || size > 200)
        throw new ApiError(
          400,
          size < 2
            ? "Enter at least 2 characters to search."
            : "Use a shorter place name.",
        );
      setResults(null);
      setResults(
        (await api<PlaceCandidate[]>(
          `/api/v1/places/search?q=${encodeURIComponent(term)}`,
        )) ?? [],
      );
    });
  const choose = (candidate: PlaceCandidate) =>
    run(async () => {
      const selected = await api<Place>("/api/v1/places/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_place_id: candidate.provider_place_id,
        }),
      });
      if (!selected)
        throw new ApiError(500, "Place search is unavailable. Try again.");
      setPlace(selected);
      setQuery("");
      setResults(null);
    });

  return (
    <div className="space-y-2">
      <Label htmlFor="setup-activity-place">Place</Label>
      <div className="relative">
        <button
          type="button"
          aria-label="Search for the place"
          disabled={pending || !!place}
          className="absolute top-1/2 left-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => void search()}
        >
          <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
        </button>
        <Input
          id="setup-activity-place"
          className="pl-10"
          placeholder="Search for a place"
          autoComplete="off"
          enterKeyHint="search"
          aria-busy={pending}
          value={place ? place.name : query}
          onChange={(event) => {
            // Typing over a chosen place starts a new search.
            setPlace(null);
            setQuery(event.target.value);
            setResults(null);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            // Enter searches; it never adds the activity from here.
            event.preventDefault();
            if (!place) void search();
          }}
        />
      </div>
      {!!error && <TripError error={error} />}
      {results && (
        <div aria-live="polite">
          {results.length === 0 ? (
            <p className={noteClass}>No places found. Try a different name.</p>
          ) : (
            <ul
              aria-label="Place results"
              className="rounded-lg border border-border bg-popover p-1 shadow-[0_8px_24px_rgb(18_60_64/0.12)]"
            >
              {results.map((candidate) => (
                <li key={candidate.provider_place_id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => void choose(candidate)}
                  >
                    <MapPinIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-5 font-medium [overflow-wrap:anywhere]">
                        {candidate.name}
                      </span>
                      <span className="block text-[13px] leading-5 text-muted-foreground [overflow-wrap:anywhere]">
                        {candidate.address}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
