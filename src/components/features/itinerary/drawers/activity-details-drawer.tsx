"use client";

import type { ComponentProps, ReactNode, RefObject } from "react";
import { TrashIcon } from "@phosphor-icons/react";
import {
  ActivityExpenses,
  type ActivityExpenseView,
} from "@/components/features/expenses/activity-expenses";
import { ActivityPrep } from "@/components/features/itinerary/activity-prep";
import { CategoryBadge } from "@/components/features/itinerary/category-badge";
import {
  ActivityDetailSections,
  type EditSection,
  type SectionButton,
} from "@/components/features/itinerary/drawers/activity-detail-sections";
import { TripDialog } from "@/components/shared/trip-dialog";
import { Button } from "@/components/ui/button";
import {
  financeLoansHeader,
  financeTabsHeader,
} from "@/components/shared/trip-dialog-variants";
import { localDate, timeLabel } from "@/lib/activity-time";
import type { Activity, useItineraryApi } from "@/lib/itinerary";
import { memberLabel, type Participant } from "@/lib/memberships";
import type { Trip } from "@/lib/trips";

export function ActivityDetailsDrawer({
  trip,
  participants,
  current,
  canEdit,
  onFailure,
  api,
  open,
  onOpenChange,
  onDismissRequest,
  finalFocus,
  expenseView,
  planning,
  navigateExpenses,
  detailActivity,
  editedActivity,
  editSection,
  activityForm,
  editForms,
  editActions,
  sectionEditButton,
  sectionAddButton,
  detailContent,
  viewedCreator,
  isEditing,
  setDeleting,
}: {
  trip: Trip;
  participants?: Participant[];
  current?: Participant;
  canEdit: boolean;
  onFailure: (error: Error) => void | Promise<void>;
  api: Pick<ReturnType<typeof useItineraryApi>, "pending" | "reset">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDismissRequest?: () => boolean;
  finalFocus: ComponentProps<typeof TripDialog>["finalFocus"];
  /** Opened from the Edit plan board. */
  planning: boolean;
  expenseView: ActivityExpenseView;
  navigateExpenses: (next: ActivityExpenseView) => void;
  detailActivity?: Activity | null;
  editedActivity: Activity | null;
  editSection: EditSection;
  activityForm: ReactNode;
  editForms?: Partial<Record<EditSection, ReactNode>>;
  editActions?: ReactNode;
  sectionEditButton: SectionButton;
  sectionAddButton: SectionButton;
  detailContent: RefObject<HTMLDivElement | null>;
  viewedCreator?: Participant;
  isEditing: boolean;
  setDeleting: (activity: Activity | null) => void;
}) {
  return (
    <TripDialog
      title={
        expenseView === "overview"
          ? (detailActivity?.title ?? "Activity details")
          : expenseView === "details" || expenseView === "personal"
            ? "Expenses"
            : "Borrow list"
      }
      focusTitleOnChange
      backCloses={false}
      backLabel={
        expenseView === "overview"
          ? planning
            ? "Back to plan"
            : "Back to itinerary"
          : expenseView === "loans"
            ? "Back to expenses"
            : "Back to activity"
      }
      onBack={
        expenseView === "overview"
          ? undefined
          : () =>
              navigateExpenses(expenseView === "loans" ? "details" : "overview")
      }
      titleAccessory={
        detailActivity &&
        expenseView === "overview" && (
          <CategoryBadge
            category={detailActivity.category}
            className="rounded-[0.5rem]"
          />
        )
      }
      className="activity-details-dialog reference-activity-dialog"
      variant="reference"
      headerClassName={
        expenseView === "loans"
          ? financeLoansHeader
          : expenseView === "overview"
            ? undefined
            : financeTabsHeader
      }
      busy={api.pending}
      onDismissRequest={onDismissRequest}
      presentation="detail"
      mobilePresentation="fullscreen"
      headerContent={
        editForms
          ? undefined
          : editedActivity && editSection === "details"
            ? activityForm
            : undefined
      }
      titleAction={
        editForms?.details ||
        (!editForms &&
          expenseView === "overview" &&
          editSection === "details" &&
          editedActivity)
          ? undefined
          : expenseView === "overview" &&
            sectionEditButton("details", "Edit activity details")
      }
      description={
        detailActivity && expenseView === "overview" ? (
          <span className="flex items-start gap-3">
            <span>
              <span className="block text-base leading-[26px] font-normal text-foreground">
                {new Intl.DateTimeFormat(undefined, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: trip.time_zone,
                }).formatRange(
                  new Date(detailActivity.starts_at),
                  new Date(detailActivity.ends_at),
                )}
              </span>
              <span className="mt-1.5 block text-sm leading-6">
                {timeLabel(detailActivity.starts_at, trip.time_zone)} –{" "}
                {timeLabel(detailActivity.ends_at, trip.time_zone)}
                {" · "}
                {trip.time_zone}
              </span>
            </span>
          </span>
        ) : (
          (detailActivity?.title ?? "Activity details")
        )
      }
      open={open}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
      footer={
        detailActivity &&
        expenseView === "overview" &&
        (editActions || (
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
              {participants
                ? `Created by ${viewedCreator ? memberLabel(viewedCreator) : "Former participant"}`
                : "Creator unavailable"}
            </p>
            {canEdit && (
              <Button
                className="-mr-3.5 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                variant="ghost"
                disabled={api.pending || isEditing}
                aria-label={`Delete ${detailActivity.title}`}
                onClick={() => {
                  api.reset();
                  setDeleting(detailActivity);
                }}
              >
                <TrashIcon aria-hidden="true" />
                Delete
              </Button>
            )}
          </div>
        ))
      }
    >
      {detailActivity && (
        <div
          ref={detailContent}
          className="activity-detail-sections text-sm leading-6 lg:*:min-w-0"
        >
          {editedActivity && !canEdit && (
            <p role="alert" className="text-sm text-destructive">
              Your edit permission has changed. Cancel to return to reading.
            </p>
          )}
          <div hidden={expenseView !== "overview"}>{editForms?.details}</div>
          {expenseView === "overview" && (
            <ActivityPrep
              key={`prep-${detailActivity.id}`}
              trip={trip}
              activity={detailActivity}
              participants={participants}
              current={current}
              canEdit={canEdit}
              onFailure={onFailure}
            />
          )}
          <ActivityExpenses
            key={detailActivity.id}
            trip={trip}
            participants={participants}
            current={current}
            activityID={String(detailActivity.id)}
            activityTitle={detailActivity.title}
            activityDate={localDate(detailActivity.starts_at, trip.time_zone)}
            onFailure={onFailure}
            compact
            view={expenseView}
            onViewChange={navigateExpenses}
          />
          <div hidden={expenseView !== "overview"}>
            {(expenseView === "overview" || editedActivity) && (
              <ActivityDetailSections
                detailActivity={detailActivity}
                editedActivity={editedActivity}
                editSection={editSection}
                canEdit={canEdit}
                activityForm={activityForm}
                editForms={editForms}
                sectionEditButton={sectionEditButton}
                sectionAddButton={sectionAddButton}
              />
            )}
          </div>
        </div>
      )}
    </TripDialog>
  );
}
