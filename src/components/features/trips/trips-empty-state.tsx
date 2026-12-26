"use client";

import Link from "next/link";
import { AirplaneTiltIcon, PlusIcon } from "@phosphor-icons/react";
import type { Status } from "@/components/features/trips/trip-filters";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const label = "text-[0.6875rem] font-semibold tracking-[0.08em] uppercase";

/** Decorative: a boarding pass with everything filled in but the destination. */
function BlankTicket() {
  return (
    <div
      aria-hidden="true"
      className="@container mx-auto w-full max-w-[22rem] -rotate-3 transition-[rotate] duration-300 ease-out select-none group-hover:rotate-0 motion-safe:animate-ticket-in @min-[44rem]:order-last"
    >
      <div className="relative flex overflow-hidden rounded-2xl shadow-[0_10px_30px_-12px_rgb(14_114_119/0.35)]">
        <div className="min-w-0 flex-1 space-y-4 bg-[var(--trip-sea)] p-4 @min-[22rem]:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className={`${label} text-muted-foreground`}>From</p>
              <p className="text-lg font-semibold tracking-[-0.02em]">Home</p>
            </div>
            <AirplaneTiltIcon
              weight="fill"
              className="size-5 shrink-0 text-primary"
            />
          </div>
          <div>
            <p className={`${label} text-muted-foreground`}>To</p>
            <p className="flex h-9 items-center border-b-2 border-dashed border-primary/40">
              <span className="ml-0.5 h-7 w-0.5 rounded-full bg-primary motion-safe:animate-caret" />
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {["Leaving", "Back"].map((day) => (
              <div key={day}>
                <p className={`${label} text-muted-foreground`}>{day}</p>
                <p className="mt-1.5 h-2.5 w-full max-w-16 rounded-full bg-primary/15" />
              </div>
            ))}
          </div>
        </div>
        {/* Perforation, with notches punched out of each edge. */}
        <div className="relative w-0 border-l-2 border-dashed border-primary/25">
          <span className="absolute -top-3 -left-3 size-6 rounded-full bg-card" />
          <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-card" />
        </div>
        <div className="flex shrink-0 flex-col justify-between bg-primary px-3.5 py-4 whitespace-nowrap text-primary-foreground @min-[22rem]:px-4">
          <div>
            <p className={`${label} opacity-75`}>Seat</p>
            <p className="text-base font-semibold">Window</p>
          </div>
          <div>
            <p className={`${label} opacity-75`}>Gate</p>
            <p className="text-base font-semibold">Soon</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TripsEmptyState({
  noTrips,
  search,
  status,
  resetFilters,
}: {
  noTrips: boolean;
  search: string;
  status: Status;
  resetFilters: () => void;
}) {
  if (noTrips) {
    return (
      <section
        aria-labelledby="trips-empty-title"
        className="group @container overflow-hidden rounded-2xl bg-card"
      >
        <div className="grid items-center gap-8 px-5 py-8 md:px-8 @min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @min-[44rem]:gap-12 @min-[44rem]:py-12 @min-[60rem]:px-12">
          <BlankTicket />
          <div className="flex flex-col items-start gap-3">
            <h2
              id="trips-empty-title"
              className="text-[1.75rem] leading-[2.1875rem] font-semibold tracking-[-0.035em] @min-[60rem]:text-[2.25rem] @min-[60rem]:leading-[2.75rem]"
            >
              Where to first?
            </h2>
            <p className="max-w-[24rem] text-sm leading-6 text-muted-foreground">
              Your pass just needs a destination.
            </p>
            <Button
              className="mt-2 max-w-full whitespace-normal"
              render={<Link href="/trips/new" />}
              nativeButton={false}
            >
              <PlusIcon aria-hidden="true" />
              Plan your first trip
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <Card className="border border-border px-6 py-12 shadow-none md:py-16">
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <h2 className="text-xl font-semibold">
          {search.trim()
            ? "No trips found"
            : `No ${status.toLowerCase()} trips`}
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Try another search or show all your trips.
        </p>
        <Button
          className="mt-3 max-w-full whitespace-normal"
          variant="outline"
          onClick={resetFilters}
        >
          Show all trips
        </Button>
      </div>
    </Card>
  );
}
