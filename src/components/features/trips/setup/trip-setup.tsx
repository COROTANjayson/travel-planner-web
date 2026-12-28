"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, MapPinIcon, XIcon } from "@phosphor-icons/react";
import { NewTripCard } from "@/components/features/templates/template-new-trip";
import { ActivitiesStep } from "@/components/features/trips/setup/activities-step";
import { ExpensesStep } from "@/components/features/trips/setup/expenses-step";
import { PeopleStep } from "@/components/features/trips/setup/people-step";
import { PrepStep } from "@/components/features/trips/setup/prep-step";
import {
  TripError,
  TripLoading,
  TripNotFound,
} from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { ApiError, useApi, type ApiUser } from "@/lib/api";
import { useMembershipsApi } from "@/lib/memberships";
import {
  setupHref,
  setupStep,
  setupSteps,
  stepAfter,
  type SetupStep,
} from "@/lib/trip-setup";
import { useTripsApi } from "@/lib/trips";
import { cn } from "@/lib/utils";

const copy: Record<
  SetupStep,
  { title: string; lead: string; Step: typeof PeopleStep }
> = {
  people: {
    title: "Who’s coming?",
    lead: "Optional. You can also invite people later.",
    Step: PeopleStep,
  },
  prep: {
    title: "What needs doing first?",
    lead: "Optional. Things to book, pack or sort out before you go.",
    Step: PrepStep,
  },
  activities: {
    title: "What’s the plan?",
    lead: "Optional. A name, a day and a time is enough for now.",
    Step: ActivitiesStep,
  },
  expenses: {
    title: "What will it cost?",
    lead: "Optional. Split evenly. The split updates as people join.",
    Step: ExpensesStep,
  },
};

/** Optional steps right after Create trip. The trip is already saved, and so is every row added here. */
export function TripSetup({ id }: { id: number }) {
  const router = useRouter();
  const step = setupStep(useSearchParams().get("step"));
  const queryClient = useQueryClient();
  const request = useApi();
  const trips = useTripsApi();
  const memberships = useMembershipsApi(id);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  const trip = useQuery({
    queryKey: ["trip", id],
    queryFn: ({ signal }) => trips.get(id, signal),
    retry: false,
  });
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
  const current = members.data?.find((p) => p.user_id === me.data?.id);
  const ready = !!trip.data && !!me.data && !!members.data;
  const owner = current?.role === "owner";
  useEffect(() => {
    // Only the owner can invite, so everyone else goes straight to the trip.
    if (ready && !owner) router.replace(`/trips/${id}`);
  }, [ready, owner, router, id]);
  useEffect(() => {
    // Move focus to the new step's heading, but not on first load.
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);
  // A lost trip or role shows up when these reload.
  const onFailure = useCallback(
    async (error: Error) => {
      if (error instanceof ApiError && [403, 404].includes(error.status))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["trip", id],
            exact: true,
          }),
          queryClient.invalidateQueries({ queryKey: ["trip", id, "members"] }),
        ]);
    },
    [queryClient, id],
  );

  const failed = [trip, me, members].filter((query) => query.isError);
  if (
    failed.some(
      ({ error }) => error instanceof ApiError && error.status === 404,
    )
  )
    return <TripNotFound />;
  if (!ready && failed.length)
    return (
      <TripError
        error={failed[0].error}
        retry={() => failed.forEach((query) => void query.refetch())}
        pending={failed.some((query) => query.isFetching)}
      />
    );
  if (!trip.data || !members.data || !current || !owner) return <TripLoading />;

  const { title, lead, Step } = copy[step];
  const at = setupSteps.findIndex((s) => s.key === step);
  return (
    <NewTripCard
      wide
      headingRef={heading}
      top={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close and go to trip"
          render={<Link href={`/trips/${id}`} />}
          nativeButton={false}
        >
          <XIcon aria-hidden="true" />
        </Button>
      }
      nav={
        <nav aria-label="Trip setup">
          {/* A route: stops joined by a line, solid where you've been and
              dashed ahead, with a pin on the current step. */}
          <ol className="grid grid-cols-4">
            {setupSteps.map(({ key, label }, index) => {
              const done = index < at;
              const here = key === step;
              return (
                <li key={key} className="relative min-w-0">
                  {index < setupSteps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-[15px] right-[calc(-50%+18px)] left-[calc(50%+18px)] border-t-2",
                        done
                          ? "border-primary"
                          : "border-dashed border-muted-foreground/40",
                      )}
                    />
                  )}
                  <Link
                    href={setupHref(id, key)}
                    aria-current={here ? "step" : undefined}
                    className={cn(
                      "group/stop flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-lg pb-1 text-[13px] leading-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      here
                        ? "font-semibold text-primary"
                        : done
                          ? "text-foreground hover:text-primary"
                          : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="grid h-8 w-9 place-items-center">
                      {here ? (
                        // Drops onto the stop each time the step changes.
                        <MapPinIcon
                          aria-hidden="true"
                          weight="fill"
                          className="size-8 -translate-y-1 text-primary drop-shadow-[0_3px_3px_rgb(0_0_0/0.18)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-3 motion-safe:duration-500 motion-safe:ease-out"
                        />
                      ) : done ? (
                        <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover/stop:scale-110">
                          <CheckIcon
                            aria-hidden="true"
                            weight="bold"
                            className="size-3.5"
                          />
                        </span>
                      ) : (
                        <span className="size-3 rounded-full border-2 border-muted-foreground/50 bg-card transition-colors group-hover/stop:border-foreground" />
                      )}
                    </span>
                    <span className="max-w-full truncate">{label}</span>
                    {done && <span className="sr-only">, done</span>}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      }
      title={title}
      lead={lead}
    >
      <Step
        key={step}
        trip={trip.data}
        current={current}
        participants={members.data}
        onFailure={onFailure}
        next={() => {
          const following = stepAfter(step);
          router.push(following ? setupHref(id, following) : `/trips/${id}`);
        }}
      />
    </NewTripCard>
  );
}
