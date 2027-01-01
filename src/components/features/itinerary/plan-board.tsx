"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { DotsSixVerticalIcon, PlusIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ActivityCard } from "@/components/features/itinerary/activity-card";
import { CategoryBadge } from "@/components/features/itinerary/category-badge";
import { Button } from "@/components/ui/button";
import { dateLabel, localDate, timeLabel } from "@/lib/activity-time";
import type { Activity, ScheduleMove, useItineraryApi } from "@/lib/itinerary";
import { dropTime, tripDays } from "@/lib/trip-moves";
import type { Trip } from "@/lib/trips";
import { cn } from "@/lib/utils";

type Times = { starts_at: string; ends_at: string };
type Gap = { date: string; index: number };
type Box = { left: number; right: number; top: number };

const gapID = ({ date, index }: Gap) => `${date}/${index}`;
const parseGap = (id: string | number): Gap => {
  const [date, index] = String(id).split("/");
  return { date, index: Number(index) };
};

/** Gaps in the column nearest to x: side by side on desktop, all stacked on phones. */
function gapsAt<T extends { box: Box }>(gaps: T[], x: number) {
  const away = ({ box }: T) => Math.max(box.left - x, x - box.right, 0);
  const nearest = Math.min(...gaps.map(away));
  return gaps.filter((gap) => away(gap) === nearest);
}

const nearestGap: CollisionDetection = ({
  droppableContainers,
  droppableRects,
  pointerCoordinates,
  collisionRect,
}) => {
  const x =
    pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2;
  const y = pointerCoordinates?.y ?? collisionRect.top;
  const gaps = droppableContainers.flatMap(({ id }) => {
    const box = droppableRects.get(id);
    return box ? [{ id, box }] : [];
  });
  return gapsAt(gaps, x)
    .sort((a, b) => Math.abs(a.box.top - y) - Math.abs(b.box.top - y))
    .slice(0, 1);
};

/** Arrow keys step from gap to gap; left and right change the day on desktop. */
const stepGap: KeyboardCoordinateGetter = (event, { context }) => {
  const { over, droppableRects, collisionRect } = context;
  const from = over && droppableRects.get(over.id);
  if (!from || !collisionRect) return;
  const step = {
    [KeyboardCode.Up]: [0, -1],
    [KeyboardCode.Down]: [0, 1],
    [KeyboardCode.Left]: [-1, 0],
    [KeyboardCode.Right]: [1, 0],
  }[event.code];
  if (!step) return;
  event.preventDefault();
  const [dx, dy] = step;
  const ahead = [...droppableRects.values()].filter((box) =>
    dx
      ? (box.left - from.left) * dx > 1
      : Math.abs(box.left - from.left) <= 1 && (box.top - from.top) * dy > 1,
  );
  const distance = (box: Box) =>
    Math.abs(box.left - from.left) * 10_000 + Math.abs(box.top - from.top);
  const target = ahead.sort((a, b) => distance(a) - distance(b))[0];
  return target && { x: target.left, y: target.top };
};

function TimeRange({ times, zone }: { times: Times; zone: string }) {
  const day = localDate(times.starts_at, zone);
  const endDay = localDate(times.ends_at, zone);
  return (
    <>
      {timeLabel(times.starts_at, zone)} – {timeLabel(times.ends_at, zone)}
      {endDay > day && ` · ends ${dateLabel(endDay)}`}
    </>
  );
}

function DropGap({
  gap,
  dragging,
  over,
  label,
}: {
  gap: Gap;
  dragging: boolean;
  over: boolean;
  label: string;
}) {
  const { setNodeRef } = useDroppable({ id: gapID(gap) });
  return (
    <>
      {/* Zero height, measured as the drag starts, so opening a slot never moves the targets. */}
      <li ref={setNodeRef} aria-hidden="true" className="h-0" />
      {dragging && over && (
        <li
          aria-hidden="true"
          className="my-2 flex min-h-16 items-center justify-center rounded-[1rem] border border-dashed border-primary bg-secondary p-3 text-xs font-medium text-primary"
        >
          {label}
        </li>
      )}
    </>
  );
}

