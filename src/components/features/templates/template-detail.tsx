"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CalendarDotsIcon,
  CircleIcon,
  ClockIcon,
  DotsThreeIcon,
  GlobeHemisphereWestIcon,
  ListChecksIcon,
  LockSimpleIcon,
  MapPinIcon,
  MoneyWavyIcon,
  SunIcon,
  UsersIcon,
  type Icon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { TemplateFormDialog } from "@/components/features/templates/dialogs/template-form-dialog";
import { UseTemplateDialog } from "@/components/features/templates/dialogs/use-template-dialog";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ApiError } from "@/lib/api";
import { activityCategoryColors, activityCategoryIcons } from "@/lib/itinerary";
import { costEach, costEachTotal } from "@/lib/money";
import {
  formatDuration,
  templateKey,
  templatesKey,
  useTemplatesApi,
  type TemplateActivity,
  type TemplateContent,
  type TemplateCost,
  type TemplateInput,
  type TripTemplate,
} from "@/lib/templates";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function Fact({ icon: Glyph, children }: { icon: Icon; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Glyph aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

function Chip({
  icon: Glyph,
  tone,
  children,
}: {
  icon: Icon;
  tone: "cost" | "prep";
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs ${
        tone === "cost"
          ? "bg-[var(--trip-sand)] text-[#6a5344]"
          : "bg-secondary font-semibold text-primary"
      }`}
    >
      <Glyph aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

function CategoryMark({ category }: { category: string }) {
  const Glyph = activityCategoryIcons[category] ?? CalendarDotsIcon;
  return (
    <span
      className={`grid size-6 shrink-0 place-items-center rounded-full ${
        activityCategoryColors[category] ?? "bg-secondary text-primary"
      }`}
    >
      <Glyph aria-hidden="true" className="size-3.5" />
    </span>
  );
}

function PlanCard({
  activity,
  content,
  groupSize,
}: {
  activity: TemplateActivity;
  content: TemplateContent;
  groupSize: number;
}) {
  const costs = content.costs.filter((c) => c.activity_ref === activity.ref);
  const prep = content.prep.filter((p) => p.activity_ref === activity.ref);
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-3.5">
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <CategoryMark category={activity.category} />
        <span className="sr-only">{activity.category}, </span>
        <span className="text-[0.8125rem] font-semibold tabular-nums text-foreground">
          {activity.start_time}
        </span>
        {formatDuration(activity.duration_minutes)}
      </p>
      <h4 className="font-semibold leading-snug [overflow-wrap:anywhere]">
        {activity.title}
      </h4>
      {activity.place && (
        <p className="text-[0.8125rem] text-muted-foreground">
          <Fact icon={MapPinIcon}>{activity.place.name}</Fact>
        </p>
      )}
      {(costs.length > 0 || prep.length > 0) && (
        <p className="flex flex-wrap gap-1.5">
          {costs.map((cost, i) => (
            <Chip key={i} icon={MoneyWavyIcon} tone="cost">
              <span className="font-semibold">{costEach(cost, groupSize)}</span>{" "}
              each
            </Chip>
          ))}
          {prep.length > 0 && (
            <Chip icon={ListChecksIcon} tone="prep">
              {plural(prep.length, "prep task", "prep tasks")}
            </Chip>
          )}
        </p>
      )}
      {activity.checklist.length > 0 && (
        <details className="text-[0.8125rem] text-muted-foreground">
          <summary className="min-h-6 cursor-pointer">
            {plural(
              activity.checklist.length,
              "checklist item",
              "checklist items",
            )}
          </summary>
          <ul className="mt-1 list-disc pl-5">
            {activity.checklist.map((item, i) => (
              <li key={i} className="[overflow-wrap:anywhere]">
                {item}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function Days({ template }: { template: TripTemplate }) {
  const content = template.content ?? { activities: [], prep: [], costs: [] };
  const days = Array.from({ length: template.day_count }, (_, i) => {
    const day = i + 1;
    return {
      day,
      plans: content.activities
        .filter((a) => a.day === day)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    };
  });
  return (
    <section aria-labelledby="template-days" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="template-days"
          className="text-[1.375rem] font-semibold tracking-[-0.015em]"
        >
          The trip, day by day
        </h2>
        <p className="text-[0.8125rem] text-muted-foreground">
          <Fact icon={ClockIcon}>All times in {template.time_zone}</Fact>
        </p>
      </div>
      {days.length > 1 && (
        <nav
          aria-label="Jump to a day"
          className="-mx-4 overflow-x-auto px-4 md:hidden"
        >
          <ol className="flex gap-2 pb-1">
            {days.map(({ day, plans }) => (
              <li key={day}>
                <a
                  href={`#template-day-${day}`}
                  className="flex min-h-11 w-[4.75rem] flex-col rounded-2xl border border-border bg-card px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="text-sm font-semibold">Day {day}</span>
                  <span className="text-xs text-muted-foreground">
                    {plans.length
                      ? plural(plans.length, "plan", "plans")
                      : "Free"}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {/* Phones stack the days; wider screens set them side by side to show the trip's shape. */}
      <ol className="space-y-6 md:-mx-1 md:flex md:gap-3 md:space-y-0 md:overflow-x-auto md:px-1 md:pb-2">
        {days.map(({ day, plans }) => (
          <li
            key={day}
            id={`template-day-${day}`}
            className="scroll-mt-4 space-y-2.5 md:min-w-[12.5rem] md:flex-1 md:basis-0"
          >
            <h3 className="flex items-baseline justify-between gap-2 px-1">
              <span className="text-lg font-semibold md:text-base">
                Day {day}
              </span>
              <span className="text-[0.8125rem] font-normal text-muted-foreground">
                {plans.length
                  ? plural(plans.length, "plan", "plans")
                  : "Free day"}
              </span>
            </h3>
            {plans.length === 0 ? (
              <p className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#7bb0a3] p-4 text-center md:min-h-56">
                <SunIcon aria-hidden="true" className="size-5 text-[#4f8a7c]" />
                <span className="text-sm font-semibold">Free day</span>
                <span className="text-xs text-muted-foreground">
                  Nothing planned
                </span>
              </p>
            ) : (
              <ul className="space-y-2.5">
                {plans.map((activity) => (
                  <PlanCard
                    key={activity.ref}
                    activity={activity}
                    content={content}
                    groupSize={template.group_size}
                  />
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function SectionHead({
  id,
  title,
  aside,
}: {
  id: string;
  title: string;
  aside: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-[1.375rem] font-semibold tracking-[-0.015em]">
        {title}
      </h2>
      {aside}
    </div>
  );
}

function Prep({ template }: { template: TripTemplate }) {
  const content = template.content ?? { activities: [], prep: [], costs: [] };
  const activityTitle = new Map(
    content.activities.map((a) => [a.ref, a.title]),
  );
  return (
    <section aria-labelledby="template-prep" className="space-y-3">
      <SectionHead
        id="template-prep"
        title="Prep before you go"
        aside={
          <span className="rounded-full bg-secondary px-2.5 text-[0.8125rem] font-semibold text-primary">
            {content.prep.length}
          </span>
        }
      />
      {content.prep.length === 0 ? (
        <p className="text-sm text-muted-foreground">No prep tasks.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {content.prep.map((task) => {
            const forTitle =
              task.activity_ref === null
                ? undefined
                : activityTitle.get(task.activity_ref);
            return (
              <li key={task.ref} className="flex gap-3 px-4 py-3.5">
                <CircleIcon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-[#7bb0a3]"
                />
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold [overflow-wrap:anywhere]">
                    {task.title}
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {[
                      task.kind === "everyone" ? "Everyone" : "One person",
                      task.day_offset !== null && `Day ${task.day_offset + 1}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {forTitle && (
                    <Chip icon={CalendarDotsIcon} tone="prep">
                      For {forTitle}
                    </Chip>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Costs({ template }: { template: TripTemplate }) {
  const content = template.content ?? { activities: [], prep: [], costs: [] };
  const n = template.group_size;
  const where = (cost: TemplateCost) => {
    const activity = content.activities.find(
      (a) => a.ref === cost.activity_ref,
    );
    if (activity) return `Day ${activity.day} · ${activity.title}`;
    const task = content.prep.find((p) => p.ref === cost.prep_ref);
    return task ? `Prep · ${task.title}` : "";
  };
  return (
    <section aria-labelledby="template-costs" className="space-y-3">
      <SectionHead
        id="template-costs"
        title="Estimated costs"
        aside={
          <span className="text-[0.8125rem] text-muted-foreground">
            Shared costs only
          </span>
        }
      />
      {content.costs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No costs were saved.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {content.costs.map((cost, i) => (
              <li key={i} className="flex gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold [overflow-wrap:anywhere]">
                    {cost.description}
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground [overflow-wrap:anywhere]">
                    {where(cost)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">
                    {costEach(cost, n)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {cost.amount_basis === "group" && n > 1
                      ? `${costEachTotal([cost], 1)} for ${n}`
                      : "per person"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border bg-[var(--trip-sand)] px-4 py-4">
            <span className="min-w-[9rem] flex-1">
              <span className="block font-semibold">About per person</span>
              <span className="block text-[0.8125rem] text-[#6a5344]">
                For a group of {n}
              </span>
            </span>
            <span className="text-right text-xl font-semibold tabular-nums [overflow-wrap:anywhere]">
              {costEachTotal(content.costs, n)}
            </span>
          </p>
        </div>
      )}
    </section>
  );
}

export function TemplateNotFound() {
  return (
    <div className="surface space-y-4 rounded-xl border border-border bg-card p-6">
      <h1 className="page-title text-3xl font-[650] leading-[1.2] tracking-[-0.03em]">
        Template not found
      </h1>
      <p className="text-muted-foreground">This template is unavailable.</p>
      <Button
        className="min-h-11"
        variant="outline"
        render={<Link href="/templates" />}
        nativeButton={false}
      >
        Back to templates
      </Button>
    </div>
  );
}

export function TemplateDetail({ id }: { id: number }) {
  const api = useTemplatesApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const [using, setUsing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const template = useQuery({
    queryKey: templateKey(id),
    queryFn: ({ signal }) => api.get(id, signal),
    retry: false,
  });
  const rename = useMutation({
    mutationFn: (input: TemplateInput) => api.update(id, input),
    onSuccess: async (saved) => {
      queryClient.setQueryData(templateKey(id), saved);
      await queryClient.invalidateQueries({
        queryKey: templatesKey,
        exact: true,
      });
      setRenaming(false);
      toast.success("Template updated.");
    },
  });
  const remove = useMutation({
    mutationFn: () => api.remove(id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: templateKey(id) });
      await queryClient.invalidateQueries({ queryKey: templatesKey });
      toast.success("Template deleted.");
      router.replace("/templates");
    },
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
  const t = template.data;
  const content = t.content ?? { activities: [], prep: [], costs: [] };
  const busyDays = new Set(content.activities.map((a) => a.day)).size;
  const freeDays = t.day_count - busyDays;
  const Visibility =
    t.visibility === "public" ? GlobeHemisphereWestIcon : LockSimpleIcon;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      <Button
        variant="ghost"
        className="-mb-4 -ml-3 min-h-11 text-muted-foreground"
        render={<Link href="/templates" />}
        nativeButton={false}
      >
        <ArrowLeftIcon aria-hidden="true" />
        Back to templates
      </Button>
      <header className="space-y-5 rounded-3xl bg-[var(--trip-sea)] p-5 text-[#3f5a53] md:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between md:gap-10">
          <div className="min-w-0 space-y-2.5">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-semibold">
              <Visibility aria-hidden="true" className="size-3.5" />
              {t.visibility === "public"
                ? "Public template"
                : "Private template · only you can see it"}
            </p>
            <h1 className="page-title text-[clamp(1.75rem,3vw,2.25rem)] font-semibold leading-[1.2] tracking-[-0.03em] text-foreground [overflow-wrap:anywhere]">
              {t.name}
            </h1>
            <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              <Fact icon={MapPinIcon}>
                <span className="font-semibold text-foreground">
                  {t.destination}
                </span>
              </Fact>
              <Fact icon={CalendarDotsIcon}>
                <span className="font-semibold text-foreground">
                  {plural(t.day_count, "day", "days")}
                </span>
                {freeDays > 0 && ` · ${freeDays} free`}
              </Fact>
              <Fact icon={UsersIcon}>
                Planned for{" "}
                <span className="font-semibold text-foreground">
                  {plural(t.group_size, "person", "people")}
                </span>
              </Fact>
            </p>
            {t.description && (
              <p className="whitespace-pre-line [overflow-wrap:anywhere] md:text-base">
                {t.description}
              </p>
            )}
          </div>
          <div className="space-y-2 md:w-[18.75rem] md:shrink-0 md:text-right">
            <div className="flex items-center gap-2 md:justify-end">
              <UseTemplateDialog template={t} open={using} setOpen={setUsing} />
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="size-12 min-h-12 shrink-0 rounded-full bg-card [padding:0]"
                      aria-label="More template actions"
                    />
                  }
                >
                  <DotsThreeIcon aria-hidden="true" className="size-5" />
                </PopoverTrigger>
                <PopoverContent align="end" className="w-48 gap-1 p-1.5">
                  <Button
                    variant="ghost"
                    className="min-h-11 justify-start"
                    onClick={() => {
                      setMenuOpen(false);
                      setRenaming(true);
                    }}
                  >
                    Edit details
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-11 justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirming(true);
                    }}
                  >
                    Delete template
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
            <p className="text-[0.8125rem] leading-[1.4]">
              Pick a first day. You get the days, plans, places and prep tasks;
              people, notes and payments stay out.
            </p>
          </div>
        </div>
        <p className="flex flex-wrap gap-x-6 gap-y-2 rounded-2xl bg-card px-4 py-3.5 text-sm text-muted-foreground md:px-6">
          <span className="flex items-center gap-1.5">
            <CalendarDotsIcon
              aria-hidden="true"
              className="size-4 text-primary"
            />
            <span>
              <span className="font-semibold text-foreground">
                {content.activities.length}
              </span>{" "}
              {content.activities.length === 1 ? "plan" : "plans"}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <ListChecksIcon
              aria-hidden="true"
              className="size-4 text-primary"
            />
            <span>
              <span className="font-semibold text-foreground">
                {content.prep.length}
              </span>{" "}
              {content.prep.length === 1 ? "prep task" : "prep tasks"}
            </span>
          </span>
          {content.costs.length > 0 && (
            <span className="flex min-w-0 items-center gap-1.5">
              <MoneyWavyIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              <span className="[overflow-wrap:anywhere]">
                About{" "}
                <span className="font-semibold text-foreground">
                  {costEachTotal(content.costs, t.group_size)}
                </span>{" "}
                per person
              </span>
            </span>
          )}
        </p>
      </header>
      <TemplateFormDialog
        title="Edit template"
        description="Change its name or description."
        submitLabel="Save changes"
        pendingLabel="Saving…"
        initialValue={{ name: t.name, description: t.description }}
        open={renaming}
        setOpen={setRenaming}
        pending={rename.isPending}
        error={rename.error}
        reset={rename.reset}
        onSubmit={(input) => rename.mutate(input)}
      />
      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!remove.isPending) {
            setConfirming(open);
            remove.reset();
          }
        }}
      >
        <AlertDialogContent tripSheet>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this template?</AlertDialogTitle>
            <AlertDialogDescription>
              Trips you already started from it stay as they are. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {remove.error && (
            <div className="px-6 pb-4">
              <TripError error={remove.error} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (!remove.isPending) remove.mutate();
              }}
            >
              {remove.isPending ? "Deleting…" : "Delete template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Days template={t} />
      <div className="grid gap-8 md:grid-cols-[1.1fr_1fr] md:gap-6">
        <Prep template={t} />
        <Costs template={t} />
      </div>
    </div>
  );
}
