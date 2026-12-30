"use client";

import type { Destination } from "@/components/features/trips/trip-form";
import { zoneLabel } from "@/components/features/trips/trip-phase";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PlaceCandidate } from "@/lib/places";
import { cn } from "@/lib/utils";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { fieldRequired } from "@/components/shared/field-required";

export function DestinationSearch({
  destination,
  changing,
  setChanging,
  query,
  setQuery,
  search,
  choose,
  results,
  searchPending,
  searchError,
  label = "Where are you going?",
  creating = false,
}: {
  /** The create-trip design; Trip settings keeps its own. */
  creating?: boolean;
  destination: Destination | null;
  changing: boolean;
  setChanging: (changing: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  search: () => Promise<void>;
  choose: (candidate: PlaceCandidate) => Promise<void>;
  results: PlaceCandidate[] | null;
  searchPending: boolean;
  searchError: unknown;
  label?: string;
}) {
  const chosen = destination && !changing && (
    <div className={cn("flex items-center", creating ? "gap-3" : "gap-4")}>
      <div
        className={cn(
          "min-w-0 flex-1 [overflow-wrap:anywhere]",
          creating ? "space-y-0.5 text-[13px] leading-5" : "space-y-1 text-sm",
        )}
      >
        <div
          className={cn(
            "font-medium",
            creating ? "text-base leading-6" : "text-lg",
          )}
        >
          {destination.name}
        </div>
        <p className="text-muted-foreground">
          {[destination.address, zoneLabel(destination.time_zone)]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <Button
        type="button"
        variant={creating ? "link" : "ghost"}
        size={creating ? "sm" : "default"}
        className={
          creating
            ? undefined
            : "-mr-2 min-h-11 px-3 text-sm font-normal text-primary"
        }
        aria-label="Change destination"
        onClick={() => setChanging(true)}
      >
        Change
      </Button>
    </div>
  );
  return (
    <div className="space-y-2">
      {chosen ? (
        <>
          <p
            className={cn(
              "text-sm font-medium",
              creating ? "leading-5" : "leading-none",
              fieldRequired,
            )}
          >
            {label}
          </p>
          <div
            className={cn(
              "rounded-lg border bg-secondary",
              creating ? "py-2 pr-2 pl-4" : "p-4",
            )}
          >
            {chosen}
          </div>
        </>
      ) : (
        <>
          <Label htmlFor="trip-destination-search" className={fieldRequired}>
            {label}
          </Label>
          <div className="isolate flex -space-x-px">
            <div className="relative min-w-0 flex-1 focus-within:z-10">
              <MagnifyingGlassIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="trip-destination-search"
                autoFocus={changing}
                className="min-h-12 rounded-r-none pl-9"
                placeholder="Search for a city or country"
                enterKeyHint="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void search();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="relative min-h-12 rounded-l-none rounded-r-lg focus-visible:z-10 md:min-h-11"
              disabled={searchPending}
              onClick={() => void search()}
            >
              Search
            </Button>
          </div>
          {destination && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                setQuery("");
                setChanging(false);
              }}
            >
              Keep current destination
            </Button>
          )}
          <div aria-live="polite">
            {searchPending && (
              <p className="text-sm text-muted-foreground">
                Loading destinations…
              </p>
            )}
            {!searchPending &&
              results?.length === 0 &&
              (creating ? (
                <p className="text-xs leading-4 [overflow-wrap:anywhere] md:text-[13px] md:leading-5">
                  No place matches “{query.trim()}”. Check the spelling, or try
                  the nearest city.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No destinations found.
                </p>
              ))}
            {!!results?.length && !searchPending && (
              <ul
                aria-label="Destination results"
                className={
                  creating
                    ? "rounded-lg border bg-popover p-1 shadow-[0_8px_24px_rgb(18_60_64/0.12)]"
                    : "divide-y overflow-hidden rounded-xl border bg-card shadow-sm"
                }
              >
                {results.map((candidate) => (
                  <li key={candidate.provider_place_id}>
                    <Button
                      type="button"
                      variant="ghost"
                      className={cn(
                        "h-auto min-h-11 w-full justify-start px-3 py-2.5 text-left whitespace-normal",
                        creating
                          ? "rounded-md"
                          : "rounded-none hover:bg-secondary",
                      )}
                      onClick={() => void choose(candidate)}
                    >
                      <span className="min-w-0 flex-1 break-words">
                        <strong
                          className={cn(
                            "block font-medium",
                            creating && "text-base leading-6",
                          )}
                        >
                          {candidate.name}
                        </strong>
                        <span
                          className={cn(
                            "block font-normal text-muted-foreground",
                            creating ? "text-[13px] leading-5" : "text-xs",
                          )}
                        >
                          {candidate.address} · {candidate.time_zone}
                        </span>
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {!!searchError && <TripError error={searchError} />}
      {(!destination || changing) && !(creating && results?.length === 0) && (
        <Attribution plain={creating} />
      )}
    </div>
  );
}

/** `plain`: creating a trip, where the design shows the credit as caption text. Trip settings keeps the underline. */
function Attribution({ plain }: { plain: boolean }) {
  return (
    <p className="text-xs text-muted-foreground">
      Place data ©{" "}
      <a
        className={
          plain ? "hover:underline focus-visible:underline" : "underline"
        }
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        OpenStreetMap contributors
      </a>
      .
    </p>
  );
}
