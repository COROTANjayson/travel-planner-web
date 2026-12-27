"use client";

import { useRef, useState, type CSSProperties } from "react";
import { addDays, addMonths, format, isSameMonth, parseISO } from "date-fns";
import { CalendarDotsIcon, CaretDownIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TripDialog } from "@/components/shared/trip-dialog";
import { fieldRequired } from "@/components/shared/field-required";
import { formatTripDates, tripDayCount } from "@/lib/trips";

type Dates = { start: string; end: string };

export function TripRangeFields({
  dates,
  onChange,
  asRow = false,
  length,
}: {
  dates: Dates;
  onChange: (dates: Dates) => void;
  /** Trip settings: titles the mobile sheet "Trip dates". */
  asRow?: boolean;
  /** A fixed trip length in days: the day picked for one end sets the other. */
  length?: number;
}) {
  const [picker, setPicker] = useState<"sheet" | "inline" | null>(null);
  const [draft, setDraft] = useState(dates);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [month, setMonth] = useState<Date | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);
  // While picking, the field shows the draft so only one range is on screen.
  const shown = picker ? draft : dates;
  const reversed = !!dates.end && dates.end < dates.start;
  const validDraft = !!draft.start && draft.end >= draft.start;
  const shownValid = !!shown.start && shown.end >= shown.start;
  const months = picker === "inline" ? 2 : 1;
  const prompt = !length
    ? "Tap your first day, then your last."
    : pickingEnd
      ? "Tap your last day. The first day fills itself in."
      : "Tap your first day. The last day fills itself in.";

  function close() {
    setPicker(null);
    trigger.current?.focus();
  }

  function toggle(button: HTMLButtonElement) {
    trigger.current = button;
    if (picker) {
      close();
      return;
    }
    setDraft(dates);
    setPickingEnd(false);
    setMonth(dates.start ? parseISO(dates.start) : undefined);
    setPicker(
      window.matchMedia("(min-width: 768px)").matches ? "inline" : "sheet",
    );
  }

  function pickEnd(end: boolean) {
    setPickingEnd(end);
    const target = end ? draft.end : draft.start;
    if (!target) return;
    const day = parseISO(target);
    // With two months showing, an end in a later month sits in the right one.
    setMonth(
      end && months === 2 && !isSameMonth(day, parseISO(draft.start))
        ? addMonths(day, -1)
        : day,
    );
  }

  const ends = (["start", "end"] as const).map((field) => {
    const active = (field === "end") === pickingEnd;
    return (
      <button
        key={field}
        type="button"
        aria-pressed={active}
        disabled={field === "end" && !draft.start}
        onClick={() => pickEnd(field === "end")}
        className={`flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-md px-3 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 ${
          active
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <span className="text-xs">{field === "start" ? "Start" : "End"}</span>
        <span className="truncate text-sm font-medium">
          {draft[field] ? format(parseISO(draft[field]), "MMM d, yyyy") : "—"}
        </span>
      </button>
    );
  });

  const calendar = picker && (
    <>
      <div
        role="group"
        aria-label="Date to set"
        className="flex gap-1 rounded-lg bg-muted p-1"
      >
        {ends}
      </div>
      <Calendar
        autoFocus
        aria-label="Trip dates"
        mode="range"
        numberOfMonths={months}
        showOutsideDays={false}
        month={month}
        onMonthChange={setMonth}
        selected={
          draft.start
            ? {
                from: parseISO(draft.start),
                to: validDraft ? parseISO(draft.end) : undefined,
              }
            : undefined
        }
        onDayClick={(day) => {
          const date = format(day, "yyyy-MM-dd");
          if (length) {
            // From End, the day picked is the last one.
            const first = pickingEnd ? addDays(day, 1 - length) : day;
            setDraft({
              start: format(first, "yyyy-MM-dd"),
              end: format(addDays(first, length - 1), "yyyy-MM-dd"),
            });
            return;
          }
          setDraft(
            pickingEnd
              ? { ...draft, end: date }
              : // A new first day past the old last day starts a fresh range.
                { start: date, end: draft.end < date ? "" : draft.end },
          );
          setPickingEnd(true);
        }}
        className="mx-auto max-w-full bg-transparent p-0"
        // Two months must fit a laptop screen; inline beats the global 44px touch size.
        style={
          months === 2
            ? ({ "--cell-size": "2.25rem" } as CSSProperties)
            : undefined
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {validDraft
            ? dayLabel(tripDayCount(draft.start, draft.end))
            : draft.end
              ? "End date must be on or after the start date."
              : prompt}
        </p>
        <div className="ml-auto flex gap-2">
          {picker === "inline" && (
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
          )}
          <Button
            type="button"
            size={picker === "inline" ? "default" : "lg"}
            disabled={!validDraft}
            onClick={() => {
              onChange(draft);
              close();
            }}
          >
            Done
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div
      className="space-y-2"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || picker !== "inline") return;
        // Otherwise the dialog around the form closes too.
        event.stopPropagation();
        close();
      }}
    >
      <span
        id="trip-range-label"
        className={`block text-sm leading-none font-medium ${fieldRequired}`}
      >
        Dates
      </span>
      <Popover
        open={picker === "inline"}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <PopoverTrigger
          render={
            <Button
              id="trip-range"
              type="button"
              variant="outline"
              aria-labelledby="trip-range-label trip-range-value"
              aria-expanded={picker !== null}
              aria-invalid={reversed}
              aria-describedby={reversed ? "trip-range-error" : undefined}
              className="h-auto min-h-12 w-full justify-start gap-2.5 rounded-lg border-input px-3 text-left font-normal whitespace-normal aria-invalid:border-destructive md:min-h-11"
              onClick={(event) => toggle(event.currentTarget)}
            />
          }
        >
          <CalendarDotsIcon
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
          <span
            id="trip-range-value"
            className={`min-w-0 flex-1 text-base ${shown.start ? "" : "text-muted-foreground"}`}
          >
            {shown.start
              ? formatTripDates(shown.start, shown.end || shown.start)
              : "Pick your dates"}
          </span>
          {shownValid && (
            <span className="shrink-0 text-sm text-muted-foreground">
              {dayLabel(tripDayCount(shown.start, shown.end))}
            </span>
          )}
          <CaretDownIcon
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          // Too tall to flip on a laptop: slide up over the field instead of clipping.
          collisionAvoidance={{ side: "shift", align: "shift" }}
          className="max-h-(--available-height) w-auto max-w-[calc(100vw-2rem)] overflow-y-auto gap-4 rounded-xl p-4 shadow-lg"
        >
          {calendar}
        </PopoverContent>
      </Popover>
      {reversed && (
        <p
          role="alert"
          id="trip-range-error"
          className="text-sm text-destructive"
        >
          End date must be on or after the start date.
        </p>
      )}
      {picker === "sheet" && (
        <TripDialog
          title={asRow ? "Trip dates" : "When are you going?"}
          description={prompt}
          mobilePresentation="sheet"
          open
          onOpenChange={(open) => {
            if (!open) close();
          }}
          finalFocus={trigger}
          // Forces a backdrop when stacked on Trip settings, so the sheet behind is dimmed.
          backdropClassName="bg-black/40"
          bodyClassName="space-y-4 p-4"
        >
          {calendar}
        </TripDialog>
      )}
    </div>
  );
}

const dayLabel = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