function PlanEntry({
  activity,
  zone,
  viewing,
  setViewing,
  detailTriggerRef,
  disabled,
}: {
  activity: Activity;
  zone: string;
  viewing: number | null;
  setViewing: (id: number | null) => void;
  detailTriggerRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({ id: activity.id, disabled });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={cn(
        "touch-manipulation select-none [-webkit-touch-callout:none] max-md:flex max-md:items-center max-md:gap-1 max-md:border-t max-md:py-1 md:py-1.5",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex items-center gap-1 md:mb-1 md:px-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          aria-label={`Move ${activity.title}`}
          className="relative grid size-6 shrink-0 cursor-grab place-items-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-2.5 focus-visible:outline-2 focus-visible:outline-ring md:after:-inset-1"
        >
          <DotsSixVerticalIcon
            aria-hidden="true"
            className="size-5 md:size-4"
          />
        </button>
        <p className="text-[0.8125rem] leading-5 font-semibold tabular-nums max-md:hidden">
          <TimeRange times={activity} zone={zone} />
        </p>
      </div>
      <div className="max-md:hidden [&_.activity-card-body>p]:mt-1.5 [&_[data-slot='card']]:rounded-[1rem] [&_[data-slot='card']]:py-3 [&_[data-slot='card']]:transition-shadow [&_[data-slot='card']]:hover:shadow-[0_4px_14px_#123c401f] [&_button[data-selected]]:outline-2 [&_button[data-selected]]:-outline-offset-2 [&_button[data-selected]]:outline-primary [&_h4]:text-base [&_h4]:leading-[1.375rem]">
        <ActivityCard
          activity={activity}
          viewing={viewing}
          setViewing={setViewing}
          detailTriggerRef={detailTriggerRef}
        />
      </div>
      <CategoryBadge
        category={activity.category}
        iconOnly
        className="mx-1 md:hidden"
      />
      <button
        type="button"
        aria-label={`View details for ${activity.title}`}
        aria-haspopup="dialog"
        className="min-h-14 min-w-0 flex-1 rounded-lg px-1 py-2 text-left outline-none focus-visible:outline-2 focus-visible:outline-ring md:hidden"
        onClick={(event) => {
          detailTriggerRef.current = event.currentTarget;
          setViewing(activity.id);
        }}
      >
        <EntrySummary activity={activity} times={activity} zone={zone} />
      </button>
    </li>
  );
}

function EntrySummary({
  activity,
  times,
  zone,
}: {
  activity: Activity;
  times: Times;
  zone: string;
}) {
  return (
    <>
      <span className="block text-base leading-[1.375rem] font-semibold break-words text-foreground">
        {activity.title}
      </span>
      <span className="mt-1 block text-xs leading-4 break-words text-muted-foreground tabular-nums">
        <TimeRange times={times} zone={zone} />
      </span>
    </>
  );
}

/** Edit plan: the whole trip as one column per day. A drop saves at once. */
export function PlanBoard({
  trip,
  activities,
  selected,
  today,
  api,
  addActivity,
  adding,
  viewing,
  setViewing,
  detailTriggerRef,
}: {
  trip: Trip;
  activities: Activity[];
  /** The day the itinerary was on; the board opens scrolled to it. */
  selected: string;
  today: string;
  api: ReturnType<typeof useItineraryApi>;
  addActivity: (date: string, trigger: HTMLButtonElement) => void;
  adding: boolean;
  viewing: number | null;
  setViewing: (id: number | null) => void;
  detailTriggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const zone = trip.time_zone;
  const contextID = useId();
  const board = useRef<HTMLDivElement>(null);
  const openedOn = useRef(selected);
  useEffect(() => {
    const day = board.current?.querySelector<HTMLElement>(
      `[data-date="${openedOn.current}"]`,
    );
    if (board.current && day) board.current.scrollLeft = day.offsetLeft;
  }, []);
  const [activeID, setActiveID] = useState<number | null>(null);
  const [over, setOver] = useState<Gap | null>(null);
  // Shows the card in its new place while the move saves.
  const [saving, setSaving] = useState<(Times & { id: number }) | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: stepGap }),
  );
  const placed = activities
    .map((activity) =>
      activity.id === saving?.id ? { ...activity, ...saving } : activity,
    )
    .sort(
      (a, b) =>
        Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.id - b.id,
    );
  const onDay = (date: string) =>
    placed.filter((activity) => localDate(activity.starts_at, zone) === date);
  const active = placed.find((activity) => activity.id === activeID);

  /** The times a drop in this gap gives; the activity's own times if it hasn't moved. */
  function landing(id: number, gap: Gap): Times | null {
    const moved = placed.find((activity) => activity.id === id);
    if (!moved) return null;
    const day = onDay(gap.date);
    const from = day.indexOf(moved);
    if (from >= 0 && (gap.index === from || gap.index === from + 1))
      return moved;
    return dropTime(
      moved,
      gap.date,
      day.filter((activity) => activity !== moved),
      from >= 0 && gap.index > from ? gap.index - 1 : gap.index,
      trip,
    );
  }
  const label = (times: Times | null) =>
    times
      ? `${timeLabel(times.starts_at, zone)} – ${timeLabel(times.ends_at, zone)}`
      : "Doesn’t fit here";
  const target = active && over ? landing(active.id, over) : null;

  async function undo(saved: Activity, before: Times, moved: ScheduleMove[]) {
    try {
      const { starts_at, ends_at } = before;
      const done = await api.save(
        {
          ...saved,
          time_zone: zone,
          starts_at,
          ends_at,
          // Each move raised the activity's version by one.
          move_activities: moved.map((move) => ({
            id: move.id,
            version: move.version + 1,
            starts_at: move.starts_at,
          })),
        },
        saved.id,
        crypto.randomUUID(),
        "Move undone.",
      );
      if (done || done === null) return;
    } catch {
      /* Reported below; the page may have changed since. */
    }
    toast.error("Couldn’t undo the move. Please try again on the plan.");
  }

  async function drop(id: number, gap: Gap) {
    const activity = activities.find((item) => item.id === id);
    if (!activity || api.pending) return;
    const times = landing(id, gap);
    if (!times) {
      toast.error(
        `${activity.title} doesn’t fit there. Try another time or day.`,
      );
      return;
    }
    if (Date.parse(times.starts_at) === Date.parse(activity.starts_at)) return;
    const { starts_at, ends_at } = times;
    setSaving({ id, starts_at, ends_at });
    try {
      const saved = await api.save(
        { ...activity, time_zone: zone, starts_at, ends_at },
        id,
        crypto.randomUUID(),
        "",
      );
      if (saved && saved !== true)
        toast.success(
          `Moved to ${dateLabel(localDate(starts_at, zone))} · ${timeLabel(starts_at, zone)}`,
          {
            action: {
              label: "Undo",
              onClick: () => void undo(saved, activity, saved.moved),
            },
          },
        );
    } catch {
      /* The card goes back and the page displays the API error. */
    } finally {
      setSaving(null);
    }
  }

  const title = (id: string | number) =>
    placed.find((activity) => activity.id === id)?.title ?? "Activity";
  const place = (id: string | number, gapKey: string | number) => {
    const gap = parseGap(gapKey);
    return `${dateLabel(gap.date)}, ${label(landing(Number(id), gap))}`;
  };

  return (
    <DndContext
      id={contextID}
      sensors={sensors}
      collisionDetection={nearestGap}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Press Space or Enter to pick up. Use the arrow keys to choose a time or day, Space or Enter to drop, Escape to cancel.",
        },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${title(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over ? place(active.id, over.id) : undefined,
          onDragEnd: ({ active, over }) =>
            over
              ? `${title(active.id)} dropped. ${place(active.id, over.id)}`
              : `${title(active.id)} dropped.`,
          onDragCancel: ({ active }) =>
            `Move cancelled. ${title(active.id)} stays where it was.`,
        },
      }}
      onDragStart={({ active }) => setActiveID(Number(active.id))}
      onDragOver={({ over }) => setOver(over && parseGap(over.id))}
      onDragCancel={() => {
        setActiveID(null);
        setOver(null);
      }}
      onDragEnd={({ active, over }) => {
        setActiveID(null);
        setOver(null);
        if (over) void drop(Number(active.id), parseGap(over.id));
      }}
    >
      {/* Desktop: fills the screen below the headings and scrolls both ways
          itself, so the day headings and the sideways scrollbar stay in view. */}
      <div
        ref={board}
        role="region"
        aria-label="Trip days"
        className="min-w-0 md:relative md:h-[calc(100dvh-var(--plan-top))] md:min-h-80 md:overflow-auto md:overscroll-x-contain md:[--plan-top:13.75rem] md:rounded-[1.25rem] [&::-webkit-scrollbar]:size-2 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-corner]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent lg:[--plan-top:9.25rem]"
      >
        <div className="flex max-md:flex-col max-md:gap-4 md:w-max md:min-w-full md:items-start md:gap-3 md:pr-1">
          {tripDays(trip).map((date) => {
            const day = onDay(date);
            const planned = day.length ? `${day.length} planned` : "Open day";
            const gap = (index: number) => (
              <DropGap
                gap={{ date, index }}
                dragging={!!active}
                over={over?.date === date && over.index === index}
                label={label(target)}
              />
            );
            return (
              <section
                key={date}
                data-date={date}
                aria-labelledby={`plan-${date}`}
                className="min-w-0 md:w-58 md:max-w-100 md:shrink-0 md:grow"
              >
                <div className="md:sticky md:top-0 md:z-20 md:bg-background md:pb-1">
                  <div
                    className={cn(
                      "flex items-center gap-3 max-md:min-h-11 md:rounded-[1rem] md:px-3 md:py-1.5",
                      date === today && "md:bg-(--ocean) md:text-white",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="text-2xl leading-8 font-semibold max-md:hidden"
                    >
                      {Number(date.slice(-2))}
                    </span>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 md:block">
                      <h3
                        id={`plan-${date}`}
                        aria-label={`${dateLabel(date)}${date === today ? ", Today" : ""}`}
                        className="text-sm leading-5 font-semibold md:font-medium"
                      >
                        {/* Desktop shows the day number beside it. */}
                        <span className="md:hidden">{dateLabel(date)}</span>
                        <span className="max-md:hidden">
                          {dateLabel(date).split(",")[0]}
                        </span>
                        {date === today && " · Today"}
                      </h3>
                      <p
                        className={cn(
                          "text-xs leading-4 text-muted-foreground",
                          date === today && "md:text-white",
                        )}
                      >
                        {planned}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn("md:hidden", active && "invisible")}
                      aria-label={`Add activity on ${dateLabel(date)}`}
                      disabled={api.pending || adding}
                      onClick={(event) =>
                        addActivity(date, event.currentTarget)
                      }
                    >
                      <PlusIcon aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <ul>
                  {day.map((activity, index) => (
                    <Fragment key={activity.id}>
                      {gap(index)}
                      <PlanEntry
                        activity={activity}
                        zone={zone}
                        viewing={viewing}
                        setViewing={setViewing}
                        detailTriggerRef={detailTriggerRef}
                        disabled={api.pending}
                      />
                    </Fragment>
                  ))}
                  {gap(day.length)}
                  {!day.length && !(active && over?.date === date) && (
                    <li className="text-xs leading-4 text-muted-foreground max-md:pb-2 md:my-2 md:flex md:min-h-16 md:items-center md:justify-center md:rounded-[1rem] md:border md:border-dashed md:p-3">
                      <span className="md:hidden">Nothing planned</span>
                      <span className="max-md:hidden">
                        Drop an activity here
                      </span>
                    </li>
                  )}
                </ul>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  // Kept in place while dragging so the columns don't jump.
                  className={cn(
                    "mt-1 w-full text-primary max-md:hidden",
                    active && "invisible",
                  )}
                  aria-label={`Add activity on ${dateLabel(date)}`}
                  disabled={api.pending || adding}
                  onClick={(event) => addActivity(date, event.currentTarget)}
                >
                  <PlusIcon aria-hidden="true" />
                  Add activity
                </Button>
              </section>
            );
          })}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="-rotate-2 cursor-grabbing rounded-[1rem] border bg-card p-3 shadow-[0_8px_24px_#123c4033]">
            <EntrySummary
              activity={active}
              times={target ?? active}
              zone={zone}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
