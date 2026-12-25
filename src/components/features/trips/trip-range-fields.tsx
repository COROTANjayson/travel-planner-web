"use client";

import { useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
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
  /** Trip settings: one field for both dates, picked in a popover on desktop. */
  asRow?: boolean;
  /** A fixed trip length in days: the day picked for one end sets the other. */
  length?: number;
}) {
  const [picker, setPicker] = useState<"sheet" | "inline" | null>(null);
  const [draft, setDraft] = useState(dates);
  const [pickingEnd, setPickingEnd] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const reversed = !!dates.end && dates.end < dates.start;
  const validDraft = !!draft.start && draft.end >= draft.start;
  const days =
    dates.start && dates.end && !reversed
      ? tripDayCount(dates.start, dates.end)
      : 0;
  const calendarDate = (pickingEnd && dates.end) || dates.start;
  const prompt = !length
    ? "Tap your first day, then your last."
    : pickingEnd
      ? "Tap your last day. The first day fills itself in."
      : "Tap your first day. The last day fills itself in.";

  function close() {
    setPicker(null);
    trigger.current?.focus();
  }

  function toggle(button: HTMLButtonElement, field: "start" | "end") {
    trigger.current = button;
    if (picker) {
      close();
      return;
    }
    setDraft(dates);
    setPickingEnd(field === "end" && !!dates.start);
    setPicker(
      window.matchMedia("(min-width: 768px)").matches ? "inline" : "sheet",
    );
  }

  const calendar = picker && (
    <>
      <Calendar
        autoFocus
        aria-label="Trip dates"
        mode="range"
        numberOfMonths={1}
        showOutsideDays={false}
        defaultMonth={calendarDate ? parseISO(calendarDate) : undefined}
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
            pickingEnd ? { ...draft, end: date } : { ...draft, start: date },
          );
          setPickingEnd(true);
        }}
        className="mx-auto max-w-full bg-transparent [--cell-size:clamp(2rem,9vw,2.75rem)]"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {validDraft
            ? `${formatTripDates(draft.start, draft.end)} · ${dayLabel(tripDayCount(draft.start, draft.end))}`
            : draft.end
              ? "End date must be on or after the start date."
              : prompt}
        </p>
        <div className="ml-auto flex gap-2">
          {picker === "inline" && !asRow && (
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
          )}
          <Button
            type="button"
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
      {asRow ? (
        <div className="space-y-2">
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
                  className="h-auto min-h-12 w-full justify-start gap-2.5 rounded-lg border-input px-3 text-left font-normal whitespace-normal md:min-h-11"
                  onClick={(event) => toggle(event.currentTarget, "start")}
                />
              }
            >
              <CalendarDotsIcon
                aria-hidden="true"
                className="shrink-0 text-muted-foreground"
              />
              <span id="trip-range-value" className="min-w-0 flex-1 text-base">
                {formatTripDates(dates.start, dates.end)}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground">
                {dayLabel(days)}
              </span>
              <CaretDownIcon
                aria-hidden="true"
                className="shrink-0 text-muted-foreground"
              />
            </PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={8}
              className="w-auto gap-4 rounded-xl p-4 shadow-lg"
            >
              {calendar}
            </PopoverContent>
          </Popover>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 md:gap-4">
          {(["start", "end"] as const).map((field) => (
            <div key={field} className="min-w-0 space-y-2">
              <span
                id={`trip-range-${field}-label`}
                className={`text-sm font-medium ${fieldRequired}`}
              >
                {field === "start" ? "Start" : "End"}
              </span>
              <Button
                id={`trip-range-${field}`}
                type="button"
                variant="outline"
                aria-labelledby={`trip-range-${field}-label trip-range-${field}-value`}
                aria-expanded={picker !== null}
                aria-invalid={field === "end" && reversed}
                aria-describedby={
                  field === "end" && reversed ? "trip-range-error" : undefined
                }
                className="h-auto min-h-12 w-full justify-start gap-2.5 rounded-lg border-input px-3 text-left font-normal whitespace-normal aria-invalid:border-destructive md:min-h-11"
                onClick={(event) => toggle(event.currentTarget, field)}
              >
                <CalendarDotsIcon
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                />
                <span
                  id={`trip-range-${field}-value`}
                  className={
                    dates[field]
                      ? "text-base"
                      : "text-base text-muted-foreground"
                  }
                >
                  {dates[field]
                    ? formatTripDates(dates[field], dates[field])
                    : "Pick a date"}
                </span>
              </Button>
            </div>
          ))}
        </div>
      )}
      {reversed && (
        <p
          role="alert"
          id="trip-range-error"
          className="text-sm text-destructive"
        >
          End date must be on or after the start date.
        </p>
      )}
      {picker === "inline" && !asRow && (
        <div className="space-y-4 rounded-xl border bg-card p-4">
          {calendar}
        </div>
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
