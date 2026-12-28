"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DeleteActivityDialog } from "@/components/features/itinerary/dialogs/delete-activity-dialog";
import { PrepSelect } from "@/components/features/prep/prep-select";
import {
  EntryRow,
  SavedRows,
  StepFooter,
  useRowEntry,
  useKeyedSave,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import {
  DateTimeField,
  type LocalDraft,
} from "@/components/shared/date-time-field";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
import { Input } from "@/components/ui/input";
import {
  dateLabel,
  endAfterMinutes,
  localDate,
  localToInstant,
  timeLabel,
} from "@/lib/activity-time";
import { useApi } from "@/lib/api";
import {
  allActivities,
  allActivitiesKey,
  useItineraryApi,
  type Activity,
  type ActivityInput,
} from "@/lib/itinerary";
import { fitsTrip, tripDays } from "@/lib/trip-moves";
import { nextStart, sameDayEnd } from "@/lib/trip-setup";

const durations = [
  { value: "30", label: "30 min" },
  { value: "60", label: "1 hour" },
  { value: "120", label: "2 hours" },
  { value: "custom", label: "Custom" },
];

export function ActivitiesStep({ trip, onFailure, next }: SetupStepProps) {
  const zone = trip.time_zone;
  const read = useApi();
  const api = useItineraryApi(trip.id, onFailure);
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
    retry: false,
  });
  const rows = activities.data ?? [];
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(trip.start_date);
  // Null follows the day's saved activities until a time is chosen here.
  const [chosen, setChosen] = useState<LocalDraft | null>(null);
  const start = chosen ?? nextStart(trip, day, zone, rows);
  const [minutes, setMinutes] = useState("60");
  const [hours, setHours] = useState("1");
  const [extra, setExtra] = useState("30");
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState<Activity | null>(null);
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const clear = () => {
    setProblem("");
    if (api.error) api.reset();
  };
  const { add, added } = useRowEntry(async () => {
    let input: ActivityInput;
    try {
      if (!title.trim()) throw new Error("Add a name.");
      if (start.value.length < 16) throw new Error("Choose a start time.");
      const length =
        minutes === "custom"
          ? Number(hours || 0) * 60 + Number(extra || 0)
          : Number(minutes);
      if (!Number.isInteger(length) || length <= 0)
        throw new Error("Enter how long it takes.");
      const starts_at = localToInstant(start.value, zone, start.occurrence);
      input = {
        title: title.trim(),
        starts_at,
        ends_at: endAfterMinutes(starts_at, length),
        time_zone: zone,
        notes: "",
        place_id: null,
        category: "Activity",
        checklist: [],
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
    if (!(await keyed(input, (key) => api.save(input, undefined, key, ""))))
      return null;
    setTitle("");
    // Past midnight there is no later time on this day, so the time stays.
    setChosen(sameDayEnd(input, zone) ?? start);
    return input.title;
  }, name);

  const typed = !!title.trim();
  // Saved activities under their day, earliest first.
  const days: [string, Activity[]][] = [];
  for (const activity of [...rows].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  )) {
    const date = localDate(activity.starts_at, zone);
    if (days.at(-1)?.[0] === date) days.at(-1)![1].push(activity);
    else days.push([date, [activity]]);
  }
  return (
    <div className="space-y-7">
      <EntryRow
        // Start needs room for the time wheel; the input matches the height beside it.
        className="grid-cols-[minmax(0,1fr)_7rem] md:grid-cols-[1fr_12rem_1fr_auto] xl:grid-cols-[minmax(0,1fr)_10rem_12rem_8rem_auto] md:[&_input]:min-h-11"
        busy={api.pending && !removing}
        problem={problem}
        added={added}
        onAdd={() => void add()}
      >
        <div className="col-span-full min-w-0 space-y-2 xl:col-span-1">
          <FormField
            ref={name}
            id="setup-activity"
            label="Name"
            placeholder="e.g. Island hopping"
            autoComplete="off"
            required
            maxLength={200}
            aria-invalid={!!problem}
            aria-describedby={problem ? "setup-problem" : undefined}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              clear();
            }}
          />
          <LengthHint value={title} max={200} label="Names" />
        </div>
        <div className="min-w-0 max-md:col-span-full">
          <PrepSelect
            id="setup-activity-day"
            label="Day"
            options={tripDays(trip).map((date) => ({
              value: date,
              label: dateLabel(date),
            }))}
            value={day}
            onChange={(value) => {
              setDay(value);
              setChosen(null);
              clear();
            }}
          />
        </div>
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
          timeWheel
        />
        <div className="min-w-0 space-y-2">
          <PrepSelect
            id="setup-activity-duration"
            label="Duration"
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
      </EntryRow>
      {api.error && !removing && <TripError error={api.error} />}
      {activities.isError && !activities.data && (
        <TripError
          title="Your activities couldn’t load"
          error={activities.error}
          retry={() => void activities.refetch()}
          pending={activities.isFetching}
        />
      )}
      {days.length > 0 && (
        <div className="space-y-5">
          {days.map(([date, items]) => (
            <div key={date} className="space-y-2">
              <h3 className="text-sm font-semibold">{dateLabel(date)}</h3>
              <SavedRows
                label={`Activities on ${dateLabel(date)}`}
                disabled={api.pending}
                rows={items.map((activity) => ({
                  id: activity.id,
                  title: activity.title,
                  meta: `${timeLabel(activity.starts_at, zone)} – ${timeLabel(activity.ends_at, zone)}`,
                  onRemove: () => {
                    api.reset();
                    setRemoving(activity);
                  },
                }))}
              />
            </div>
          ))}
        </div>
      )}
      <StepFooter
        step="activities"
        tripID={trip.id}
        filled={typed || rows.length > 0}
        busy={api.pending}
        typed={typed}
        add={() => add(false)}
        next={next}
      />
      {removing && (
        <DeleteActivityDialog
          trip={trip}
          onFailure={onFailure}
          deleting={removing}
          setDeleting={setRemoving}
          onDeleted={() => {}}
          canEdit
          api={api}
          finalFocus={name}
        />
      )}
    </div>
  );
}
