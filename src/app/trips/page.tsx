"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDotsIcon,
  PlusIcon,
  BriefcaseIcon,
} from "@phosphor-icons/react";
import {
  orderTrips,
  tripStatus,
  tripPageSize,
  useTripsApi,
  type Trip,
} from "@/lib/trips";
import { Button } from "@/components/ui/button";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import { TripCard } from "@/components/features/trips/trip-card";
import {
  TripFilters,
  type Status,
} from "@/components/features/trips/trip-filters";
import { TripPagination } from "@/components/features/trips/trip-pagination";
import { TripsEmptyState } from "@/components/features/trips/trips-empty-state";
import { SearchField } from "@/components/ui/search-field";

export default function TripsPage() {
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState<Status>("All");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const tripsApi = useTripsApi();
  const trips = useQuery({
    queryKey: ["trips", "all"],
    queryFn: async ({ signal }) => {
      // shortcut: load all trip pages for client sorting; move filtering to the API if trip counts make this slow.
      const all: Trip[] = [];
      for (let page = 0; ; page += 100) {
        const batch = await tripsApi.list(100, page, signal);
        all.push(...batch);
        if (batch.length < 100) return all;
      }
    },
    retry: false,
  });
  const searched = orderTrips(trips.data ?? []).filter((trip) =>
    `${trip.name} ${trip.destination}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  const filtered = searched.filter(
    (trip) =>
      status === "All" ||
      tripStatus(trip.start_date, trip.end_date, trip.time_zone) === status,
  );
  const visible = filtered.slice(offset, offset + tripPageSize);
  // orderTrips puts ongoing first, then upcoming, so the first non-past trip is the hero.
  const featuredID = filtered.find(
    (trip) =>
      tripStatus(trip.start_date, trip.end_date, trip.time_zone) !== "Past",
  )?.id;
  // Upcoming cards pair up under the hero; a last one without a neighbor fills its row.
  const paired = visible.filter(
    (trip) =>
      trip.id !== featuredID &&
      tripStatus(trip.start_date, trip.end_date, trip.time_zone) !== "Past",
  );
  const loneID = paired.length % 2 ? paired.at(-1)?.id : undefined;
  const noTrips = trips.data?.length === 0;

  function resetFilters() {
    setStatus("All");
    setSearch("");
    setOffset(0);
    searchRef.current?.focus();
  }

  return (
    <div className="trips-overview grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-6 lg:gap-6 [@media(width<360px)]:gap-x-0 [@media(width<360px)]:gap-y-5 [&>:not(nav,[data-order])]:col-span-full">
      <div className="hidden items-center lg:flex gap-2 text-sm text-muted-foreground">
        <BriefcaseIcon aria-hidden="true" className="size-4" />
        My trips
      </div>
      <div className="col-span-full -mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 lg:mb-3 lg:gap-8 [@media(width<360px)]:-mb-2">
        <div className="min-w-0 space-y-2">
          <h1 className="page-title !text-[clamp(2rem,3.2vw,3rem)] font-[650] leading-[1.2] tracking-[-0.03em] text-balance md:[&]:[font-size:2.25rem]">
            Your trips
          </h1>
          <p className="text-sm text-muted-foreground">
            A little planning. A lot to look forward to.
          </p>
        </div>
        <Button
          size="lg"
          className={`min-h-11 min-w-11 rounded-full p-3 md:px-5 lg:hidden${noTrips ? " hidden" : ""}`}
          aria-label="Create a trip"
          render={<Link href="/trips/new" />}
          nativeButton={false}
        >
          <PlusIcon aria-hidden="true" className="size-5" />
          <span className="hidden md:inline">Create a trip</span>
        </Button>
        <SearchField
          className="col-span-full md:max-w-96 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:w-[clamp(15rem,24vw,24rem)]"
          ref={searchRef}
          aria-label="Find a trip or destination"
          placeholder="Find a trip or destination"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setOffset(0);
          }}
        />
      </div>
      <TripFilters
        trips={trips.isSuccess ? searched : undefined}
        status={status}
        setStatus={setStatus}
        setOffset={setOffset}
      />
      <p
        data-order
        className="hidden items-center justify-self-end gap-2 text-xs text-muted-foreground lg:flex"
      >
        <CalendarDotsIcon aria-hidden="true" className="size-3.5" />
        Ongoing first, then upcoming
      </p>
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {trips.isSuccess
          ? `${filtered.length} ${status === "All" ? "" : `${status.toLowerCase()} `}${filtered.length === 1 ? "trip" : "trips"}`
          : ""}
      </p>
      {trips.isPending ? (
        <TripLoading overview />
      ) : trips.isError ? (
        <TripError
          error={trips.error}
          retry={() => void trips.refetch()}
          pending={trips.isFetching}
        />
      ) : visible.length === 0 ? (
        <TripsEmptyState
          noTrips={noTrips}
          search={search}
          status={status}
          resetFilters={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2 [&>:only-child]:col-span-full [&>:only-child]:w-full [&>:only-child]:max-w-none">
          {visible.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              featured={trip.id === featuredID}
              wide={trip.id === featuredID || trip.id === loneID}
            />
          ))}
        </div>
      )}
      {trips.isSuccess && filtered.length > 0 && (
        <p className="m-0 text-xs text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "trip" : "trips"}, many
          possibilities.
        </p>
      )}
      {filtered.length > tripPageSize && (
        <TripPagination
          offset={offset}
          setOffset={setOffset}
          isFetching={trips.isFetching}
          isError={trips.isError}
          filteredCount={filtered.length}
        />
      )}
    </div>
  );
}
