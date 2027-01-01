"use client";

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
import { timeLabel } from "@/lib/activity-time";
import type { useItineraryApi } from "@/lib/itinerary";

/** A save would overlap other activities: confirm moving them later, or go back. */
export function ScheduleConflictDialog({
  api,
  zone,
  cancelLabel = "Keep editing",
}: {
  api: Pick<ReturnType<typeof useItineraryApi>, "conflict">;
  zone: string;
  cancelLabel?: string;
}) {
  const conflict = api.conflict;
  if (!conflict) return null;
  const { moves, noRoom, saving, changed, error, decide } = conflict;
  const range = (start: string, end: string) =>
    `${timeLabel(start, zone)} – ${timeLabel(end, zone)}`;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) decide(false);
      }}
    >
      <AlertDialogContent tripSheet>
        <AlertDialogHeader>
          <AlertDialogTitle>Schedule conflict</AlertDialogTitle>
          <AlertDialogDescription className="min-w-0 break-words">
            {noRoom
              ? `${noRoom.title} has no room that day. Choose another time.`
              : `${moves.length === 1 ? "This activity" : "These activities"} will move later to make room.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {!noRoom && (
          <ul
            aria-label="Activities that move"
            className="max-h-[45dvh] divide-y overflow-y-auto px-4 pb-2 md:px-6"
          >
            {moves.map((move) => (
              <li key={move.id} className="py-3 text-sm first:pt-0">
                <p className="font-medium break-words">{move.title}</p>
                <p className="text-muted-foreground tabular-nums">
                  {range(move.starts_at, move.ends_at)}{" "}
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">moves to</span>{" "}
                  <span className="font-medium whitespace-nowrap text-foreground">
                    {range(move.new_starts_at, move.new_ends_at)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
        {changed && !saving && !error && (
          <p
            role="alert"
            className="px-4 pb-4 text-sm text-destructive md:px-6"
          >
            The schedule changed. Check the new times.
          </p>
        )}
        {error && (
          <div className="px-4 pb-4 md:px-6">
            <TripError error={error} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={saving}>
            {cancelLabel}
          </AlertDialogCancel>
          {!noRoom && (
            <AlertDialogAction
              className="min-h-11"
              disabled={saving}
              onClick={() => decide(true)}
            >
              {saving ? "Saving…" : `Move ${moves.length} and save`}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
