"use client";

import {
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { TripDialog } from "@/components/shared/trip-dialog";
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
import { fullDateLabel } from "@/lib/activity-time";

export function AddActivityDrawer({
  open,
  date,
  planning,
  busy,
  titleInput,
  finalFocus,
  closeEditor,
  dirty,
  children,
}: {
  open: boolean;
  date: string;
  /** Opened from the Edit plan board. */
  planning: boolean;
  busy: boolean;
  titleInput: ComponentProps<typeof TripDialog>["initialFocus"];
  finalFocus: ComponentProps<typeof TripDialog>["finalFocus"];
  closeEditor: () => boolean;
  /** True while the form holds anything typed. */
  dirty: RefObject<boolean>;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <TripDialog
      open={open}
      presentation="detail"
      className="activity-details-dialog reference-activity-dialog activity-planning-dialog md:rounded-none"
      variant="planning"
      mobilePresentation="tall-sheet"
      backLabel={planning ? "Back to plan" : "Back to itinerary"}
      title="Add activity"
      headerContent={<h2>{fullDateLabel(date)}</h2>}
      busy={busy}
      initialFocus={titleInput}
      finalFocus={finalFocus}
      onDismissRequest={() => {
        if (!dirty.current) return true;
        setConfirming(true);
        return false;
      }}
      onOpenChange={(open) => {
        if (open) return;
        closeEditor();
      }}
    >
      {children}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent tripSheet>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard this activity?</AlertDialogTitle>
            <AlertDialogDescription>
              What you typed will not be saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button
              size="lg"
              variant="destructive"
              onClick={() => {
                setConfirming(false);
                closeEditor();
              }}
            >
              Discard
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TripDialog>
  );
}
