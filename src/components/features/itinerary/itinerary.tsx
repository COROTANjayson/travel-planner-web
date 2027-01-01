"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ActivityExpenseView } from "@/components/features/expenses/activity-expenses";
import { useQuery } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArrowCounterClockwiseIcon,
} from "@phosphor-icons/react";
import { ApiError } from "@/lib/api";
import {
  type Activity,
  type ActivityInput,
  useItineraryApi,
} from "@/lib/itinerary";
import { usePrepApi } from "@/lib/prep";
import { toast } from "sonner";
import { cn, plural } from "@/lib/utils";
import {
  boundary,
  fullDateLabel,
  localDate,
  moveDate,
  runsOnDate,
} from "@/lib/activity-time";
import type { Participant } from "@/lib/memberships";
import { tripDays } from "@/lib/trip-moves";
import { formatTripDates, type Trip } from "@/lib/trips";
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
import { ActivityTimeline } from "@/components/features/itinerary/activity-timeline";
import { DayRail } from "@/components/features/itinerary/day-rail";
import { PlanBoard } from "@/components/features/itinerary/plan-board";
import { DayTools } from "@/components/features/itinerary/day-tools";
import { ActivityForm } from "@/components/features/itinerary/activity-form/activity-form";
import { DayConflictsDialog } from "@/components/features/itinerary/dialogs/day-conflicts-dialog";
import { DayMapDialog } from "@/components/features/itinerary/dialogs/day-map-dialog";
import { DayOptionsDialog } from "@/components/features/itinerary/dialogs/day-options-dialog";
import { ScheduleConflictDialog } from "@/components/features/itinerary/dialogs/schedule-conflict-dialog";
import { DeleteActivityDialog } from "@/components/features/itinerary/dialogs/delete-activity-dialog";
import { ActivityDetailsDrawer } from "@/components/features/itinerary/drawers/activity-details-drawer";
import { AddActivityDrawer } from "@/components/features/itinerary/drawers/add-activity-drawer";
import {
  currentPhase,
  tripTones,
  zoneLabel,
} from "@/components/features/trips/trip-phase";
import { TripScene } from "@/components/features/trips/trip-scene";
import { TripError } from "@/components/shared/trip-states";
import { TripPagesMenu } from "@/components/features/itinerary/trip-pages-menu";

function visibleDates(start: string, end: string, selected: string) {
  const offset = Temporal.PlainDate.from(selected).since(
    Temporal.PlainDate.from(start),
  ).days;
  const anchor = moveDate(start, Math.floor(offset / 7) * 7);
  return Array.from({ length: 7 }, (_, index) =>
    moveDate(anchor, index),
  ).filter((date) => date <= end);
}

