"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useFinance } from "@/components/features/expenses/use-finance";
import { useInvitationsApi } from "@/components/features/memberships/invitation-support";
import {
  setupMoney,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { Actions } from "@/components/features/templates/template-new-trip";
import {
  listClass,
  listMetaClass,
  listTitleClass,
} from "@/components/shared/list-row";
import { Button } from "@/components/ui/button";
import { dateLabel, localDate, timeLabel } from "@/lib/activity-time";
import { useApi } from "@/lib/api";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import { invitationStatus } from "@/lib/memberships";
import { prepKey, totalsByCurrency, usePrepApi } from "@/lib/prep";
import { tripDays } from "@/lib/trip-moves";
import { setupHref, type SetupPage } from "@/lib/trip-setup";
import { plural } from "@/lib/utils";

const shortRange = (start: string, end: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).formatRange(new Date(`${start}T12:00:00Z`), new Date(`${end}T12:00:00Z`));

/** A row whose list isn't here yet says so, and offers Edit rather than Add. */
const waiting = <
  R extends { main: string; from?: { data: unknown; isError: boolean } },
>(
  row: R,
) =>
  !row.from || row.from.data
    ? row
    : {
        ...row,
        main: row.from.isError ? "Couldn’t load" : "Loading…",
        sub: undefined,
        empty: false,
      };

/** What's set, what's still open, and a way back into each step. Nothing new is saved here. */
export function ReviewStep({
  trip,
  participants,
  onFailure,
  back,
}: Pick<SetupStepProps, "trip" | "participants" | "onFailure" | "back">) {
  const read = useApi();
  const zone = trip.time_zone;
  const memberships = useInvitationsApi(trip.id, onFailure);
  const prep = usePrepApi(trip.id, onFailure);
  const { ledger, currencies } = useFinance({ trip, onFailure });
  const invitations = useQuery({
    queryKey: ["trip", trip.id, "invitations"],
    queryFn: ({ signal }) => memberships.invitations(signal),
    retry: false,
  });
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
    retry: false,
  });
  const tasks = useQuery({
    queryKey: prepKey(trip.id),
    queryFn: ({ signal }) => prep.list(signal),
    retry: false,
  });
  const money = setupMoney(currencies.data ?? []);
  const days = tripDays(trip);
  const invited = (invitations.data ?? []).filter(
    (invitation) => invitationStatus(invitation) === "pending",
  ).length;
  const listed = participants.length + invited;
  const planned = activities.data ?? [];
  const open = days.filter(
    (day) => !planned.some((a) => localDate(a.starts_at, zone) === day),
  );
  const todo = tasks.data ?? [];
  const grabs = todo.filter(
    (task) => task.kind === "one_person" && !task.assignee,
  ).length;
  const firstDue = todo
    .map((task) => task.due_date)
    .filter((due): due is string => !!due)
    .sort()[0];
  const costs = ledger.data?.expenses ?? [];
  const rows: {
    label: string;
    main: string;
    sub?: string;
    /** Nothing there yet: the button says Add. */
    empty?: boolean;
    step: SetupPage;
    /** What the row counts: until it loads, the row must not say there is nothing. */
    from?: { data: unknown; isError: boolean };
  }[] = [
    {
      label: "Trip",
      step: "trip",
      main: `${trip.destination} · ${shortRange(trip.start_date, trip.end_date)}`,
      sub:
        trip.starts_at && trip.ends_at
          ? `Arrive ${timeLabel(trip.starts_at, zone)}, leave ${timeLabel(trip.ends_at, zone)}`
          : `${plural(days.length, "day")}, no set times`,
    },
    {
      label: "People",
      step: "people",
      from: invitations,
      empty: listed === 1,
      main: listed === 1 ? "Just you" : `${listed} people`,
      sub:
        listed === 1
          ? "Invite someone when you’re ready"
          : `You and ${[
              participants.length > 1 && `${participants.length - 1} joined`,
              invited && `${invited} invited`,
            ]
              .filter(Boolean)
              .join(", ")}`,
    },
    {
      label: "Plan",
      step: "activities",
      from: activities,
      empty: !planned.length,
      main: planned.length
        ? plural(planned.length, "activity").replace(/ys$/, "ies")
        : days.length === 1
          ? "The day is open"
          : `All ${days.length} days are open`,
      sub:
        planned.length && open.length
          ? open.length <= 2
            ? `${open.map(dateLabel).join(" and ")} ${open.length === 1 ? "is" : "are"} open`
            : `${open.length} days are open`
          : undefined,
    },
    {
      label: "Prep",
      step: "prep",
      from: tasks,
      empty: !todo.length,
      main: todo.length ? plural(todo.length, "task") : "No tasks yet",
      sub: todo.length
        ? [
            grabs && `${grabs} up for grabs`,
            firstDue && `First due ${dateLabel(firstDue)}`,
          ]
            .filter(Boolean)
            .join(" · ") || undefined
        : undefined,
    },
    {
      label: "Costs",
      step: "expenses",
      from: ledger,
      empty: !costs.length,
      main: costs.length ? plural(costs.length, "cost") : "No costs yet",
      sub: !costs.length
        ? undefined
        : trip.source_template_id && costs.every((cost) => cost.estimate)
          ? "Estimates from the template"
          : // Each currency keeps its own total.
            `${totalsByCurrency(costs)
              .map((total) => money(total.amount_minor, total.currency))
              .join(" + ")} in total`,
    },
  ];
  return (
    <div className="space-y-7 laptop:space-y-4">
      <ul aria-label="Summary" className={listClass}>
        {rows.map(waiting).map((row) => (
          <li
            key={row.label}
            className="flex items-center gap-3 py-3.5 sm:py-4 sm:pr-4 sm:pl-5"
          >
            <p className={`w-14 shrink-0 sm:w-[88px] ${listMetaClass}`}>
              {row.label}
            </p>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className={`[overflow-wrap:anywhere] ${listTitleClass}`}>
                {row.main}
              </p>
              {row.sub && (
                <p className={`[overflow-wrap:anywhere] ${listMetaClass}`}>
                  {row.sub}
                </p>
              )}
            </div>
            <Button
              variant={row.empty ? "outline" : "ghost"}
              size="sm"
              className="shrink-0"
              aria-label={`${row.empty ? "Add" : "Edit"} ${row.label.toLowerCase()}`}
              render={<Link href={setupHref(trip.id, row.step)} />}
              nativeButton={false}
            >
              {row.empty ? "Add" : "Edit"}
            </Button>
          </li>
        ))}
      </ul>
      <Actions
        hint=""
        mobileHint=""
        back={
          <Button variant="ghost" onClick={back}>
            Back
          </Button>
        }
        secondary={null}
        primary={
          <Button
            size="lg"
            className="w-full md:w-auto"
            render={<Link href={`/trips/${trip.id}`} />}
            nativeButton={false}
          >
            Go to trip
          </Button>
        }
      />
    </div>
  );
}
