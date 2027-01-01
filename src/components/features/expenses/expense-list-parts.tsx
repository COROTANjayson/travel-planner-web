"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { prepChipClass } from "@/components/features/prep/prep-select";
import { Button } from "@/components/ui/button";
import {
  listAmountClass,
  listMetaClass,
  listTitleClass,
} from "@/components/shared/list-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { monthDay } from "@/lib/activity-time";

/** A filter chip, filled while selected (aria-pressed), matching the Group/Personal switch. */
export const filterChipClass = `group ${prepChipClass} sm:min-h-11 aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground`;

/** See balances swaps the list for another view, so it is outlined and set apart from the filters. */
export const balancesChipClass = `shrink-0 ${filterChipClass} border-border! bg-card! text-foreground! hover:bg-muted! aria-pressed:border-primary! aria-pressed:bg-primary! aria-pressed:text-primary-foreground! max-md:ml-auto md:ml-2`;

export function ExpenseFilters<F extends string>({
  options,
  value,
  onChange,
  selectedRef,
  counts,
  inactive = false,
}: {
  /** Another view (Balances) replaces the list, so no filter shows as selected. */
  inactive?: boolean;
  options: Record<F, string>;
  /** Optional per-filter counts shown as a badge on each choice. */
  counts?: Partial<Record<F, number>>;
  value: F;
  onChange: (value: F) => void;
  selectedRef?: RefObject<HTMLButtonElement | null>;
}) {
  const mobile = useRef<HTMLButtonElement | null>(null);
  const desktop = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!selectedRef) return;
    const wide = window.matchMedia("(min-width: 768px)");
    const sync = () => {
      selectedRef.current = wide.matches ? desktop.current : mobile.current;
    };
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, [selectedRef, value]);
  return (
    <>
      <div className="min-w-0 md:hidden">
        <Select
          value={value}
          onValueChange={(next) => {
            if (next !== null && Object.hasOwn(options, next))
              onChange(next as F);
          }}
        >
          <SelectTrigger
            ref={mobile}
            aria-label={`Filter expenses: ${options[value]}`}
            className="w-auto max-w-full gap-2 rounded-full border-border bg-card px-4 text-sm"
          >
            <SelectValue className="font-semibold text-foreground">
              {options[value]}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            {(Object.keys(options) as F[]).map((option) => (
              <SelectItem
                key={option}
                value={option}
                className="min-h-11 px-3 text-base"
              >
                {options[option]}
                <FilterCount n={counts?.[option]} className="bg-muted" />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <nav
        aria-label="Filter expenses"
        className="hidden flex-wrap gap-1.5 md:flex"
      >
        {(Object.keys(options) as F[]).map((option) => (
          <Button
            key={option}
            ref={option === value ? desktop : undefined}
            type="button"
            variant="ghost"
            className={filterChipClass}
            aria-pressed={!inactive && option === value}
            onClick={() => onChange(option)}
          >
            {options[option]}
            <FilterCount
              n={counts?.[option]}
              className="bg-card group-aria-pressed:bg-primary-foreground group-aria-pressed:text-primary"
            />
          </Button>
        ))}
      </nav>
    </>
  );
}

const FilterCount = ({ n, className }: { n?: number; className: string }) =>
  n ? (
    <span
      className={`ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs leading-5 font-semibold text-foreground tabular-nums ${className}`}
    >
      {n}
    </span>
  ) : null;

/** Nothing recorded yet, or nothing in the selected filter. */
export function ExpenseEmpty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-3 rounded-[16px] border bg-card px-5 py-8 text-center">
      <p className="text-base leading-[22px] font-semibold">{title}</p>
      <p className="max-w-[280px] text-sm leading-5 text-muted-foreground">
        {detail}
      </p>
      {action}
    </div>
  );
}

export function ExpenseListLoading({ label }: { label: string }) {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">{label}</span>
      <div className="h-24 animate-pulse rounded-[16px] bg-muted motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-[16px] bg-muted motion-reduce:animate-none" />
    </div>
  );
}

/** Rows sit straight on the page at every width, lined up with its padding. */
export const expenseListClass = "[&>li+li]:border-t";

/** One row's two sizes: 15px for the name and amount, 13px for everything else. */
export const rowNameClass = `line-clamp-2 ${listTitleClass}`;
export const rowAmountClass = listAmountClass;
export const rowDetailClass = listMetaClass;
export const rowStatusClass = "text-[13px] leading-5 font-medium tabular-nums";

/** Covers the row so the whole row opens its details; other controls sit above it. */
export const rowButtonClass =
  "absolute -inset-x-2 inset-y-0 cursor-pointer rounded-xl outline-none hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:scroll-mt-[calc(var(--app-top)+12px)] max-md:scroll-mb-[calc(var(--app-bottom)+12px)]";

/** Rows under one "Nov 13" band per date; `rows` arrive sorted by date. */
export function ExpenseDateList<R>({
  label,
  rows,
  date,
  children,
}: {
  label: string;
  rows: R[];
  date: (row: R) => string;
  children: (row: R) => ReactNode;
}) {
  const days: [string, R[]][] = [];
  for (const row of rows) {
    const last = days.at(-1);
    if (last?.[0] === date(row)) last[1].push(row);
    else days.push([date(row), [row]]);
  }
  return (
    <ol className="grid gap-2" aria-label={label}>
      {days.map(([on, items]) => {
        const { month, day } = monthDay(on);
        return (
          <li key={on}>
            <h3 className="pt-1 text-[13px] leading-5 font-medium text-muted-foreground">
              <time dateTime={on}>
                {month} {day}
              </time>
            </h3>
            <ol className={expenseListClass}>{items.map(children)}</ol>
          </li>
        );
      })}
    </ol>
  );
}

/** Two labelled amounts in a drawer; a very large one takes its own line. */
export function DetailTotals({
  items,
  footer,
}: {
  items: [string, string][];
  /** A one-line note under the totals, such as the booking status. */
  footer?: ReactNode;
}) {
  return (
    <div className="rounded-[16px] bg-secondary p-4">
      <dl className="flex flex-wrap gap-4">
        {items.map(([label, value]) => (
          <div key={label} className="max-w-full flex-[1_1_calc(50%-0.5rem)]">
            <dt className="text-sm leading-[22px] text-muted-foreground">
              {label}
            </dt>
            <dd className="mt-1 text-[22px] leading-[30px] font-semibold tabular-nums [overflow-wrap:break-word]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {footer && (
        <div className="mt-4 border-t border-foreground/10 pt-3">{footer}</div>
      )}
    </div>
  );
}

/** The activity's current title, its last title once removed, or no activity. */
export const activityPlace = (
  record: { activity_id?: number; activity_name?: string },
  activities: { id: number; title: string }[],
) =>
  record.activity_id
    ? (activities.find((a) => a.id === record.activity_id)?.title ??
      record.activity_name ??
      "Activity")
    : record.activity_name
      ? `${record.activity_name} (removed)`
      : "No activity";
