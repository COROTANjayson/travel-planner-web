"use client";

import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function DeleteTripDialog({
  confirming,
  setConfirming,
  remove,
  disabled,
}: {
  disabled?: boolean;
  confirming: boolean;
  setConfirming: (open: boolean) => void;
  remove: {
    isPending: boolean;
    error: Error | null;
    mutate: () => void;
    reset: () => void;
  };
}) {
  return (
    <AlertDialog
      open={confirming}
      onOpenChange={(open) => {
        if (!remove.isPending) {
          setConfirming(open);
          remove.reset();
        }
      }}
    >
      <AlertDialogTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            className="-ml-3 min-h-11 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
            variant="ghost"
          />
        }
      >
        Delete trip
      </AlertDialogTrigger>
      <AlertDialogContent tripSheet>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this trip?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes the trip and all its activities, expenses,
            and recorded payments. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {remove.error && (
          <div className="px-4 pb-4 md:px-6">
            <TripError error={remove.error} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={remove.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            className="min-h-11"
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              if (!remove.isPending) remove.mutate();
            }}
          >
            {remove.isPending ? "Deleting…" : "Delete trip"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
