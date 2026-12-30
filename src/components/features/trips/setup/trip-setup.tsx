"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, XIcon } from "@phosphor-icons/react";
import { useFinance } from "@/components/features/expenses/use-finance";
import { useInvitationsApi } from "@/components/features/memberships/invitation-support";
import { NewTripCard } from "@/components/features/templates/template-new-trip";
import { ActivitiesStep } from "@/components/features/trips/setup/activities-step";
import { ExpensesStep } from "@/components/features/trips/setup/expenses-step";
import { PeopleStep } from "@/components/features/trips/setup/people-step";
import { PrepStep } from "@/components/features/trips/setup/prep-step";
import { ReviewStep } from "@/components/features/trips/setup/review-step";
import type { SetupStepProps } from "@/components/features/trips/setup/setup-parts";
import { StepTrack } from "@/components/features/trips/setup/step-track";
import { TripStep } from "@/components/features/trips/setup/trip-step";
import {
  TripError,
  TripLoading,
  TripNotFound,
} from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { ApiError, useApi, type ApiUser } from "@/lib/api";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import {
  invitationStatus,
  useMembershipsApi,
  type Participant,
} from "@/lib/memberships";
import { prepKey, usePrepApi } from "@/lib/prep";
import {
  setupHref,
  setupStep,
  setupSteps,
  stepAfter,
  stepBefore,
  type SetupStep,
} from "@/lib/trip-setup";
import { useTripsApi, type Trip } from "@/lib/trips";

const copy: Record<
  SetupStep,
  {
    title: string;
    lead: string;
    Step: (props: SetupStepProps) => React.ReactNode;
  }
> = {
  people: {
    title: "Who’s coming?",
    lead: "Optional. You can also invite people later.",
    Step: PeopleStep,
  },
  activities: {
    title: "What’s the plan?",
    lead: "Optional. Start with what you already know.",
    Step: ActivitiesStep,
  },
  prep: {
    title: "What needs doing first?",
    lead: "Optional. Things to book, pack or sort out before you go.",
    Step: PrepStep,
  },
  expenses: {
    title: "What will it cost?",
    lead: "Optional. Rough numbers are fine. Choose who pays later.",
    Step: ExpensesStep,
  },
};

/** Optional steps right after Create trip. The trip is already saved, and so is every row added here. */
export function TripSetup({ id }: { id: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const request = useApi();
  const trips = useTripsApi();
  const memberships = useMembershipsApi(id);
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
  return (
    <SetupPages
      trip={trip.data}
      current={current}
      participants={members.data}
      onFailure={onFailure}
    />
  );
}

function SetupPages({
  trip,
  current,
  participants,
  onFailure,
}: {
  trip: Trip;
  current: Participant;
  participants: Participant[];
  onFailure: (error: Error) => void | Promise<void>;
}) {
  const id = trip.id;
  const router = useRouter();
  const read = useApi();
  const step = setupStep(useSearchParams().get("step"));
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    // Move focus to the new step's heading, but not on first load.
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  // What each step has saved: a step left empty keeps its ring on the track.
  const invites = useInvitationsApi(id, onFailure);
  const prep = usePrepApi(id, onFailure);
  const { ledger } = useFinance({ trip, onFailure });
  const invitations = useQuery({
    queryKey: ["trip", id, "invitations"],
    queryFn: ({ signal }) => invites.invitations(signal),
    retry: false,
  });
  const activities = useQuery({
    queryKey: allActivitiesKey(id),
    queryFn: ({ signal }) => allActivities(read, id, signal),
    retry: false,
  });
  const tasks = useQuery({
    queryKey: prepKey(id),
    queryFn: ({ signal }) => prep.list(signal),
    retry: false,
  });
  const any = (list: unknown[] | undefined) => !list || list.length > 0;
  const done = [
    true,
    participants.length > 1 ||
      any(invitations.data?.filter((i) => invitationStatus(i) === "pending")),
    any(activities.data),
    any(tasks.data),
    any(ledger.data?.expenses),
  ];

  const back = () => {
    const before = stepBefore(step);
    if (before) router.push(setupHref(id, before));
  };
  const review = step === "review";
  const first = step === "trip";
  const at = review
    ? setupSteps.length + 1
    : setupSteps.findIndex((s) => s.key === step) + 1;
  // The way the last change went, so the new step comes in from that side.
  const [move, setMove] = useState<{ at: number; from?: "left" | "right" }>({
    at,
  });
  if (move.at !== at) setMove({ at, from: at > move.at ? "right" : "left" });
  const ready = done.slice(1).some(Boolean);
  const { title, lead, Step } = review
    ? {
        title: `${trip.destination} is ready`,
        lead: trip.source_template_id
          ? "The template is on your dates. Check the details, or go straight to your trip."
          : ready
            ? "Check the details, or go straight to your trip."
            : "Your trip is saved. Fill in the rest whenever you like.",
        Step: null,
      }
    : first
      ? {
          title: "Where to next?",
          lead: "Pick a place and your dates. We’ll set up your days.",
          Step: null,
        }
      : copy[step];
  // Phones only; desktop leaves through the sidebar. People listed but not invited stay uninvited.
  const close = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Close and go to trip"
      render={<Link href={`/trips/${id}`} />}
      nativeButton={false}
    >
      <XIcon aria-hidden="true" />
    </Button>
  );
  return (
    <NewTripCard
      wide={!review && !first}
      from={move.from}
      headingRef={heading}
      topTitle={trip.name}
      top={
        first ? (
          close
        ) : (
          <Button variant="ghost" size="icon" aria-label="Back" onClick={back}>
            <ArrowLeftIcon aria-hidden="true" />
          </Button>
        )
      }
      topEnd={!review && !first && close}
      nav={
        <StepTrack
          at={at}
          done={done}
          hrefs={[
            setupHref(id, "trip"),
            ...setupSteps.map((s) => setupHref(id, s.key)),
          ]}
        />
      }
      title={title}
      lead={lead}
    >
      {first ? (
        <TripStep
          trip={trip}
          onFailure={onFailure}
          next={() => router.push(setupHref(id, "people"))}
        />
      ) : Step && !review ? (
        <Step
          key={step}
          trip={trip}
          current={current}
          participants={participants}
          onFailure={onFailure}
          next={() => router.push(setupHref(id, stepAfter(step) ?? "review"))}
          back={back}
        />
      ) : (
        <ReviewStep
          trip={trip}
          participants={participants}
          onFailure={onFailure}
          back={back}
        />
      )}
    </NewTripCard>
  );
}
