"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth0 } from "@auth0/auth0-react";
import { Temporal } from "@js-temporal/polyfill";
import { toast } from "sonner";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  SunIcon,
  UserIcon,
  XIcon,
} from "@phosphor-icons/react";
import { ApiError } from "@/lib/api";
import { costEachLabel } from "@/lib/money";
import { formatTripDates } from "@/lib/trips";
import {
  inviteProblem,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import { TripRangeFields } from "@/components/features/trips/trip-range-fields";
import { CompanionPicker } from "@/components/features/memberships/companion-picker";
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
}: {
  top: ReactNode;
  title: string;
  lead: string;
  children: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** Step links above the title. */
  nav?: ReactNode;
  /** Room for a row of fields on desktop. */
  wide?: boolean;
}) {
  return (
    <section
      className={cn(
        "new-trip mx-auto w-full space-y-7 md:rounded-[28px] md:border md:bg-card md:p-8 lg:mt-8",
        wide ? "max-w-[60rem]" : "max-w-[40rem]",
      )}
    >
      <div className="sticky top-0 z-20 -mx-5 flex items-center gap-1 bg-background px-3 pt-[env(safe-area-inset-top,0px)] md:hidden">
        {top}
        <span className="font-semibold">New trip</span>
      </div>
      {nav}
      <div className="space-y-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="page-title text-3xl font-[650] leading-[1.2] tracking-[-0.03em] text-balance outline-none md:[&]:[font-size:2.25rem]"
        >
          {title}
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">{lead}</p>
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
}: {
  hint: string;
  mobileHint: string;
  secondary: ReactNode;
  primary: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 grid gap-2 border-t bg-card px-5 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] md:static md:flex md:items-center md:justify-end md:gap-3 md:border-0 md:p-0">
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

/** New trip, filled from a template: dates and name, then who's coming. */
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
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useAuth0().user?.email;
  const [step, setStep] = useState<1 | 2>(1);
  const [start, setStart] = useState(() => firstDay(link, t.time_zone));
  const [name, setName] = useState(t.name);
  const [emails, setEmails] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [bringCosts, setBringCosts] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const end = lastDay(start, t.day_count);
  const each = costEachLabel(t.cost_each);
  const summary = `${t.destination} · ${formatTripDates(start, end)} · ${dayCount(t.day_count)}`;

  useEffect(() => {
    // Move focus to the new step's heading, but not on first load.
    if (moved.current) heading.current?.focus();
    moved.current = true;
  }, [step]);

  const create = useMutation({
    mutationFn: (list: string[]) =>
      api.startTrip(t.id, { start, name, bringCosts, emails: list }),
    onSuccess: async ({ trip_id, failed }, list) => {
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      const invited = list.length - failed.length;
      if (failed.length)
        toast.error(
          `Your trip is ready, but we couldn’t invite ${failed.join(", ")}.`,
          {
            action: (
              <Link
                href={`/trips/${trip_id}?people=open`}
                className="font-medium underline"
              >
                Open People
              </Link>
            ),
          },
        );
      else
        toast.success(
          `Your trip is ready.${invited ? ` ${invited} ${invited === 1 ? "person" : "people"} invited.` : ""}`,
        );
      router.push(`/trips/${trip_id}`);
    },
  });
  const busy = create.isPending || create.isSuccess;

  function add() {
    const problem = inviteProblem(email, emails, me);
    setEmailError(problem);
    if (problem) return false;
    setEmails([...emails, email.trim().toLowerCase()]);
    setEmail("");
    return true;
  }

  if (step === 1)
    return (
      <NewTripCard
        headingRef={heading}
        top={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close new trip"
            render={<Link href={`/templates/${t.id}`} />}
            nativeButton={false}
          >
            <XIcon aria-hidden="true" />
          </Button>
        }
        title="When are you going?"
        lead="Pick your first day. We’ll fit the whole plan to your dates."
      >
        <form
          noValidate
          className="space-y-7"
          onSubmit={(event) => {
            event.preventDefault();
            setStep(2);
          }}
        >
          <ChosenTemplate template={t} />
          <div className="space-y-3">
            <TripRangeFields
              dates={{ start, end }}
              onChange={(dates) => setStart(dates.start)}
              length={t.day_count}
            />
            <p className="flex w-fit items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-sm">
              <SunIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              {dayCount(t.day_count)} in {t.destination}
            </p>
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
              className="text-[13px] text-muted-foreground"
            >
              {name.trim()
                ? "Taken from the template. Change it anytime."
                : `Leave blank to use “${t.name}”.`}
            </p>
            <LengthHint value={name} max={templateNameMax} label="Trip names" />
          </div>
          <Actions
            hint="Step 1 of 2"
            mobileHint={summary}
            secondary={
              <Button
                variant="ghost"
                render={<Link href={`/templates/${t.id}`} />}
                nativeButton={false}
              >
                Cancel
              </Button>
            }
            primary={
              <Button type="submit" size="lg" className="w-full md:w-auto">
                Next
              </Button>
            }
          />
        </form>
      </NewTripCard>
    );

  return (
    <NewTripCard
      headingRef={heading}
      top={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to dates"
          disabled={busy}
          onClick={() => setStep(1)}
        >
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
      }
      title="Who’s coming?"
      lead="Optional. You can also invite people later."
    >
      <form
        noValidate
        className="space-y-7"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          // An email typed but not added yet is still meant to be invited.
          if (email.trim() && !add()) return;
          const list = email.trim()
            ? [...emails, email.trim().toLowerCase()]
            : emails;
          create.mutate(list);
        }}
      >
        <fieldset disabled={busy} className="space-y-7">
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email they sign in with</Label>
            <div className="flex items-start gap-2.5">
              <Input
                id="invite-email"
                type="email"
                autoComplete="off"
                placeholder="name@example.com"
                className="min-h-12 flex-1"
                aria-invalid={!!emailError}
                aria-describedby={
                  emailError ? "invite-email-error invite-help" : "invite-help"
                }
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  add();
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-12 rounded-full px-4"
                onClick={add}
              >
                Add
              </Button>
            </div>
            {emailError && (
              <p
                id="invite-email-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {emailError}
              </p>
            )}
            <p id="invite-help" className="text-[13px] text-muted-foreground">
              They’ll join as Members, and you can change that later. No email
              is sent; they’ll find the invite in the app.
            </p>
          </div>
          <CompanionPicker
            query={email}
            exclude={[...emails, me]}
            onPick={(picked) => {
              setEmails([...emails, picked.toLowerCase()]);
              setEmail("");
              setEmailError(null);
            }}
          />
          {emails.length > 0 && (
            <ul aria-label="People to invite" className="space-y-1">
              {emails.map((address) => (
                <li key={address} className="flex items-center gap-3 py-1">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                    <UserIcon aria-hidden="true" className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {address}
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    className="min-h-11 px-1"
                    aria-label={`Remove ${address}`}
                    onClick={() => {
                      setEmails(emails.filter((e) => e !== address));
                      document.getElementById("invite-email")?.focus();
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {each && (
            <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
              <div className="min-w-0 flex-1">
                <Label htmlFor="bring-costs">Bring the estimated costs</Label>
                <p
                  id="bring-costs-hint"
                  className="mt-1 text-sm text-muted-foreground"
                >
                  About {each} each. You can edit them later.
                </p>
              </div>
              <Switch
                id="bring-costs"
                aria-describedby="bring-costs-hint"
                checked={bringCosts}
                onCheckedChange={setBringCosts}
              />
            </div>
          )}
        </fieldset>
        {create.error && <TripError error={create.error} />}
        <Actions
          hint="Step 2 of 2"
          mobileHint={summary}
          secondary={
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setStep(1)}
            >
              Back
            </Button>
          }
          primary={
            <Button
              type="submit"
              size="lg"
              className="w-full md:w-auto"
              disabled={busy}
            >
              {busy ? "Creating trip…" : "Create trip"}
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
