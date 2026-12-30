"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ClockIcon, PlusIcon } from "@phosphor-icons/react";
import { ApiError, useApi } from "@/lib/api";
import { instantToLocal, localToInstant } from "@/lib/activity-time";
import { type Place, type PlaceCandidate } from "@/lib/places";
import {
  tripInput,
  tripDayCount,
  validateTrip,
  type Trip,
  type TripInput,
} from "@/lib/trips";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/shared/form-field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { type LocalDraft } from "@/components/shared/date-time-field";
import { TripError } from "@/components/shared/trip-states";
import { DestinationSearch } from "@/components/features/trips/destination-search";
import { ExactTimesSection } from "@/components/features/trips/exact-times-section";
import { TripRangeFields } from "@/components/features/trips/trip-range-fields";
import { zoneLabel } from "@/components/features/trips/trip-phase";
import { LengthHint } from "@/components/shared/length-hint";

export type Destination = Pick<
  Place,
  "id" | "name" | "address" | "kind" | "time_zone"
>;
const empty: LocalDraft = { value: "", occurrence: "" };

export function TripForm({
  creating = false,
  initialValue,
  onSubmit,
  pending,
  error,
  submitLabel,
  cancel,
  beforeActions,
}: {
  creating?: boolean;
  initialValue?: Trip;
  onSubmit: (input: TripInput) => void;
  pending: boolean;
  error: unknown;
  submitLabel: string;
  cancel: ReactNode;
  beforeActions?: ReactNode;
}) {
  const api = useApi();
  const [name, setName] = useState(initialValue?.name ?? "");
  const [destination, setDestination] = useState<Destination | null>(() =>
    initialValue?.destination_place_id
      ? {
          id: initialValue.destination_place_id,
          name: initialValue.destination,
          address: "",
          kind: "city",
          time_zone: initialValue.time_zone,
        }
      : null,
  );
  const [times, setTimes] = useState<{ start: LocalDraft; end: LocalDraft }>(
    () => ({
      start: initialValue?.starts_at
        ? instantToLocal(initialValue.starts_at, initialValue.time_zone)
        : initialValue
          ? { value: `${initialValue.start_date}T`, occurrence: "" }
          : empty,
      end: initialValue?.ends_at
        ? instantToLocal(initialValue.ends_at, initialValue.time_zone)
        : initialValue
          ? { value: `${initialValue.end_date}T`, occurrence: "" }
          : empty,
    }),
  );
  const [exactTimes, setExactTimes] = useState(!!initialValue?.starts_at);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceCandidate[] | null>(null);
  const [searchError, setSearchError] = useState<unknown>(null);
  const [searchPending, setSearchPending] = useState(false);
  const [validationError, setValidationError] = useState<string>();
  const [changing, setChanging] = useState(false);

  const start = times.start.value.slice(0, 10);
  const end = times.end.value.slice(0, 10);
  const days =
    creating && start && end && end >= start ? tripDayCount(start, end) : 0;
  const destinationBasedName = destination ? `Trip to ${destination.name}` : "";
  const suggestion =
    [...destinationBasedName].length <= 200 ? destinationBasedName : "My trip";
  const createHint =
    !destination && (!start || !end)
      ? "Add a destination and dates"
      : !destination
        ? "Add a destination"
        : !start || !end
          ? "Pick your dates"
          : !days
            ? "Fix the end date to continue"
            : exactTimes &&
                (!times.start.value.slice(11) || !times.end.value.slice(11))
              ? "Add arrival and departure times"
              : "";

  const exactTimesFields = (
    <ExactTimesSection
      destination={destination}
      times={times}
      setTimes={setTimes}
      pending={pending}
      setValidationError={setValidationError}
      dated={creating}
    />
  );

  function changeDates(dates: { start: string; end: string }) {
    setTimes((current) => ({
      start:
        dates.start === start
          ? current.start
          : {
              value: `${dates.start}T${current.start.value.slice(11)}`,
              occurrence: "",
            },
      end:
        dates.end === end
          ? current.end
          : {
              value: `${dates.end}T${current.end.value.slice(11)}`,
              occurrence: "",
            },
    }));
    setValidationError(undefined);
  }

  async function search() {
    if (pending || searchPending) return;
    const term = query.trim();
    const size = new TextEncoder().encode(term).length;
    if (size < 2 || size > 200) {
      setSearchError(
        new ApiError(
          400,
          size < 2
            ? "Enter at least 2 characters to search."
            : "Use a shorter destination name.",
        ),
      );
      return;
    }
    setSearchPending(true);
    setSearchError(null);
    setResults(null);
    try {
      const found =
        (await api<PlaceCandidate[]>(
          `/api/v1/places/search?scope=destination&q=${encodeURIComponent(term)}`,
        )) ?? [];
      if (found.some((item) => !item.kind))
        throw new ApiError(
          500,
          "Destination search is unavailable. Please try again later.",
        );
      setResults(found);
    } catch (cause) {
      setSearchError(cause);
    } finally {
      setSearchPending(false);
    }
  }

  async function choose(candidate: PlaceCandidate) {
    setSearchPending(true);
    setSearchError(null);
    try {
      const selected = await api<Place>("/api/v1/places/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_place_id: candidate.provider_place_id,
        }),
      });
      if (!selected || !selected.kind)
        throw new ApiError(
          500,
          "Destination search is unavailable. Please try again later.",
        );
      if (selected.kind === "other")
        throw new ApiError(
          400,
          "Select another destination from the search results.",
        );
      if (
        destination &&
        destination.time_zone !== selected.time_zone &&
        exactTimes
      ) {
        if (
          (times.start.value.slice(11) || times.end.value.slice(11)) &&
          !window.confirm(
            "Changing the destination’s time zone clears the arrival and departure times. Continue?",
          )
        )
          return;
        setTimes((current) => ({
          start: {
            value: `${current.start.value.slice(0, 10)}T`,
            occurrence: "",
          },
          end: { value: `${current.end.value.slice(0, 10)}T`, occurrence: "" },
        }));
      }
      setChanging(false);
      setQuery("");
      setDestination(selected);
      setResults(null);
      setValidationError(undefined);
    } catch (cause) {
      setSearchError(cause);
    } finally {
      setSearchPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || searchPending || (creating && (changing || createHint)))
      return;
    try {
      if (!destination)
        throw new Error("Select a destination from the search results.");
      const input = tripInput({
        name: creating ? name.trim() || suggestion : name,
        destination_place_id: destination.id,
        start_date: times.start.value.slice(0, 10),
        end_date: times.end.value.slice(0, 10),
        starts_at: exactTimes
          ? localToInstant(
              times.start.value,
              destination.time_zone,
              times.start.occurrence,
            )
          : null,
        ends_at: exactTimes
          ? localToInstant(
              times.end.value,
              destination.time_zone,
              times.end.occurrence,
            )
          : null,
      });
      const message = validateTrip(input);
      if (message) throw new Error(message);
      setValidationError(undefined);
      onSubmit(input);
    } catch (cause) {
      setValidationError(
        cause instanceof Error
          ? cause.message
          : "Check the trip dates and times.",
      );
    }
  }

  return (
    <form
      onSubmit={submit}
      className={
        creating
          ? "max-w-[40rem] space-y-7"
          : "flex min-h-full flex-col space-y-6"
      }
    >
      <fieldset
        disabled={pending || searchPending}
        className={creating ? "min-w-0 space-y-7" : "min-w-0 space-y-5"}
      >
        {!creating && (
          <div className="space-y-2">
            <FormField
              id="trip-name"
              label="Trip name"
              required
              className="min-h-12"
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <LengthHint value={name} max={200} label="Trip names" />
          </div>
        )}
        <DestinationSearch
          creating={creating}
          destination={destination}
          changing={changing}
          setChanging={setChanging}
          query={query}
          setQuery={
            creating
              ? (value) => {
                  setQuery(value);
                  setResults(null);
                  setSearchError(null);
                }
              : setQuery
          }
          search={search}
          choose={choose}
          results={results}
          searchPending={searchPending}
          searchError={searchError}
          label={creating ? undefined : "Destination"}
        />
        {creating ? (
          <>
            <div className="space-y-2.5">
              <TripRangeFields dates={{ start, end }} onChange={changeDates} />
              {exactTimes && exactTimesFields}
              <Button
                type="button"
                variant="link"
                aria-expanded={exactTimes}
                className="min-h-11 text-left whitespace-normal md:min-h-9"
                onClick={() => {
                  setExactTimes(!exactTimes);
                  setValidationError(undefined);
                }}
              >
                {!exactTimes && (
                  <PlusIcon aria-hidden="true" className="size-4" />
                )}
                {exactTimes
                  ? "Remove times"
                  : "Add arrival and departure times"}
              </Button>
            </div>
            <div className="space-y-2">
              <FormField
                id="trip-name"
                label="Trip name"
                className="min-h-12"
                maxLength={200}
                placeholder={
                  suggestion || "We’ll name it after your destination"
                }
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <LengthHint value={name} max={200} label="Trip names" />
              {destination && !name.trim() && (
                <p className="text-[13px] leading-5 text-muted-foreground">
                  Leave blank to use “{suggestion}”.
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <TripRangeFields
              dates={{ start, end }}
              onChange={changeDates}
              asRow
            />
            <div className="space-y-4 rounded-xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <ClockIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary"
                />
                <div className="min-w-0 flex-1">
                  <Label htmlFor="trip-exact-times">
                    Arrival and departure times
                  </Label>
                  <p
                    id="trip-exact-times-hint"
                    className="text-sm text-muted-foreground"
                  >
                    Optional
                    {destination && ` · ${zoneLabel(destination.time_zone)}`}
                  </p>
                </div>
                <Switch
                  id="trip-exact-times"
                  aria-describedby="trip-exact-times-hint"
                  checked={exactTimes}
                  // A span, so the disabled fieldset does not lock it.
                  disabled={pending || searchPending}
                  onCheckedChange={(checked) => {
                    setExactTimes(checked);
                    setValidationError(undefined);
                  }}
                />
              </div>
              {exactTimes && exactTimesFields}
            </div>
          </>
        )}
      </fieldset>
      {validationError && (
        <Alert variant="destructive">
          <AlertDescription>{validationError}</AlertDescription>
        </Alert>
      )}
      {!!error &&
        (creating ? (
          // What was typed is still in the form; the reason follows for screen readers.
          <p
            role="alert"
            className="rounded-xl bg-[#e5ddbf] px-3 py-2.5 text-xs leading-5 font-semibold text-[#625333] md:px-4 md:py-3 md:text-[13px] md:leading-[21px]"
          >
            Your trip wasn’t saved. Everything you entered is still here.
            <span className="sr-only">
              {" "}
              {error instanceof ApiError ? error.message : ""}
            </span>
          </p>
        ) : (
          <TripError error={error} />
        ))}
      {creating ? (
        <div className="fixed inset-x-0 bottom-0 z-30 grid gap-2 border-t bg-card px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:static md:flex md:items-center md:justify-end md:gap-3 md:border-0 md:p-0">
          <p
            aria-live="polite"
            className="text-center text-xs text-muted-foreground md:mr-auto md:text-left md:text-sm"
          >
            {createHint || "Next: who’s coming"}
          </p>
          <div className="hidden md:block">{cancel}</div>
          <Button
            type="submit"
            size="lg"
            className="w-full md:w-auto"
            disabled={pending || searchPending || changing || !!createHint}
          >
            {pending ? "Saving…" : error ? "Try again" : submitLabel}
          </Button>
        </div>
      ) : (
        <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex flex-wrap items-center justify-end gap-3 border-t bg-background px-4 py-4 md:-mx-6 md:px-6">
          {beforeActions && <div className="mr-auto">{beforeActions}</div>}
          {cancel}
          <Button type="submit" size="lg" disabled={pending || searchPending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
