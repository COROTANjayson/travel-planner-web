"use client";

import type { ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFinance } from "@/components/features/expenses/use-finance";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteActivityNote } from "@/lib/activity-expenses";
import type { Activity, useItineraryApi } from "@/lib/itinerary";
import { moneyIn } from "@/lib/money";
import { prepKey, usePrepApi } from "@/lib/prep";
import type { Trip } from "@/lib/trips";

export function DeleteActivityDialog({
  trip,
  onFailure,
  deleting,
  setDeleting,
  onDeleted,
  canEdit,
  api,
  finalFocus,
}: {
  trip: Trip;
  onFailure: (error: Error) => void | Promise<void>;
  deleting: Activity;
  onDeleted: () => void;
  setDeleting: (activity: Activity | null) => void;
  canEdit: boolean;
  api: Pick<
    ReturnType<typeof useItineraryApi>,
    "pending" | "error" | "reset" | "remove"
  >;
  finalFocus: ComponentProps<typeof AlertDialogContent>["finalFocus"];
}) {
  // Same queries as the activity drawer this opens from, so usually cached.
  const { ledger, currencies } = useFinance({ trip, onFailure });
  const prepApi = usePrepApi(trip.id, onFailure);
  const tasks = useQuery({
    queryKey: prepKey(trip.id),
    queryFn: ({ signal }) => prepApi.list(signal),
    retry: false,
  });
  const note = deleteActivityNote(
    deleting.id,
    ledger.data,
    tasks.data,
    moneyIn(currencies.data ?? []),
  );
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !api.pending) {
          api.reset();
          setDeleting(null);
        }
      }}
    >
      <AlertDialogContent
        className="w-[calc(100%-2rem)]"
        finalFocus={finalFocus}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Delete activity?</AlertDialogTitle>
          <AlertDialogDescription className="break-words">
            Permanently delete “{deleting.title}”? This cannot be undone.
            {note && ` ${note}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {api.error && <TripError error={api.error} />}
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={api.pending}>
            Cancel
          </AlertDialogCancel>
          <Button
            className="min-h-11"
            variant="destructive"
            disabled={api.pending}
            onClick={async () => {
              if (!canEdit || api.pending) return;
              try {
                if (await api.remove(deleting.id)) {
                  setDeleting(null);
                  onDeleted();
                }
              } catch {
                /* Keep the confirmation open and show the error. */
              }
            }}
          >
            {api.pending ? "Deleting…" : "Delete activity"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
