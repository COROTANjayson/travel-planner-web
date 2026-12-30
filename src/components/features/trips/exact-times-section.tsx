"use client";

import type { Dispatch, SetStateAction } from "react";
import { format, parseISO } from "date-fns";
import { zoneLabel } from "@/components/features/trips/trip-phase";
import type { Destination } from "@/components/features/trips/trip-form";
import {
  DateTimeField,
  type LocalDraft,
} from "@/components/shared/date-time-field";

export function ExactTimesSection({
  destination,
  times,
  setTimes,
  pending,
  setValidationError,
  dated = false,
}: {
  /** Creating a trip: the labels name the days, and a line says whose clock it is. */
  dated?: boolean;
  destination: Destination | null;
  times: { start: LocalDraft; end: LocalDraft };
  setTimes: Dispatch<SetStateAction<{ start: LocalDraft; end: LocalDraft }>>;
  pending: boolean;
  setValidationError: (error: string | undefined) => void;
}) {
  const day = (value: string) =>
    dated && value.slice(0, 10)
      ? ` ${format(parseISO(value.slice(0, 10)), "MMM d")}`
      : "";
  const created = dated
    ? { bareLabel: true, required: true, timeWheel: true }
    : {};
  return (
    <div className="space-y-3">
      {!destination && (
        <p className="text-sm text-muted-foreground">
          Choose a destination to enter times in its local time zone.
        </p>
      )}
      {destination && (
        <div className="grid grid-cols-2 gap-2.5 md:gap-4">
          <DateTimeField
            id="trip-start"
            label={`Arrive${day(times.start.value)}`}
            {...created}
            split
            hideDate
            zone={destination.time_zone}
            draft={times.start}
            disabled={pending}
            onChange={(start) => {
              setTimes((current) => ({ ...current, start }));
              setValidationError(undefined);
            }}
          />
          <DateTimeField
            id="trip-end"
            label={`Leave${day(times.end.value)}`}
            {...created}
            split
            hideDate
            zone={destination.time_zone}
            draft={times.end}
            disabled={pending}
            onChange={(end) => {
              setTimes((current) => ({ ...current, end }));
              setValidationError(undefined);
            }}
          />
        </div>
      )}
      {dated && destination && (
        <p className="text-xs leading-4 text-muted-foreground md:text-[13px] md:leading-5">
          {zoneLabel(destination.time_zone)}. Activities will need to fit
          between these.
        </p>
      )}
    </div>
  );
}
