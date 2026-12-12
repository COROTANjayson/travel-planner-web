"use client";

import type { Dispatch, SetStateAction } from "react";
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
}: {
  destination: Destination | null;
  times: { start: LocalDraft; end: LocalDraft };
  setTimes: Dispatch<SetStateAction<{ start: LocalDraft; end: LocalDraft }>>;
  pending: boolean;
  setValidationError: (error: string | undefined) => void;
}) {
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
            label="Arrive"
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
            label="Leave"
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
    </div>
  );
}
