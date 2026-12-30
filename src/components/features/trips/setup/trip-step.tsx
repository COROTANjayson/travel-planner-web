"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActivitiesOutsideDialog } from "@/components/features/trips/dialogs/activities-outside-dialog";
import { TripForm } from "@/components/features/trips/trip-form";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import type { TripWindow } from "@/lib/trip-moves";
import {
  activitiesOutside,
  useTripsApi,
  type ActivitiesOutside,
  type Trip,
  type TripInput,
} from "@/lib/trips";

/**
 * Step 1 again, for a trip that is already saved: Back from People lands here.
 * Nothing added is undone; if new dates leave activities out, they get a new spot first.
 */
export function TripStep({
  trip,
  onFailure,
  next,
}: {
  trip: Trip;
  onFailure: (error: Error) => void | Promise<void>;
  next: () => void;
}) {
  const api = useTripsApi();
  const queryClient = useQueryClient();
  // Kept apart from update.error, which clears while the confirmed save is pending.
  const [refused, setRefused] = useState<{
    input: TripInput;
    trip: TripWindow;
    outside: ActivitiesOutside;
    changed: boolean;
  } | null>(null);
  const update = useMutation({
    mutationFn: (input: TripInput) => api.update(trip.id, input),
    onError: (error: Error, input) => {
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
      else if (!(error instanceof ApiError && error.status === 409))
        void onFailure(error);
    },
    onSuccess: async (saved, input) => {
      setRefused(null);
      queryClient.setQueryData(["trip", trip.id], saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["trips"] }),
        // Moved or deleted activities also change expenses, prep and overlap warnings.
        queryClient.invalidateQueries({
          queryKey: ["trip", trip.id],
          exact: !(input.move_activities || input.delete_activity_ids),
        }),
      ]);
      next();
    },
  });
  const error = activitiesOutside(update.error) ? null : update.error;
  return (
    <>
      <TripForm
        creating
        initialValue={trip}
        onSubmit={(input) => update.mutate(input)}
        pending={update.isPending}
        error={refused ? null : error}
        submitLabel="Create trip"
        cancel={
          <Button
            variant="ghost"
            disabled={update.isPending}
            render={<Link href={`/trips/${trip.id}`} />}
            nativeButton={false}
          >
            Cancel
          </Button>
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
          onSave={(changes) => update.mutate({ ...refused.input, ...changes })}
        />
      )}
    </>
  );
}
