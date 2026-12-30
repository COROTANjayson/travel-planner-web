"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode, type Ref } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import { toast } from "sonner";
import { ArrowRightIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { ApiError, useApi } from "@/lib/api";
import { localToInstant } from "@/lib/activity-time";
import { setupHref } from "@/lib/trip-setup";
import {
  lastDay,
  templateCover,
  templateKey,
  templateNameMax,
  todayIn,
  useTemplatesApi,
  type TripTemplate,
} from "@/lib/templates";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import { ExactTimesSection } from "@/components/features/trips/exact-times-section";
import { TripRangeFields } from "@/components/features/trips/trip-range-fields";
import type { LocalDraft } from "@/components/shared/date-time-field";
import { StepTrack } from "@/components/features/trips/setup/step-track";
import {
  TemplateScene,
  authorName,
  coverSky,
} from "@/components/features/templates/template-cover";
import { TemplateCard } from "@/components/features/templates/template-card";
import { TemplateNotFound } from "@/components/features/templates/template-detail";

const dayCount = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The New trip card: heading, fields, then the action bar. */
export function NewTripCard({
  top,
  title,
  lead,
  children,
  headingRef,
  nav,
  wide = false,
  from,
  topTitle = "New trip",
  topEnd,
}: {
  top: ReactNode;
  /** Beside the phone top bar's button: the trip's name once it is saved. */
  topTitle?: string;
  /** At the end of the phone top bar. */
  topEnd?: ReactNode;
  title: string;
  lead: string;
  children: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** Step links above the title. */
  nav?: ReactNode;
  /** Room for a row of fields on desktop. */
  wide?: boolean;
  /** Which side a new step's content comes in from. Left out: no motion. */
  from?: "left" | "right";
}) {
  return (
    <section
      className={cn(
        // Field labels are 14/20 and fields 48px tall in this flow's design (the
        // destination search is 44px); the shared Label and Input are tighter.
        "new-trip mx-auto w-full space-y-7 md:rounded-[28px] md:border md:bg-card lg:mt-8 laptop:mt-0 laptop:space-y-4 [&_#trip-range-label]:pb-0.5 [&_#trip-range-label]:leading-5 [&_[data-slot=label]]:leading-5 md:[&_.setup-field]:min-h-12 md:[&_[data-slot=input]:not(#trip-destination-search)]:min-h-12 md:[&_[data-slot=select-trigger][data-size=default]:not(.border-0)]:min-h-12 laptop:[&_.setup-field]:min-h-11 laptop:[&_[data-slot=input]:not(#trip-destination-search)]:min-h-11 laptop:[&_[data-slot=select-trigger][data-size=default]:not(.border-0)]:min-h-11",
        wide
          ? // The setup steps share a minimum height, so a short one doesn't leave the page
            // half empty; the step fills the card and its footer sits at the bottom.
            "max-w-[60rem] md:p-8 lg:flex lg:min-h-[45rem] lg:flex-col lg:[&>:last-child]:flex lg:[&>:last-child]:flex-1 lg:[&>:last-child]:flex-col laptop:min-h-[calc(100dvh-2rem)] laptop:p-6"
          : "max-w-[40rem] md:p-10 laptop:px-10 laptop:py-6",
        // Everything but the footer, which stays put (and is fixed on phones).
        from && "[&>:last-child>:not(:last-child)]:animate-step-in",
        from === "right" && "[--step-from:8px]",
        from === "left" && "[--step-from:-8px]",
      )}
    >
      <div className="sticky top-0 z-20 -mx-5 flex items-center gap-1 bg-background px-3 pt-[env(safe-area-inset-top,0px)] md:hidden">
        {top}
        <span className="min-w-0 flex-1 truncate text-[15px] leading-5 font-semibold">
          {topTitle}
        </span>
        {topEnd}
      </div>
      {nav}
      <div
        key={title}
        className={cn("space-y-3 laptop:space-y-1", from && "animate-step-in")}
      >
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="page-title text-[1.75rem] leading-[1.25] font-semibold tracking-[-0.025em] text-balance outline-none md:leading-[1.2] md:tracking-[-0.03em] md:[&]:[font-size:2.25rem] laptop:[&]:[font-size:1.75rem]"
        >
          {title}
        </h1>
        <p className="leading-6 text-muted-foreground">{lead}</p>
      </div>
      {children}
    </section>
  );
}

/** Same bar as New trip: pinned to the bottom on phones, in the card on desktop. */
export function Actions({
  hint,
  mobileHint,
  secondary,
  primary,
  back,
}: {
  /** Desktop only, before the hint: phones go back from the top bar. */
  back?: ReactNode;
  hint: string;
  mobileHint: string;
  secondary: ReactNode;
  primary: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 grid gap-2 border-t bg-card px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:static md:mt-auto md:flex md:items-center md:justify-end md:gap-3 md:border-0 md:p-0">
      {back && <div className="hidden md:block">{back}</div>}
      <p className="text-center text-xs text-muted-foreground md:mr-auto md:text-left md:text-sm">
        <span className="max-md:hidden">{hint}</span>
        <span className="block truncate md:hidden">{mobileHint}</span>
      </p>
      <div className="hidden md:block">{secondary}</div>
      {primary}
    </div>
  );
}

function ChosenTemplate({ template: t }: { template: TripTemplate }) {
  const kind = templateCover(t);
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Your template</p>
      <div className="flex items-center gap-3 rounded-xl border bg-secondary py-2 pr-4 pl-2">
        <span
          aria-hidden="true"
          className="relative h-14 w-[84px] shrink-0 overflow-hidden rounded-lg"
          style={{ background: coverSky(kind) }}
        >
          <TemplateScene kind={kind} scale={0.24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="leading-6 font-medium [overflow-wrap:anywhere]">
            {t.name}
          </p>
          <p className="text-[13px] leading-5 text-muted-foreground [overflow-wrap:anywhere]">
            {dayCount(t.day_count)} in {t.destination} · By {authorName(t)}
          </p>
        </div>
        <Button
          variant="link"
          className="min-h-11 shrink-0 px-0"
          render={<Link href="/templates" />}
          nativeButton={false}
          aria-label="Change template"
        >
          Change
        </Button>
      </div>
    </div>
  );
}

/** New trip, filled from a template: dates and name. The same setup steps follow, with the template's plans listed. */
export function NewTripFromTemplate({
  id,
  start,
}: {
  id: number;
  start: string | null;
}) {
  const api = useTemplatesApi();
  const template = useQuery({
    queryKey: templateKey(id),
    queryFn: ({ signal }) => api.get(id, signal),
    retry: false,
  });
  if (template.error instanceof ApiError && template.error.status === 404)
    return <TemplateNotFound />;
  if (!template.data)
    return template.isError ? (
      <TripError
        error={template.error}
        retry={() => void template.refetch()}
        pending={template.isFetching}
      />
    ) : (
      <TripLoading />
    );
  return <Steps template={template.data} start={start} />;
}

/** The leave date from the link, else two weeks from today in the template's zone. */
function firstDay(start: string | null, zone: string) {
  if (start && /^\d{4}-\d{2}-\d{2}$/.test(start)) {
    try {
      return Temporal.PlainDate.from(start).toString();
    } catch {}
  }
  return Temporal.PlainDate.from(todayIn(zone)).add({ days: 14 }).toString();
}

function Steps({
  template: t,
  start: link,
}: {
  template: TripTemplate;
  start: string | null;
}) {
  const api = useTemplatesApi();
  const request = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [start, setStart] = useState(() => firstDay(link, t.time_zone));
  const [name, setName] = useState(t.name);
  const end = lastDay(start, t.day_count);
  // Arrival and departure clock times, "HH:MM"; the dates come from the range above.
  const [exactTimes, setExactTimes] = useState(false);
  const [clock, setClock] = useState({
    start: { value: "T", occurrence: "" } as LocalDraft,
    end: { value: "T", occurrence: "" } as LocalDraft,
  });
  const times = {
    start: { ...clock.start, value: `${start}T${clock.start.value.slice(11)}` },
    end: { ...clock.end, value: `${end}T${clock.end.value.slice(11)}` },
  };
  const place = t.destination_place_id;
  const timesMissing =
    exactTimes && (!times.start.value.slice(11) || !times.end.value.slice(11));
  const create = useMutation({
    mutationFn: async () => {
      const made = await api.startTrip(t.id, { start, name });
      if (!exactTimes || !place) return made;
      try {
        // The template's own endpoint takes dates only, so the times follow.
        await request(`/api/v1/trips/${made.trip_id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim() || t.name,
            destination_place_id: place,
            start_date: start,
            end_date: end,
            starts_at: localToInstant(
              times.start.value,
              t.time_zone,
              times.start.occurrence,
            ),
            ends_at: localToInstant(
              times.end.value,
              t.time_zone,
              times.end.occurrence,
            ),
          }),
        });
      } catch {
        toast.error(
          "Your trip is saved, but not its times. Activities need to fit between them.",
        );
      }
      return made;
    },
    onSuccess: async ({ trip_id }) => {
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success("Trip created.");
      // Replaces the form, so Back can't return to it and create the trip twice.
      router.replace(setupHref(trip_id, "people"));
    },
  });
  const busy = create.isPending || create.isSuccess;
  const brings = [
    [t.content?.activities.length, "activity", "activities"],
    [t.content?.prep.length, "prep task", "prep tasks"],
    [t.content?.costs.length, "estimated cost", "estimated costs"],
  ]
    .filter(([count]) => count)
    .map(([count, one, many]) => `${count} ${count === 1 ? one : many}`);

  return (
    <NewTripCard
      top={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close new trip"
          render={<Link href={`/templates/${t.id}`} />}
          nativeButton={false}
          disabled={busy}
        >
          <XIcon aria-hidden="true" />
        </Button>
      }
      nav={<StepTrack at={0} />}
      title="When are you going?"
      lead="Pick your first day. We’ll fit the whole plan to your dates."
    >
      <form
        noValidate
        className="space-y-7 laptop:space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !timesMissing) create.mutate();
        }}
      >
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-7 laptop:space-y-4"
        >
          <div className="space-y-2">
            <ChosenTemplate template={t} />
            {brings.length > 0 && (
              <p className="text-xs leading-4 text-muted-foreground md:text-[13px] md:leading-5">
                Comes with{" "}
                {[brings.slice(0, -1).join(", "), brings.at(-1)]
                  .filter(Boolean)
                  .join(" and ")}
                . You can change them in the next steps.
              </p>
            )}
          </div>
          <div className="space-y-2.5">
            <TripRangeFields
              dates={{ start, end }}
              onChange={(dates) => setStart(dates.start)}
              length={t.day_count}
            />
            {exactTimes && (
              <ExactTimesSection
                destination={{
                  id: place ?? 0,
                  name: t.destination,
                  address: "",
                  kind: "city",
                  time_zone: t.time_zone,
                }}
                times={times}
                setTimes={(next) =>
                  setClock(typeof next === "function" ? next(times) : next)
                }
                pending={busy}
                setValidationError={() => {}}
                dated
              />
            )}
            <p className="text-xs leading-4 text-muted-foreground md:text-[13px] md:leading-5">
              The template is {dayCount(t.day_count)}, so picking the first day
              sets the last.
            </p>
            {place !== null && (
              <Button
                type="button"
                variant="link"
                aria-expanded={exactTimes}
                className="min-h-11 text-left whitespace-normal md:min-h-9"
                onClick={() => setExactTimes(!exactTimes)}
              >
                {!exactTimes && (
                  <PlusIcon aria-hidden="true" className="size-4" />
                )}
                {exactTimes
                  ? "Remove times"
                  : "Add arrival and departure times"}
              </Button>
            )}
          </div>
          <div className="space-y-2">
            <FormField
              id="trip-name"
              label="Trip name"
              className="min-h-12"
              maxLength={templateNameMax}
              placeholder={t.name}
              aria-describedby="trip-name-hint"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <p
              id="trip-name-hint"
              className="text-[13px] leading-5 text-muted-foreground"
            >
              {name.trim()
                ? "Taken from the template. Change it anytime."
                : `Leave blank to use “${t.name}”.`}
            </p>
            <LengthHint value={name} max={templateNameMax} label="Trip names" />
          </div>
        </fieldset>
        {create.error && (
          <p
            role="alert"
            className="rounded-xl bg-[#e5ddbf] px-3 py-2.5 text-xs leading-5 font-semibold text-[#625333] md:px-4 md:py-3 md:text-[13px] md:leading-[21px]"
          >
            Your trip wasn’t saved. Everything you entered is still here.
            <span className="sr-only">
              {" "}
              {create.error instanceof ApiError ? create.error.message : ""}
            </span>
          </p>
        )}
        <Actions
          hint={
            timesMissing
              ? "Add arrival and departure times"
              : "Next: who’s coming"
          }
          mobileHint={
            timesMissing
              ? "Add arrival and departure times"
              : "Next: who’s coming"
          }
          secondary={
            <Button
              variant="ghost"
              disabled={busy}
              render={<Link href={`/templates/${t.id}`} />}
              nativeButton={false}
            >
              Cancel
            </Button>
          }
          primary={
            <Button
              type="submit"
              size="lg"
              className="w-full md:w-auto"
              disabled={busy || timesMissing}
            >
              {busy ? "Saving…" : create.error ? "Try again" : "Create trip"}
            </Button>
          }
        />
      </form>
    </NewTripCard>
  );
}

/** Three Discover templates under the New trip form. Hidden when there are none. */
export function StartFromTemplate() {
  const api = useTemplatesApi();
  const list = useQuery({
    queryKey: ["templates", { scope: "discover", q: "", days: "" }],
    queryFn: ({ signal }) =>
      api.list({ scope: "discover", q: "", days: "" }, signal),
  });
  const picks = list.data?.slice(0, 3) ?? [];
  if (!picks.length) return null;
  const all = (
    <Link
      href="/templates?scope=discover"
      className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      See all templates
      <ArrowRightIcon aria-hidden="true" className="size-4" />
    </Link>
  );
  return (
    <section
      aria-labelledby="start-from-template"
      className="mx-auto w-full max-w-[1108px] space-y-5 pt-11 md:space-y-6 md:pt-9"
    >
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="start-from-template"
            className="text-2xl leading-8 font-semibold tracking-[-0.02em] md:text-[28px] md:leading-9"
          >
            Or start from a template
          </h2>
          <p className="text-muted-foreground">
            Use a plan someone already made, on your own dates.
          </p>
        </div>
        <div className="max-md:hidden">{all}</div>
      </div>
      <ul className="-mx-5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
        {picks.map((template) => (
          <li
            key={template.id}
            className="w-[296px] shrink-0 snap-start md:w-auto"
          >
            <TemplateCard template={template} />
          </li>
        ))}
      </ul>
      <div className="md:hidden">{all}</div>
    </section>
  );
}
