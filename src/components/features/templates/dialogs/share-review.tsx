"use client";

import type { ReactNode } from "react";
import { CheckIcon } from "@phosphor-icons/react";
import { TripError } from "@/components/shared/trip-states";
import { Skeleton } from "@/components/ui/skeleton";
import { costEach } from "@/lib/money";
import {
  reviewState,
  toggleLeftOut,
  type ReviewItem,
  type TemplateActivity,
  type TemplateContent,
  type TemplateExclude,
  type TemplatePreview,
} from "@/lib/templates";
import { cn } from "@/lib/utils";

/** "Check what people will see": every item the template would keep, to untick. */
export function ShareReview({
  preview,
  error,
  exclude,
  setExclude,
}: {
  preview: TemplatePreview | undefined;
  error: Error | null;
  exclude: TemplateExclude;
  setExclude: (exclude: TemplateExclude) => void;
}) {
  if (error) return <TripError error={error} />;
  if (!preview)
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading the plan…</span>
        {[0, 1, 2, 3].map((k) => (
          <Skeleton key={k} className="h-6 w-full" />
        ))}
      </div>
    );
  const { content, group_size } = preview;
  const days = new Map<number, TemplateActivity[]>();
  for (const plan of [...content.activities].sort(
    (a, b) => a.day - b.day || a.start_time.localeCompare(b.start_time),
  ))
    days.set(plan.day, [...(days.get(plan.day) ?? []), plan]);
  const row = (
    item: ReviewItem,
    label: string,
    aside?: string,
    nested = false,
  ) => (
    <Row
      key={`${item.kind}-${item.id}-${"text" in item ? item.text : ""}`}
      item={item}
      content={content}
      exclude={exclude}
      setExclude={setExclude}
      label={label}
      aside={aside}
      nested={nested}
    />
  );
  return (
    <div className="space-y-7">
      {[...days].map(([day, plans]) => (
        <Group key={day} title={`Day ${day}`}>
          {plans.map((plan) => [
            row(
              { kind: "activity", id: plan.id! },
              plan.title,
              plan.start_time,
            ),
            ...[...new Set(plan.checklist)].map((text) =>
              row({ kind: "check", id: plan.id!, text }, text, undefined, true),
            ),
          ])}
        </Group>
      ))}
      {content.prep.length > 0 && (
        <Group title="Before you go">
          {content.prep.map((task) =>
            row({ kind: "prep", id: task.id! }, task.title),
          )}
        </Group>
      )}
      {content.costs.length > 0 && (
        <Group title="Costs, per person">
          {content.costs.map((cost) =>
            row(
              { kind: "cost", id: cost.id! },
              cost.description,
              costEach(cost, group_size),
            ),
          )}
        </Group>
      )}
      {!content.activities.length &&
        !content.prep.length &&
        !content.costs.length && (
          <p className="text-muted-foreground">
            This trip has no plans to share yet.
          </p>
        )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[17px] leading-6 font-semibold">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Row({
  item,
  content,
  exclude,
  setExclude,
  label,
  aside,
  nested,
}: {
  item: ReviewItem;
  content: TemplateContent;
  exclude: TemplateExclude;
  setExclude: (exclude: TemplateExclude) => void;
  label: string;
  aside?: string;
  nested: boolean;
}) {
  const { kept, byParent } = reviewState(exclude, content, item);
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3.5 py-2.5 has-disabled:cursor-default",
        nested && "pl-[38px]",
      )}
    >
      <span className="grid size-6 shrink-0 place-items-center *:col-start-1 *:row-start-1">
        <input
          type="checkbox"
          className="peer size-6 cursor-pointer appearance-none rounded-[6px] border-[1.5px] border-muted-foreground bg-card checked:border-primary checked:bg-primary forced-colors:checked:border-[Highlight] forced-colors:checked:bg-[Highlight] forced-colors:checked:forced-color-adjust-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50"
          checked={kept}
          disabled={byParent}
          onChange={() => setExclude(toggleLeftOut(exclude, item))}
        />
        <CheckIcon
          aria-hidden="true"
          weight="bold"
          className="pointer-events-none size-4 text-primary-foreground opacity-0 peer-checked:opacity-100 forced-colors:text-[HighlightText] forced-colors:forced-color-adjust-none"
        />
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 text-base leading-6 break-words",
          !kept && "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <span className="shrink-0 text-[15px] leading-[22px] text-muted-foreground tabular-nums">
        {kept ? aside : "Left out"}
      </span>
    </label>
  );
}