export function Itinerary({
  trip,
  participants,
  canEdit,
  current,
  onFailure,
  initialDate,
  onDateChange,
}: {
  initialDate?: string;
  onDateChange?: (date: string) => void;
  trip: Trip;
  participants?: Participant[];
  canEdit: boolean;
  current?: Participant;
  onFailure: (error: Error) => void | Promise<void>;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const requestedActivity = Number(params.get("activity")) || null;
  const planning = canEdit && params.get("view") === "plan";
  const api = useItineraryApi(trip.id, onFailure);
  const prepApi = usePrepApi(trip.id, onFailure);
  const [selectedDate, setSelectedDate] = useState(() => {
    if (initialDate) return initialDate;
    const today = Temporal.Now.zonedDateTimeISO(trip.time_zone)
      .toPlainDate()
      .toString();
    return today >= trip.start_date && today <= trip.end_date
      ? today
      : trip.start_date;
  });
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [editing, setEditing] = useState<
    Activity | { date: string; startsAt?: string } | null
  >(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const selectedHeading = useRef<HTMLHeadingElement>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [viewing, setViewing] = useState<number | null>(requestedActivity);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const dayRail = useRef<HTMLDivElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [dayOptionsOpen, setDayOptionsOpen] = useState(false);
  const dayOptionsTrigger = useRef<HTMLButtonElement>(null);
  const dayToolTrigger = useRef<HTMLButtonElement | null>(null);
  const [expenseView, setExpenseView] =
    useState<ActivityExpenseView>("overview");
  const [expenseActivity, setExpenseActivity] = useState(viewing);
  const detailContent = useRef<HTMLDivElement>(null);
  const financeScroll = useRef<Partial<Record<ActivityExpenseView, number>>>(
    {},
  );
  const financeFocus = useRef<string | null>(null);
  const [editSection, setEditSection] = useState<
    "details" | "place" | "notes" | "checklist"
  >("details");
  const [openSections, setOpenSections] = useState<string[]>([]);
  const sectionForms = useRef<Record<string, HTMLFormElement | null>>({});
  const sectionDirty = useRef<Record<string, { current: boolean }>>({});
  const sectionInputs = useRef<Record<string, ActivityInput>>({});
  const editRequestKey = useRef<string | undefined>(undefined);
  const collectingEdits = useRef(false);
  const savingEdits = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const discardClosesDrawer = useRef(false);
  if (expenseActivity !== viewing) {
    setExpenseActivity(viewing);
    setExpenseView("overview");
  }
  function navigateExpenses(next: ActivityExpenseView) {
    const reader = detailContent.current?.closest(
      "[data-slot='trip-dialog-reader']",
    );
    financeScroll.current[expenseView] = reader?.scrollTop ?? 0;
    financeFocus.current =
      next === "overview"
        ? "[data-finance-link='details']"
        : expenseView === "loans" && next === "details"
          ? "[data-finance-link='loans']"
          : null;
    setExpenseView(next);
  }
  useEffect(() => {
    financeScroll.current = {};
  }, [viewing]);
  useEffect(() => {
    const reader = detailContent.current?.closest(
      "[data-slot='trip-dialog-reader']",
    );
    if (reader) reader.scrollTop = financeScroll.current[expenseView] ?? 0;
    if (financeFocus.current)
      detailContent.current
        ?.querySelector<HTMLElement>(financeFocus.current)
        ?.focus({ preventScroll: true });
    financeFocus.current = null;
  }, [expenseView, viewing]);
  function setSelected(date: string) {
    setViewing(null);
    setSelectedDate(date);
    onDateChange?.(date);
  }
  const selected =
    selectedDate < trip.start_date
      ? trip.start_date
      : selectedDate > trip.end_date
        ? trip.end_date
        : selectedDate;
  const dates = planning
    ? tripDays(trip)
    : visibleDates(trip.start_date, trip.end_date, selected);
  const showPlan = (open: boolean) =>
    router.push(`/trips/${trip.id}${open ? "?view=plan" : ""}`, {
      scroll: false,
    });
  useEffect(() => {
    const rail = dayRail.current;
    const current = rail?.querySelector<HTMLElement>('[aria-current="date"]');
    if (rail && current && rail.scrollWidth > rail.clientWidth) {
      rail.scrollTo({
        left:
          current.offsetLeft -
          rail.offsetLeft -
          (rail.clientWidth - current.clientWidth) / 2,
      });
    }
  }, [selected]);
  // One day early so last night's overnight activity carries into the first day.
  // shortcut: an activity over 24h that starts before that isn't fetched; needs an API overlap filter.
  const from = boundary(moveDate(dates[0], -1), trip.time_zone);
  const before = boundary(moveDate(dates[dates.length - 1], 1), trip.time_zone);
  const activities = useQuery({
    queryKey: ["trip", trip.id, "activities", "board", from, before],
    queryFn: ({ signal }) => api.listRange(from, before, signal),
    retry: false,
  });
  const conflicts = useQuery({
    queryKey: ["trip", trip.id, "conflicts", "all"],
    queryFn: ({ signal }) => api.conflicts(signal),
    retry: false,
  });
  const dayStart = boundary(selected, trip.time_zone);
  const dayEnd = boundary(moveDate(selected, 1), trip.time_zone);
  const dayConflicts =
    conflicts.data?.filter(
      (conflict) =>
        Temporal.Instant.compare(conflict.overlap_starts_at, dayEnd) < 0 &&
        Temporal.Instant.compare(conflict.overlap_ends_at, dayStart) > 0,
    ) ?? [];
  const missing = [activities.error, conflicts.error].find(
    (error) => error instanceof ApiError && error.status === 404,
  );
  useEffect(() => {
    if (missing) void onFailure(missing);
  }, [missing, onFailure]);
  const linkedActivity = useQuery({
    queryKey: ["trip", trip.id, "activity", viewing],
    enabled: viewing !== null && viewing === requestedActivity,
    queryFn: ({ signal }) => api.get(viewing!, signal),
    retry: false,
  });
  const [lastRequested, setLastRequested] = useState(requestedActivity);
  const newActivityDirty = useRef(false);
  if (lastRequested !== requestedActivity) {
    setLastRequested(requestedActivity);
    setViewing(requestedActivity);
  }
  const viewedActivity =
    !missing && !activities.isError
      ? (activities.data?.find((activity) => activity.id === viewing) ??
        (viewing !== null && viewing === requestedActivity
          ? linkedActivity.data
          : undefined))
      : undefined;
  if (
    viewing !== null &&
    !activities.isPending &&
    !viewedActivity &&
    (requestedActivity === null || linkedActivity.isError)
  )
    setViewing(null);
  const viewedCreator = participants?.find(
    (person) => person.user_id === viewedActivity?.created_by_user_id,
  );
  const returnFocus = (trigger: HTMLButtonElement | null) =>
    trigger?.isConnected && !trigger.disabled && trigger.getClientRects().length
      ? trigger
      : selectedHeading.current;
  const editedActivity = editing && "id" in editing ? editing : null;
  const detailActivity = viewedActivity ?? editedActivity;
  const focusSection = () =>
    requestAnimationFrame(() =>
      detailContent.current
        ?.closest("[role=dialog]")
        ?.querySelector<HTMLElement>(`[data-edit-section="${editSection}"]`)
        ?.focus(),
    );
  const newDate = editing && "date" in editing ? editing.date : undefined;
  const today = Temporal.Now.zonedDateTimeISO(trip.time_zone)
    .toPlainDate()
    .toString();
  const dayNumber =
    Temporal.PlainDate.from(selected).since(
      Temporal.PlainDate.from(trip.start_date),
    ).days + 1;
  const dayCount =
    Temporal.PlainDate.from(trip.end_date).since(
      Temporal.PlainDate.from(trip.start_date),
    ).days + 1;
  const selectedActivities = (activities.data ?? [])
    .filter((activity) => runsOnDate(activity, selected, trip.time_zone))
    .sort((a, b) => Temporal.Instant.compare(a.starts_at, b.starts_at));
  function addActivity(date: string, trigger: HTMLButtonElement) {
    const dayActivities =
      activities.data?.filter(
        (activity) => localDate(activity.starts_at, trip.time_zone) === date,
      ) ?? [];
    const latestEnd = dayActivities.reduce<string | undefined>(
      (latest, activity) =>
        !latest || Temporal.Instant.compare(activity.ends_at, latest) > 0
          ? activity.ends_at
          : latest,
      undefined,
    );
    editTrigger.current = trigger;
    api.reset();
    setEditing({
      date,
      startsAt:
        latestEnd && localDate(latestEnd, trip.time_zone) === date
          ? latestEnd
          : undefined,
    });
  }
  const closeEditor = () => {
    if (api.pending) return false;
    if (
      editedActivity &&
      Object.values(sectionDirty.current).some((dirty) => dirty.current)
    ) {
      setConfirmDiscard(true);
      return false;
    }
    api.reset();
    if (editedActivity) setViewing(editedActivity.id);
    setEditing(null);
    setOpenSections([]);
    sectionDirty.current = {};
    editRequestKey.current = undefined;
    if (editedActivity) focusSection();
    return true;
  };

  const dayTools = (
    <DayTools
      trip={trip}
      selected={selected}
      today={today}
      setSelected={setSelected}
      dayOptionsOpen={dayOptionsOpen}
      setDayOptionsOpen={setDayOptionsOpen}
      setMapOpen={setMapOpen}
      setConflictsOpen={setConflictsOpen}
      conflictsFailed={conflicts.isError}
      dayConflictCount={dayConflicts.length}
      dayToolTriggerRef={dayToolTrigger}
      dayOptionsTriggerRef={dayOptionsTrigger}
      onEditPlan={canEdit ? () => showPlan(true) : undefined}
    />
  );
  const dayToolDialogs = (
    <>
      <DayMapDialog
        trip={trip}
        selected={selected}
        mapOpen={mapOpen}
        setMapOpen={setMapOpen}
        finalFocus={() => returnFocus(dayToolTrigger.current)}
        activitiesQuery={activities}
      />
      <DayConflictsDialog
        trip={trip}
        selected={selected}
        conflictsOpen={conflictsOpen}
        setConflictsOpen={setConflictsOpen}
        finalFocus={() =>
          editing ? false : returnFocus(dayToolTrigger.current)
        }
        conflictsQuery={conflicts}
        dayConflicts={dayConflicts}
        loaded={activities.data ?? []}
        onUnavailable={api.refresh}
        onViewDay={(date) => {
          setSelected(date);
          setConflictsOpen(false);
        }}
        onEdit={
          canEdit
            ? (activity) => {
                setConflictsOpen(false);
                api.reset();
                setViewing(activity.id);
                setEditSection("details");
                setOpenSections(["details"]);
                sectionDirty.current = { details: { current: false } };
                setEditing(activity);
              }
            : undefined
        }
      />
    </>
  );

  // Add activity's prep tasks are created up for grabs once the activity exists.
  // Each key extends the activity's request key, so a retry can't add duplicates.
  async function addPrepTasks(
    activityID: number,
    titles: string[],
    requestKey?: string,
  ) {
    try {
      for (const [index, title] of titles.entries())
        await prepApi.create(
          {
            title,
            activity_id: activityID,
            date: null,
            due_date: null,
            kind: "one_person",
            assignee_user_id: null,
          },
          requestKey && `${requestKey}-prep-${index}`,
          index === titles.length - 1
            ? `${plural(titles.length, "prep task")} added.`
            : "",
        );
    } catch {
      toast.error(
        "The activity was saved, but some prep tasks weren't added. Add them from the activity.",
      );
    }
  }

  const activityForm = editing && (
    <ActivityForm
      titleRef={titleInput}
      dirtyRef={editedActivity ? undefined : newActivityDirty}
      section={editedActivity ? editSection : undefined}
      key={newDate ?? editedActivity?.id}
      expensePeople={participants ?? []}
      expenseUserID={current?.user_id}
      initialValue={editedActivity ?? undefined}
      initialDate={newDate}
      initialStartsAt={
        editing && "date" in editing ? editing.startsAt : undefined
      }
      initialPlace={editedActivity?.place ?? null}
      tripZone={trip.time_zone}
      tripID={trip.id}
      tripStart={trip.start_date}
      tripEnd={trip.end_date}
      tripStartsAt={trip.starts_at}
      tripEndsAt={trip.ends_at}
      pending={api.pending || !canEdit}
      error={api.error}
      onCancel={closeEditor}
      onSubmit={async (input, requestKey, prepTasks = []) => {
        if (!canEdit || api.pending) return;
        try {
          const changes = {
            details: {
              title: input.title,
              category: input.category,
              starts_at: input.starts_at,
              ends_at: input.ends_at,
            },
            place: { place_id: input.place_id },
            notes: { notes: input.notes },
            checklist: { checklist: input.checklist },
          }[editSection];
          const payload = editedActivity
            ? {
                ...(detailActivity ?? editedActivity),
                time_zone: trip.time_zone,
                ...changes,
              }
            : input;
          const saved = await api.save(payload, editedActivity?.id, requestKey);
          if (saved) {
            setEditing(null);
            setSelected(localDate(payload.starts_at, trip.time_zone));
            if (saved !== true) {
              // On the plan the new card shows in its day, ready to add the next one.
              if (!planning) setViewing(saved.id);
              await addPrepTasks(saved.id, prepTasks, requestKey);
            } else if (editedActivity) setViewing(editedActivity.id);
            if (editedActivity) focusSection();
          }
        } catch {
          /* The form retains its values and displays the API error. */
        }
      }}
    />
  );

  const startSectionEdit = (section: typeof editSection) => {
    if (!canEdit || api.pending || !detailActivity) return;
    api.reset();
    setEditSection(section);
    if (!editedActivity) setEditing(detailActivity);
    if (!openSections.includes(section)) {
      sectionDirty.current[section] = { current: false };
      setOpenSections([...openSections, section]);
    }
  };
  const undoSection = (section: typeof editSection) => {
    const remaining = openSections.filter((value) => value !== section);
    delete sectionDirty.current[section];
    setOpenSections(remaining);
    api.reset();
    if (!remaining.length) {
      setEditing(null);
      editRequestKey.current = undefined;
    }
    requestAnimationFrame(() =>
      detailContent.current
        ?.closest("[role=dialog]")
        ?.querySelector<HTMLElement>(`[data-edit-section="${section}"]`)
        ?.focus(),
    );
  };
  const sectionEditButton = (section: typeof editSection, label: string) =>
    canEdit && (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="-mr-[15px] text-muted-foreground hover:text-primary focus-visible:text-primary"
        aria-label={
          openSections.includes(section)
            ? `Undo changes to ${section === "details" ? "activity details" : section === "checklist" ? "to do" : section}`
            : label
        }
        data-edit-section={section}
        disabled={api.pending}
        onClick={() =>
          openSections.includes(section)
            ? undoSection(section)
            : startSectionEdit(section)
        }
      >
        {openSections.includes(section) ? (
          <ArrowCounterClockwiseIcon aria-hidden="true" className="size-4" />
        ) : (
          <PencilSimpleIcon aria-hidden="true" className="size-3.5" />
        )}
      </Button>
    );
  const sectionAddButton = (section: typeof editSection, label: string) =>
    canEdit && (
      <Button
        type="button"
        variant="link"
        className="min-h-11 px-0"
        data-edit-section={section}
        disabled={api.pending}
        onClick={() => startSectionEdit(section)}
      >
        <PlusIcon aria-hidden="true" className="size-3.5" />
        {label}
      </Button>
    );

  const editForms = Object.fromEntries(
    openSections.map((name) => {
      const section = name as typeof editSection;
      return [
        section,
        editedActivity && (
          <div key={section} className="relative">
            {/* Sits on the form's own heading row, like the edit icon does. */}
            <div
              className={
                section === "details"
                  ? "flex justify-end"
                  : "absolute -top-2 right-0 z-10"
              }
            >
              {sectionEditButton(section, "Undo changes")}
            </div>
            <ActivityForm
              section={section}
              formRef={(element) => {
                sectionForms.current[section] = element;
              }}
              onDirtyChange={(dirty) => {
                if (sectionDirty.current[section])
                  sectionDirty.current[section].current = dirty;
              }}
              hideActions
              initialValue={editedActivity}
              initialPlace={editedActivity.place}
              tripZone={trip.time_zone}
              tripID={trip.id}
              tripStart={trip.start_date}
              tripEnd={trip.end_date}
              tripStartsAt={trip.starts_at}
              tripEndsAt={trip.ends_at}
              pending={api.pending || !canEdit}
              error={null}
              onCancel={closeEditor}
              onSubmit={(input) => {
                sectionInputs.current[section] = input;
                if (!collectingEdits.current) void saveEdits();
              }}
            />
          </div>
        ),
      ];
    }),
  );
  const saveEdits = async () => {
    if (!canEdit || api.pending || savingEdits.current || !editedActivity)
      return;
    sectionInputs.current = {};
    collectingEdits.current = true;
    for (const section of openSections) {
      sectionForms.current[section]?.requestSubmit();
      if (!sectionInputs.current[section]) {
        collectingEdits.current = false;
        return;
      }
    }
    collectingEdits.current = false;
    const payload: ActivityInput = {
      ...(detailActivity ?? editedActivity),
      time_zone: trip.time_zone,
    };
    for (const section of openSections) {
      const input = sectionInputs.current[section];
      if (section === "details")
        Object.assign(payload, {
          title: input.title,
          category: input.category,
          starts_at: input.starts_at,
          ends_at: input.ends_at,
        });
      if (section === "place") payload.place_id = input.place_id;
      if (section === "notes") payload.notes = input.notes;
      if (section === "checklist") payload.checklist = input.checklist;
    }
    editRequestKey.current ??= crypto.randomUUID();
    savingEdits.current = true;
    try {
      const saved = await api.save(
        payload,
        editedActivity.id,
        editRequestKey.current,
      );
      if (!saved) return;
      setSelected(localDate(payload.starts_at, trip.time_zone));
      setViewing(saved === true ? editedActivity.id : saved.id);
      setEditing(null);
      setOpenSections([]);
      sectionDirty.current = {};
      editRequestKey.current = undefined;
      focusSection();
    } catch {
      /* Keep every section draft for retry. */
    } finally {
      savingEdits.current = false;
    }
  };
  const editActions = editedActivity && (
    <div className="w-full space-y-3">
      {!!api.error && <TripError error={api.error} />}
      <div className="flex justify-end gap-3">
        <Button
          variant="ghost"
          disabled={api.pending}
          onClick={() => {
            discardClosesDrawer.current = false;
            closeEditor();
          }}
        >
          Cancel
        </Button>
        <Button
          size="lg"
          disabled={api.pending || !canEdit}
          onClick={saveEdits}
        >
          {api.pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="coastal-itinerary flex min-w-0 flex-col gap-6 max-md:[&]:[gap:1rem]">
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent tripSheet>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your activity edits won&apos;t be saved. Prep tasks and expenses
              saved separately will stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button
              size="lg"
              variant="destructive"
              onClick={() => {
                sectionDirty.current = {};
                setConfirmDiscard(false);
                closeEditor();
                if (discardClosesDrawer.current) {
                  setViewing(null);
                  if (params.has("activity"))
                    router.replace(`/trips/${trip.id}`, { scroll: false });
                }
              }}
            >
              Discard changes
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ScheduleConflictDialog
        api={api}
        zone={trip.time_zone}
        // A dragged card has no form to go back to.
        cancelLabel={editing ? undefined : "Cancel"}
      />
      <section
        aria-labelledby="itinerary-heading"
        className={cn(
          "itinerary-workspace min-w-0",
          !planning &&
            "max-md:flex max-md:flex-col max-md:gap-4 lg:[&]:[display:grid] lg:[&]:[grid-template-columns:10rem_minmax(0,_1fr)] lg:[&]:[gap:1.75rem] lg:[&]:[align-items:start]",
        )}
      >
        {!planning && (
          <DayRail
            trip={trip}
            dates={dates}
            selected={selected}
            today={today}
            setSelected={setSelected}
            activitiesQuery={activities}
            dayRail={dayRail}
          />
        )}
        <div className="itinerary-agenda [min-width:0] [display:flex] [flex-direction:column] [gap:1rem]">
          {planning ? (
            <div
              className={cn(
                "flex items-center gap-3 md:relative md:isolate md:mt-2 md:overflow-hidden md:rounded-2xl md:px-6 md:py-4",
                tripTones[currentPhase(trip).phase].card,
                "max-md:bg-transparent",
              )}
            >
              <TripScene
                phase={currentPhase(trip).phase}
                className="absolute right-0 -bottom-3 -z-10 w-[34rem] max-md:hidden"
              />
              {/* The trip's name comes first for screen readers; phones show it in the bar above. */}
              <div className="flex min-w-0 flex-1 flex-col-reverse gap-0.5">
                <p className="text-xs leading-4 text-muted-foreground md:hidden">
                  Hold and drag to move. Tap to edit.
                </p>
                <div className="flex min-w-0 gap-1 text-[0.8125rem] leading-5 max-md:sr-only">
                  <h1 className="truncate">{trip.name}</h1>
                  <p className="shrink-0">
                    · {formatTripDates(trip.start_date, trip.end_date)} ·{" "}
                    {zoneLabel(trip.time_zone)}
                    <span className="max-xl:hidden">
                      {" "}
                      · Drag to move, click to edit
                    </span>
                  </p>
                </div>
                <h2
                  id="itinerary-heading"
                  ref={selectedHeading}
                  tabIndex={-1}
                  className="text-lg leading-[1.625rem] font-semibold outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-ring md:text-xl md:leading-7"
                >
                  Edit plan
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => showPlan(false)}
              >
                Done
              </Button>
            </div>
          ) : (
            <div className="itinerary-toolbar [background:var(--background)] flex flex-wrap items-center justify-between gap-2 md:[&_>_[data-slot='button']]:[min-height:2.75rem]">
              <h2 id="itinerary-heading" className="sr-only">
                Daily itinerary
              </h2>
              <div className="itinerary-day-heading [flex:1] [min-width:0] md:[&]:[flex:1_1_14rem]">
                <h3
                  id={`day-${selected}-heading`}
                  ref={selectedHeading}
                  tabIndex={-1}
                  className="day-summary text-lg leading-[1.625rem] font-semibold md:text-xl md:leading-7 outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <time dateTime={selected}>{fullDateLabel(selected)}</time>
                </h3>
                <p
                  role="status"
                  aria-live="polite"
                  className="itinerary-day-meta text-xs leading-4 [color:var(--muted-foreground)] [margin-top:0.25rem]"
                >
                  Day {dayNumber} of {dayCount} ·{" "}
                  {activities.isPending
                    ? "Loading activities…"
                    : activities.isError || missing
                      ? "Activities unavailable"
                      : `${selectedActivities.length} ${selectedActivities.length === 1 ? "activity" : "activities"} planned`}
                </p>
              </div>
              <div className="itinerary-day-summary [display:flex] [flex-direction:column] [gap:0.25rem] [&_nav_[data-slot='button']]:[color:var(--muted-foreground)] [&_nav_[data-slot='button']:hover]:[color:var(--foreground)] [&_nav_[data-slot='button']_>_svg]:[display:none] [&_nav_.day-tool-overlaps[data-slot='button']]:[color:#625333] max-md:[&]:[display:none] md:[&]:[flex-direction:row] md:[&]:[align-items:center] md:[&]:[justify-content:flex-end] md:[&]:[gap:0.75rem]">
                <div className="hidden md:block">{dayTools}</div>
              </div>
              <div className="md:hidden">
                <DayOptionsDialog
                  dayOptionsOpen={dayOptionsOpen}
                  setDayOptionsOpen={setDayOptionsOpen}
                  mapOpen={mapOpen}
                  conflictsOpen={conflictsOpen}
                  dayOptionsTrigger={dayOptionsTrigger}
                  dayTools={dayTools}
                />
              </div>
              {canEdit && !missing && activities.isSuccess && (
                <Button
                  type="button"
                  size="lg"
                  className="hidden md:inline-flex"
                  disabled={api.pending || editing !== null}
                  onClick={(event) =>
                    addActivity(selected, event.currentTarget)
                  }
                >
                  <PlusIcon aria-hidden="true" />
                  Add activity
                </Button>
              )}
            </div>
          )}
          {dayToolDialogs}
          {api.error && !editing && !deleting && (
            <TripError error={api.error} />
          )}
          <AddActivityDrawer
            open={!!editing && !editedActivity && canEdit}
            date={newDate ?? selected}
            planning={planning}
            busy={api.pending}
            titleInput={titleInput}
            finalFocus={() => returnFocus(editTrigger.current)}
            closeEditor={closeEditor}
            dirty={newActivityDirty}
          >
            {!editedActivity && activityForm}
          </AddActivityDrawer>
          {!missing &&
            (activities.isPending ? (
              <div
                role="status"
                className="timeline-loading space-y-3 [&>div]:[height:6rem] [&>div]:[margin-left:4.25rem] [&>div]:[border-radius:1rem] [&>div]:[background:var(--muted)] max-md:[&_>_div]:[margin-left:0]"
              >
                <span className="sr-only">Loading activities…</span>
                <div />
                <div />
                <div />
              </div>
            ) : activities.isError ? (
              <TripError
                error={activities.error}
                retry={() => void activities.refetch()}
                pending={activities.isFetching}
              />
            ) : planning ? (
              <PlanBoard
                trip={trip}
                activities={activities.data ?? []}
                selected={selected}
                today={today}
                api={api}
                addActivity={addActivity}
                adding={editing !== null}
                viewing={viewing}
                setViewing={setViewing}
                detailTriggerRef={detailTrigger}
              />
            ) : (
              <>
                <ActivityTimeline
                  trip={trip}
                  selected={selected}
                  selectedActivities={selectedActivities}
                  emptyAction={
                    canEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={api.pending || editing !== null}
                        onClick={(event) =>
                          addActivity(selected, event.currentTarget)
                        }
                      >
                        <PlusIcon aria-hidden="true" />
                        Add activity
                      </Button>
                    )
                  }
                  onFailure={onFailure}
                  currentUserID={current?.user_id}
                  viewing={viewing}
                  setViewing={setViewing}
                  detailTriggerRef={detailTrigger}
                />
              </>
            ))}
          {/* Phones: Expenses and Prep unfold from a button above Add activity. */}
          {!planning && (
            <div className="itinerary-fab-stack fixed right-[max(1.25rem,env(safe-area-inset-right,0px))] bottom-[var(--app-bottom)] pointer-events-none z-30 grid justify-items-end gap-3 md:hidden">
              <TripPagesMenu tripID={trip.id} />
              {canEdit && !missing && activities.isSuccess && (
                <Button
                  size="lg"
                  className="pointer-events-auto"
                  disabled={api.pending || editing !== null}
                  onClick={(event) =>
                    addActivity(selected, event.currentTarget)
                  }
                >
                  <PlusIcon aria-hidden="true" />
                  Add activity
                </Button>
              )}
            </div>
          )}
          <ActivityDetailsDrawer
            trip={trip}
            planning={planning}
            participants={participants}
            current={current}
            canEdit={canEdit}
            onFailure={onFailure}
            api={api}
            open={!!detailActivity || !!editedActivity}
            onDismissRequest={() => {
              if (
                editedActivity &&
                Object.values(sectionDirty.current).some(
                  (dirty) => dirty.current,
                )
              ) {
                discardClosesDrawer.current = true;
                setConfirmDiscard(true);
                return false;
              }
              return true;
            }}
            onOpenChange={(open) => {
              if (!open) {
                discardClosesDrawer.current = true;
                if (editing && !closeEditor()) return;
                setViewing(null);
                if (params.has("activity"))
                  router.replace(`/trips/${trip.id}`, { scroll: false });
              }
            }}
            finalFocus={() =>
              editing || deleting ? false : returnFocus(detailTrigger.current)
            }
            expenseView={expenseView}
            navigateExpenses={navigateExpenses}
            detailActivity={detailActivity}
            editedActivity={editedActivity}
            editSection={editSection}
            activityForm={activityForm}
            editForms={editForms}
            editActions={editActions}
            sectionEditButton={sectionEditButton}
            sectionAddButton={sectionAddButton}
            detailContent={detailContent}
            viewedCreator={viewedCreator}
            isEditing={editing !== null}
            setDeleting={setDeleting}
          />
          {deleting && canEdit && (
            <DeleteActivityDialog
              trip={trip}
              onFailure={onFailure}
              deleting={deleting}
              setDeleting={setDeleting}
              onDeleted={() => setViewing(null)}
              canEdit={canEdit}
              api={api}
              finalFocus={() => returnFocus(detailTrigger.current)}
            />
          )}
        </div>
      </section>
    </div>
  );
}
