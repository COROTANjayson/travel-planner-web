"use client";

import { CalendarDotsIcon, ClockIcon, MapPinIcon } from "@phosphor-icons/react";
import {
  currentPhase,
  TripBadge,
  tripTones,
  zoneLabel,
} from "@/components/features/trips/trip-phase";
import { TripScene } from "@/components/features/trips/trip-scene";
import { formatActivityRange } from "@/lib/activity-time";
import { cn } from "@/lib/utils";
import { formatTripDates, type Trip } from "@/lib/trips";

export function TripSummary({ trip }: { trip: Trip }) {
  const { phase, label } = currentPhase(trip);
  const tone = tripTones[phase];
  return (
    <div
      className={cn(
        "trip-summary @container relative isolate overflow-hidden rounded-2xl",
        tone.card,
      )}
    >
      <TripScene
        playFor={trip.id}
        phase={phase}
        className="absolute right-0 bottom-0 -z-10 h-auto w-[130.5%] max-w-[29.1875rem] @min-[60rem]:w-[42.75rem] @min-[60rem]:max-w-none"
      />
      {/* The scene sits below the text on narrow cards and beside it on wide ones. */}
      <div className="flex flex-col gap-2.5 px-4 pt-4 pb-[6.5rem] md:px-8 md:pt-6 @min-[60rem]:min-h-49 @min-[60rem]:max-w-[39rem] @min-[60rem]:gap-3 @min-[60rem]:py-7">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
          <TripBadge phase={phase} label={label} />
          <p className="flex min-w-0 items-start gap-2 text-sm leading-5">
            <MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {trip.destination}
            </span>
          </p>
        </div>
        <h1 className="text-[1.75rem] leading-[2.1875rem] font-semibold tracking-[-0.03em] [overflow-wrap:anywhere] @min-[60rem]:text-[2.125rem] @min-[60rem]:leading-[2.625rem]">
          {trip.name}
        </h1>
        <div
          className={cn(
            "flex flex-col gap-x-5.5 gap-y-1.5 text-[0.8125rem] leading-5 @min-[60rem]:flex-row @min-[60rem]:flex-wrap @min-[60rem]:text-sm",
            tone.meta,
          )}
        >
          <p className="flex items-start gap-2">
            <CalendarDotsIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>
              {trip.starts_at && trip.ends_at
                ? formatActivityRange(
                    trip.starts_at,
                    trip.ends_at,
                    trip.time_zone,
                  )
                : formatTripDates(trip.start_date, trip.end_date)}
            </span>
          </p>
          <p className="flex min-w-0 items-start gap-2">
            <ClockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="break-words">{zoneLabel(trip.time_zone)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
