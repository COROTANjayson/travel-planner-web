"use client";

import Link from "next/link";
import {
  CalendarDotsIcon,
  CaretRightIcon,
  ClockIcon,
} from "@phosphor-icons/react";
import {
  currentPhase,
  TripBadge,
  tripTones,
  zoneLabel,
} from "@/components/features/trips/trip-phase";
import { TripScene } from "@/components/features/trips/trip-scene";
import { formatTripDates, tripDayCount, type Trip } from "@/lib/trips";
import { cn } from "@/lib/utils";

function OpenArrow({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-11 place-items-center rounded-full bg-white",
        className,
      )}
    >
      <span className="sr-only">View trip</span>
      <CaretRightIcon aria-hidden="true" className="size-[1.125rem]" />
    </span>
  );
}

/** `wide` fills the row on desktop; other upcoming cards sit two across. */
export function TripCard({
  trip,
  featured = false,
  wide = false,
}: {
  trip: Trip;
  featured?: boolean;
  wide?: boolean;
}) {
  const { phase, label } = currentPhase(trip);
  const past = phase === "past";
  const tone = tripTones[phase];
  const days = tripDayCount(trip.start_date, trip.end_date);
  const dates = `${formatTripDates(trip.start_date, trip.end_date)} · ${days} ${days === 1 ? "day" : "days"}`;
  const name = (
    <h2
      id={`trip-${trip.id}-name`}
      className={cn(
        "m-0 text-[0.9375rem] leading-6 font-medium tracking-normal [overflow-wrap:anywhere] group-hover/card:text-primary",
        past
          ? "text-[0.8125rem] leading-5 text-muted-foreground @min-[48rem]:text-[0.9375rem] @min-[48rem]:leading-6"
          : tone.meta,
      )}
    >
      {trip.name}
    </h2>
  );

  return (
    <Link
      href={`/trips/${trip.id}`}
      className={cn(
        "group/card @container relative isolate block min-w-0 overflow-hidden rounded-2xl border text-foreground no-underline transition-[border-color] duration-150 ease-out",
        "hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ring",
        past
          ? "border-border bg-background"
          : cn("border-transparent", tone.card),
        (past || wide) && "lg:col-span-full",
      )}
      data-featured={featured || undefined}
      aria-labelledby={`trip-${trip.id}-name`}
    >
      {past ? (
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 p-4 @min-[48rem]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(13.25rem,auto)_auto] @min-[48rem]:items-center @min-[48rem]:gap-x-5">
          <TripScene
            phase={phase}
            viewBox="820 8 282 188"
            className={cn(
              "row-span-2 h-14 w-21 rounded-lg @min-[48rem]:row-span-1 @min-[48rem]:h-18 @min-[48rem]:w-27",
              tone.card,
            )}
          />
          <div className="min-w-0 space-y-0.5">
            <p className="text-lg leading-6 font-semibold tracking-[-0.03em] [overflow-wrap:anywhere] @min-[48rem]:text-[1.375rem] @min-[48rem]:leading-[1.875rem]">
              {trip.destination}
            </p>
            {name}
          </div>
          <TripBadge phase={phase} label={label} className="bg-[#e4e0ec]" />
          {/* Phones leave out the icons and show the zone to screen readers only. */}
          <div className="col-span-2 col-start-2 flex flex-col gap-1 text-xs leading-5 font-medium @min-[48rem]:col-span-1 @min-[48rem]:col-start-auto @min-[48rem]:text-[0.8125rem]">
            <p className="flex items-start gap-2">
              <CalendarDotsIcon
                aria-hidden="true"
                className="mt-0.5 hidden size-4 shrink-0 @min-[48rem]:block"
              />
              {dates}
            </p>
            <p className="sr-only items-start gap-2 text-muted-foreground @min-[48rem]:not-sr-only @min-[48rem]:flex">
              <ClockIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>
                <span className="sr-only">Time zone: </span>
                {zoneLabel(trip.time_zone)}
              </span>
            </p>
          </div>
          <OpenArrow className="hidden bg-[#e4e0ec] @min-[48rem]:grid" />
        </div>
      ) : (
        <>
          {/* Narrow cards put the scene under the text; wider ones put it beside. */}
          <TripScene
            phase={phase}
            className="absolute right-0 bottom-0 -z-10 h-auto w-[130.5%] @min-[30rem]:w-[23.5rem] @min-[60rem]:w-[42.75rem]"
          />
          <div className="flex flex-col gap-4 px-4 pt-4 pb-[6.5rem] @min-[30rem]:max-w-[28rem] @min-[30rem]:p-6 @min-[60rem]:max-w-[36rem] @min-[60rem]:p-7">
            <TripBadge phase={phase} label={label} />
            <div className="space-y-1">
              <p className="text-[1.75rem] leading-[2.1875rem] font-semibold tracking-[-0.035em] [overflow-wrap:anywhere] @min-[30rem]:text-[2rem] @min-[30rem]:leading-[2.375rem] @min-[60rem]:text-[2.5rem] @min-[60rem]:leading-[3rem]">
                {trip.destination}
              </p>
              {name}
            </div>
            <div className="space-y-1 text-[0.8125rem] leading-5 font-medium">
              <p className="flex items-start gap-2">
                <CalendarDotsIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                {dates}
              </p>
              <p className={cn("flex items-start gap-2", tone.meta)}>
                <ClockIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                <span>
                  <span className="sr-only">Time zone: </span>
                  {zoneLabel(trip.time_zone)}
                </span>
              </p>
            </div>
          </div>
          <OpenArrow className="absolute right-4 bottom-3.5 @min-[60rem]:right-7 @min-[60rem]:bottom-7" />
        </>
      )}
    </Link>
  );
}
