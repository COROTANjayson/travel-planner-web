"use client";

import { useMemo, useState } from "react";
import { PrepSelect } from "@/components/features/prep/prep-select";
import {
  DateTimeField,
  type LocalDraft,
} from "@/components/shared/date-time-field";
import { TripError } from "@/components/shared/trip-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { dateLabel, localDate, timeLabel } from "@/lib/activity-time";
import {
  fitsTrip,
  inZone,
  movedSlot,
  overlaps,
  suggestMoves,
  tripDays,
  type TripWindow,
} from "@/lib/trip-moves";
import type { ActivitiesOutside, TripInput } from "@/lib/trips";

export type ActivityChanges = Required<
  Pick<TripInput, "move_activities" | "delete_activity_ids">
>;

/** A trip edit was refused: give each activity that no longer fits a new time, or delete it, and save. */
export function ActivitiesOutsideDialog({
  outside,
  trip,
  oldZone,
  pending,
  changed,
  error,
  onKeepEditing,
  onSave,
}: {
  outside: ActivitiesOutside;
  /** The new dates being saved, not the trip's current ones. */
  trip: TripWindow;
  /** The trip's current time zone, which the old times are shown in. */
  oldZone: string;
  pending: boolean;
  /** The list was refreshed by a save from this window. */
  changed: boolean;
  error: Error | null;
  onKeepEditing: () => void;
  onSave: (changes: ActivityChanges) => void;
}) {
  const { activities, busy, time_zone: zone } = outside;
  const local = useMemo(
    () => activities.map((activity) => inZone(activity, oldZone, zone)),
    [activities, oldZone, zone],
  );
  const suggestions = useMemo(
    () => suggestMoves({ ...outside, activities: local }, trip),
    [outside, local, trip],
  );
  // Only what the user changed, so a refreshed list keeps their choices.
  const [edited, setEdited] = useState<Record<number, LocalDraft>>({});
  const [deleted, setDeleted] = useState<number[]>([]);
  const days = tripDays(trip).map((day) => ({
    value: day,
    label: dateLabel(day),
  }));
  const rows = activities.map((activity, index) => {
    const draft = edited[activity.id] ?? suggestions.get(activity.id) ?? null;
    const slot = draft && movedSlot(local[index], draft, zone, trip);
    return {
      activity,
      draft,
      slot,
      fits: !!slot && fitsTrip(slot, trip, zone),
      removed: deleted.includes(activity.id),
    };
  });
  const moving = rows.filter((row) => !row.removed);
  const removing = rows.length - moving.length;
  const ready = moving.every((row) => row.fits);
  const one = rows.length === 1;
  const when = (instant: string, timeZone = zone) =>
    `${dateLabel(localDate(instant, timeZone))}, ${timeLabel(instant, timeZone)}`;

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onKeepEditing();
      }}
    >
      <AlertDialogContent
        tripSheet
        className="md:data-[size=default]:max-w-[560px]"
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {one
              ? "1 activity needs a new spot"
              : `${rows.length} activities need a new spot`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {one
              ? "It doesn’t fit the new trip dates or times, so we picked a new spot. Change or delete it, then save."
              : "They don’t fit the new trip dates or times, so we picked new spots. Change or delete any of them, then save."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <fieldset disabled={pending} className="min-w-0">
          <ul
            aria-label="Activities that need a new spot"
            className="mx-4 mb-4 max-h-[45dvh] divide-y overflow-y-auto rounded-xl border px-4 md:mx-6"
          >
            {rows.map(({ activity, draft, slot, fits, removed }, index) => (
              <li key={activity.id} className="space-y-3 py-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={
                        removed
                          ? "font-medium break-words text-muted-foreground line-through"
                          : "font-medium break-words"
                      }
                    >
                      {activity.title}
                    </p>
                    <p className="text-muted-foreground">
                      {removed
                        ? "Will be deleted"
                        : `Was ${when(activity.starts_at, oldZone)}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className={
                      removed
                        ? "-mr-3 min-h-11 shrink-0"
                        : "-mr-3 min-h-11 shrink-0 text-destructive hover:text-destructive"
                    }
                    aria-label={`${removed ? "Keep" : "Delete"} ${activity.title}`}
                    onClick={() =>
                      setDeleted(
                        removed
                          ? deleted.filter((id) => id !== activity.id)
                          : [...deleted, activity.id],
                      )
                    }
                  >
                    {removed ? "Keep" : "Delete"}
                  </Button>
                </div>
                {!removed && draft && (
                  <div
                    role="group"
                    aria-label={`New spot for ${activity.title}`}
                    className="grid items-start gap-3 min-[380px]:grid-cols-2 max-md:[&_input]:min-h-12"
                  >
                    <PrepSelect
                      id={`move-${activity.id}-day`}
                      label="New day"
                      options={days}
                      value={draft.value.slice(0, 10)}
                      onChange={(day) =>
                        setEdited({
                          ...edited,
                          [activity.id]: {
                            value: `${day}T${draft.value.slice(11)}`,
                            occurrence: "",
                          },
                        })
                      }
                    />
                    <DateTimeField
                      id={`move-${activity.id}`}
                      label="New"
                      zone={zone}
                      split
                      hideDate
                      draft={draft}
                      onChange={(next) =>
                        setEdited({ ...edited, [activity.id]: next })
                      }
                    />
                  </div>
                )}
                {!removed && !draft && (
                  <p role="alert" className="text-destructive">
                    This is longer than the new trip. Delete it, or keep editing
                    to change the dates.
                  </p>
                )}
                {!removed && slot?.shortened && fits && (
                  <p className="text-muted-foreground">
                    {Date.parse(slot.ends_at) ===
                    Date.parse(local[index].ends_at)
                      ? `Shortened to start later. It still ends ${when(slot.ends_at)}.`
                      : `Shortened to end ${when(slot.ends_at)} instead of ${when(activity.ends_at, oldZone)}.`}
                  </p>
                )}
                {!removed &&
                  slot &&
                  fits &&
                  !slot.shortened &&
                  localDate(slot.starts_at, zone) !==
                    localDate(slot.ends_at, zone) && (
                    <p className="text-muted-foreground">
                      Ends {when(slot.ends_at)}.
                    </p>
                  )}
                {!removed && slot && !fits && (
                  <p role="alert" className="text-destructive">
                    This doesn’t fit the trip. It would run from{" "}
                    {when(slot.starts_at)} to {when(slot.ends_at)}.
                  </p>
                )}
                {!removed &&
                  slot &&
                  fits &&
                  [
                    ...busy,
                    ...moving.flatMap((other) =>
                      other.slot && other.activity.id !== activity.id
                        ? [other.slot]
                        : [],
                    ),
                  ].some((other) => overlaps(other, slot)) && (
                    <p className="text-muted-foreground">
                      Overlaps another activity. You can still save.
                    </p>
                  )}
              </li>
            ))}
          </ul>
          {!one && (
            <Button
              type="button"
              variant="link"
              className="mx-4 mb-2 min-h-11 px-0 md:mx-6"
              onClick={() =>
                setDeleted(
                  moving.length
                    ? activities.map((activity) => activity.id)
                    : [],
                )
              }
            >
              {moving.length ? "Delete all instead" : "Keep all instead"}
            </Button>
          )}
        </fieldset>
        {removing > 0 && (
          <p
            role="status"
            className="px-4 pb-4 text-sm md:px-6 text-muted-foreground"
          >
            {removing === 1
              ? "1 activity will be deleted."
              : `${removing} activities will be deleted.`}{" "}
            This can’t be undone. Linked expenses and prep tasks are kept.
          </p>
        )}
        {changed && !pending && !error && (
          <p
            role="alert"
            className="px-4 pb-4 text-sm md:px-6 text-destructive"
          >
            The activities changed. Check the list and save again.
          </p>
        )}
        {error && (
          <div className="px-4 pb-4 md:px-6">
            <TripError error={error} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={pending}>
            Keep editing
          </AlertDialogCancel>
          <AlertDialogAction
            className="min-h-11"
            variant={moving.length ? "default" : "destructive"}
            disabled={pending || !ready}
            onClick={() => {
              if (pending || !ready) return;
              onSave({
                move_activities: moving.map((row) => ({
                  id: row.activity.id,
                  starts_at: row.slot!.starts_at,
                  ends_at: row.slot!.shortened ? row.slot!.ends_at : undefined,
                })),
                delete_activity_ids: rows
                  .filter((row) => row.removed)
                  .map((row) => row.activity.id),
              });
            }}
          >
            {pending
              ? "Saving…"
              : !removing
                ? `Move ${moving.length} and save`
                : moving.length
                  ? "Save changes"
                  : `Delete ${removing} and save`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
