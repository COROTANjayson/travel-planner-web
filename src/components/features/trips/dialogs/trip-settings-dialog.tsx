"use client";

import { useState } from "react";
import { GearIcon } from "@phosphor-icons/react";
import { ActivitiesOutsideDialog } from "@/components/features/trips/dialogs/activities-outside-dialog";
import { DeleteTripDialog } from "@/components/features/trips/dialogs/delete-trip-dialog";
import { TripForm } from "@/components/features/trips/trip-form";
import { TripDialog } from "@/components/shared/trip-dialog";
import { Button } from "@/components/ui/button";
import type { TripWindow } from "@/lib/trip-moves";
import {
  activitiesOutside,
  type ActivitiesOutside,
  type Trip,
  type TripInput,
} from "@/lib/trips";

export function TripSettingsDialog({
  trip,
  canManage,
  editing,
  setEditing,
  confirming,
  setConfirming,
  update,
  remove,
}: {
  trip: Trip;
  canManage: boolean;
  editing: boolean;
  setEditing: (open: boolean) => void;
  confirming: boolean;
  setConfirming: (open: boolean) => void;
  update: {
    isPending: boolean;
    error: Error | null;
    mutate: (
      input: TripInput,
      options: { onSuccess: () => void; onError: (error: Error) => void },
    ) => void;
    reset: () => void;
  };
  remove: {
    isPending: boolean;
    error: Error | null;
    mutate: () => void;
    reset: () => void;
  };
}) {
  // Kept apart from update.error, which clears while the confirmed save is pending.
  const [refused, setRefused] = useState<{
    input: TripInput;
    trip: TripWindow;
    outside: ActivitiesOutside;
    changed: boolean;
  } | null>(null);
  const save = (input: TripInput) =>
    update.mutate(input, {
      onSuccess: () => setRefused(null),
      onError: (error) => {
        const outside = activitiesOutside(error);
        // The form always sends both dates.
        if (outside && input.start_date && input.end_date)
          setRefused({
            input,
            trip: {
              start_date: input.start_date,
              end_date: input.end_date,
              starts_at: input.starts_at,
              ends_at: input.ends_at,
            },
            outside,
            changed: refused !== null,
          });
      },
    });
  const error = activitiesOutside(update.error) ? null : update.error;

  return (
    <TripDialog
      title="Trip settings"
      className="md:max-w-[560px]"
      mobilePresentation="tall-sheet"
      itineraryStyle
      bodyClassName="pb-0"
      description="Update your destination, dates, and time zone."
      open={editing}
      onOpenChange={(open) => {
        if (!update.isPending && !remove.isPending) {
          update.reset();
          setEditing(open);
        }
      }}
      trigger={
        <Button
          variant="ghost"
          className="trip-settings [padding:0] size-11 min-h-11 [&]:[color:var(--muted-foreground)] [&:hover]:[color:var(--foreground)]"
          aria-label="Trip settings"
        >
          <GearIcon aria-hidden="true" className="size-5" />
        </Button>
      }
    >
      <TripForm
        initialValue={trip}
        onSubmit={save}
        pending={update.isPending}
        error={refused ? null : error}
        submitLabel="Save changes"
        cancel={
          <Button
            type="button"
            className="min-h-11"
            variant="outline"
            disabled={update.isPending}
            onClick={() => {
              update.reset();
              setEditing(false);
            }}
          >
            Cancel
          </Button>
        }
        beforeActions={
          canManage && (
            <div className="mt-6 border-t pt-5">
              <DeleteTripDialog
                confirming={confirming}
                setConfirming={setConfirming}
                remove={remove}
              />
            </div>
          )
        }
      />
      {refused && (
        <ActivitiesOutsideDialog
          outside={refused.outside}
          trip={refused.trip}
          oldZone={trip.time_zone}
          pending={update.isPending}
          changed={refused.changed}
          error={error}
          onKeepEditing={() => {
            update.reset();
            setRefused(null);
          }}
          onSave={(changes) => save({ ...refused.input, ...changes })}
        />
      )}
    </TripDialog>
  );
}
