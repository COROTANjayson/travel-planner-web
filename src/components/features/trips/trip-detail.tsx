"use client";

import { TripSummary } from "@/components/features/trips/trip-summary";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiUser, useApi } from "@/lib/api";
import { permissions, useMembershipsApi } from "@/lib/memberships";
import { Expenses } from "@/components/features/expenses/expenses";
import { Prep } from "@/components/features/prep/prep";
import { Itinerary } from "@/components/features/itinerary/itinerary";
import { formatTripDates, type TripInput, useTripsApi } from "@/lib/trips";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ArrowLeftIcon,
  ListChecksIcon,
  MoneyWavyIcon,
} from "@phosphor-icons/react";
import { TripOptionsDialog } from "@/components/features/trips/dialogs/trip-options-dialog";
import { TripPeopleDialog } from "@/components/features/trips/dialogs/trip-people-dialog";
import { TripSettingsDialog } from "@/components/features/trips/dialogs/trip-settings-dialog";
import { SaveTemplateDialog } from "@/components/features/templates/dialogs/save-template-dialog";
import { TemplateOrigin } from "@/components/features/templates/template-origin";
import {
  TripError,
  TripLoading,
  TripNotFound,
} from "@/components/shared/trip-states";

/** Itinerary at `/trips/[id]`; Expenses and Prep are their own pages. */
export function TripDetail({
  id,
  view,
}: {
  id: number;
  view?: "expenses" | "prep";
}) {
  const expenseView = view === "expenses";
  const prepView = view === "prep";
  const [itineraryDate, setItineraryDate] = useState<string>();
  const api = useTripsApi();
  const queryClient = useQueryClient();
  const router = useRouter();
  const request = useApi();
  const memberships = useMembershipsApi(id);
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => request<ApiUser>("/api/v1/me"),
    retry: false,
  });
  const members = useQuery({
    queryKey: ["trip", id, "members"],
    queryFn: ({ signal }) => memberships.members(signal),
    retry: false,
  });
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [accessError, setAccessError] = useState<Error | null>(null);
  const current =
    // A failed refetch keeps the last known user instead of dropping to read-only.
    me.data && members.isSuccess && !permissionBlocked
      ? members.data.find((person) => person.user_id === me.data?.id)
      : undefined;
  const allowed = permissions(current?.role);
  const params = useSearchParams();
  // Edit plan drops the trip banner so the board gets the screen. Assumed
  // allowed while the role loads, so the banner doesn't flash first.
  const planView =
    !view &&
    params.get("view") === "plan" &&
    (allowed.edit || me.isPending || members.isPending);
  const compact = !!view || planView;
  const backHref = compact ? `/trips/${id}` : "/trips";
  const backLabel = compact ? "Back to itinerary" : "Back to trips";
  const handleFailure = useCallback(
    (error: Error) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 404) setAccessError(error);
      if (error.status === 403 || error.status === 409) {
        setAccessError(error);
        // A conflict is stale data, not lost access: hiding the manager tools
        // would remount the open dialog and drop its message.
        if (error.status === 403) setPermissionBlocked(true);
        return queryClient
          .refetchQueries({ queryKey: ["trip", id, "members"] })
          .then(() => {
            if (
              queryClient.getQueryState(["trip", id, "members"])?.status ===
              "success"
            )
              setPermissionBlocked(false);
          });
      }
    },
    [id, queryClient],
  );
  const [editing, setEditing] = useState(false);
  // "?people=open" comes from the failed-invite message after New trip.
  const openPeople = params.get("people") === "open";
  const [peopleOpen, setPeopleOpen] = useState(openPeople);
  // The message shows on this page already, so the flag can arrive after mount.
  const [peopleFlag, setPeopleFlag] = useState(openPeople);
  if (peopleFlag !== openPeople) {
    setPeopleFlag(openPeople);
    if (openPeople) setPeopleOpen(true);
  }
  function showPeople(open: boolean) {
    setPeopleOpen(open);
    if (open || !openPeople) return;
    // Used up: without this, a reload or Back would open People again.
    const rest = new URLSearchParams(params);
    rest.delete("people");
    router.replace(`/trips/${id}${rest.size ? `?${rest}` : ""}`, {
      scroll: false,
    });
  }
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const trip = useQuery({
    queryKey: ["trip", id],
    queryFn: ({ signal }) => api.get(id, signal),
    retry: false,
  });
  const update = useMutation({
    onError: (error: Error) => {
      if (!(error instanceof ApiError && error.status === 409))
        handleFailure(error);
    },
    mutationFn: (input: TripInput) => api.update(id, input),
    onSuccess: async (saved, input) => {
      queryClient.setQueryData(["trip", id], saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["trips"] }),
        // Moved or deleted activities also change expenses, prep and overlap warnings.
        queryClient.invalidateQueries({
          queryKey: ["trip", id],
          exact: !(input.move_activities || input.delete_activity_ids),
        }),
        queryClient.invalidateQueries({ queryKey: ["trip", id, "activities"] }),
      ]);
      setEditing(false);
    },
  });
  const remove = useMutation({
    onError: handleFailure,
    mutationFn: () => api.remove(id),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: ["trip", id] });
      queryClient.removeQueries({ queryKey: ["trip", id] });
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      router.replace("/trips");
    },
  });

  if (
    [trip.error, members.error, accessError, update.error, remove.error].some(
      (error) => error instanceof ApiError && error.status === 404,
    )
  ) {
    return <TripNotFound />;
  }
  if (!trip.data) {
    return trip.isError ? (
      <TripError
        error={trip.error}
        retry={() => void trip.refetch()}
        pending={trip.isFetching}
      />
    ) : (
      <TripLoading />
    );
  }

  return (
    <div
      className={`trip-detail mx-auto flex w-full ${planView ? "" : "max-w-6xl"} flex-col ${compact ? "gap-3" : "trip-itinerary gap-4 lg:gap-6"}`}
    >
      {/* The itinerary has no title bar on mobile: its controls float over the full-bleed hero. */}
      <div
        className={`${compact ? "mobile-trip-header fixed min-h-[var(--app-top)] border-b bg-background pr-[max(0.75rem,env(safe-area-inset-right,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))]" : "trip-hero-controls absolute justify-between pr-[max(0.375rem,env(safe-area-inset-right,0px))] pl-[max(0.375rem,env(safe-area-inset-left,0px))]"} inset-x-0 top-0 z-40 flex items-center gap-2 pt-[env(safe-area-inset-top,0px)] md:hidden`}
      >
        <Button
          variant="ghost"
          size="icon"
          className="size-12"
          aria-label={backLabel}
          render={<Link href={backHref} />}
          nativeButton={false}
        >
          <ArrowLeftIcon
            aria-hidden="true"
            className={compact ? undefined : "size-5"}
          />
        </Button>
        {compact && (
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {expenseView
              ? "Expenses"
              : planView
                ? trip.data.name
                : `Trip ${view}`}
          </p>
        )}
        <TripOptionsDialog
          tripID={id}
          tripName={trip.data.name}
          itineraryStyle={!compact}
          memberCount={members.data?.length}
          canEdit={allowed.edit}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          peopleOpen={peopleOpen}
          setPeopleOpen={showPeople}
          editing={editing}
          setEditing={setEditing}
          onSaveTemplate={() => setSavingTemplate(true)}
          savingTemplate={savingTemplate}
        />
      </div>
      {accessError && <TripError error={accessError} />}
      {trip.isError && (
        <TripError
          error={trip.error}
          retry={() => void trip.refetch()}
          pending={trip.isFetching}
        />
      )}
      {me.isError && (
        <TripError
          error={me.error}
          retry={() => void me.refetch()}
          pending={me.isFetching}
        />
      )}
      <header
        className={cn(
          "planning-header flex flex-col gap-3 [&>nav]:order-first [&>nav]:w-full [&>nav]:items-center max-lg:has-[.trip-summary]:gap-6 md:mb-3 lg:has-[.trip-summary]:mb-0",
          // The plan has its own heading. Still mounted: the phone's trip
          // options open the dialogs that live in the tools below.
          planView && "hidden",
          expenseView && "max-md:hidden",
        )}
      >
        <div className="min-w-0 flex-1 empty:hidden">
          {expenseView || planView ? null : view ? (
            <div className="trip-summary-compact [display:flex] [flex-wrap:wrap] [align-items:baseline] [gap:0.25rem_0.75rem] [overflow-wrap:anywhere] [&_h1]:[font-size:1.25rem] [&_h1]:[line-height:1.25] [&_h1]:[font-weight:600] [&_h1]:[letter-spacing:-0.025em] [&_p]:[font-size:0.8125rem] [&_p]:[color:var(--muted-foreground)]">
              <h1>{trip.data.name}</h1>
              <p>{formatTripDates(trip.data.start_date, trip.data.end_date)}</p>
            </div>
          ) : (
            <>
              <TripSummary trip={trip.data} />
              {trip.data.source_template_id && (
                <TemplateOrigin id={trip.data.source_template_id} />
              )}
            </>
          )}
        </div>
        <nav
          aria-label="Trip tools"
          className="hidden shrink-0 flex-wrap gap-2 md:flex"
        >
          <>
            <Button
              className="trip-back [margin-right:auto] [padding-inline:0.25rem_0.5rem] min-h-11 [&]:[color:var(--muted-foreground)] [&:hover]:[background:transparent] [&:hover]:[color:var(--foreground)]"
              variant="ghost"
              aria-label={backLabel}
              render={<Link href={backHref} />}
              nativeButton={false}
            >
              <ArrowLeftIcon aria-hidden="true" />
              {backLabel}
            </Button>
            {!compact && (
              <>
                <Button
                  variant="ghost"
                  className="min-h-11"
                  render={<Link href={`/trips/${id}/expenses`} />}
                  nativeButton={false}
                >
                  <MoneyWavyIcon aria-hidden="true" />
                  Expenses
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-11"
                  render={<Link href={`/trips/${id}/prep`} />}
                  nativeButton={false}
                >
                  <ListChecksIcon aria-hidden="true" />
                  Prep
                </Button>
              </>
            )}
            <TripPeopleDialog
              id={id}
              trip={trip.data}
              members={members}
              me={me}
              current={current}
              canManage={allowed.manage}
              peopleOpen={peopleOpen}
              setPeopleOpen={showPeople}
              setPermissionBlocked={setPermissionBlocked}
              handleFailure={handleFailure}
            />
            {allowed.edit && (
              <SaveTemplateDialog
                trip={trip.data}
                open={savingTemplate}
                setOpen={setSavingTemplate}
                canShare={allowed.manage}
                withTrigger
              />
            )}
            {allowed.edit && (
              <TripSettingsDialog
                trip={trip.data}
                canManage={allowed.manage}
                editing={editing}
                setEditing={setEditing}
                confirming={confirming}
                setConfirming={setConfirming}
                update={update}
                remove={remove}
              />
            )}
          </>
        </nav>
      </header>
      <Expenses
        active={expenseView}
        title={
          <div className="grid gap-1 [overflow-wrap:anywhere]">
            {/* Screen readers get this from the page's own "Expenses" heading. */}
            <p
              aria-hidden="true"
              className="text-[22px] leading-[30px] font-semibold tracking-[-0.02em] max-md:hidden"
            >
              Expenses
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] text-muted-foreground md:text-sm">
              <h1 className="text-xl leading-6 font-semibold tracking-[-0.025em] text-foreground max-md:basis-full md:text-sm md:font-medium md:tracking-normal">
                {trip.data.name}
              </h1>
              <span aria-hidden="true" className="max-md:hidden">
                ·
              </span>
              <p>{formatTripDates(trip.data.start_date, trip.data.end_date)}</p>
            </div>
          </div>
        }
        trip={trip.data}
        participants={members.data}
        current={current}
        onFailure={handleFailure}
      />
      {prepView && (
        <Prep
          trip={trip.data}
          participants={members.data}
          current={current}
          canEdit={allowed.edit}
          onFailure={handleFailure}
        />
      )}
      {!expenseView && !prepView && (
        <Itinerary
          trip={trip.data}
          participants={members.data}
          canEdit={allowed.edit}
          current={current}
          onFailure={handleFailure}
          initialDate={itineraryDate}
          onDateChange={setItineraryDate}
        />
      )}
    </div>
  );
}
