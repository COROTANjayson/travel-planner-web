"use client";

import {
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { SummaryPanel } from "@/components/features/expenses/summary-panel";
import { Button } from "@/components/ui/button";

export type ExpenseMode = "group" | "personal" | "fund";

const modes: Record<ExpenseMode, { name: string; hint: string }> = {
  group: {
    name: "Group",
    hint: "Costs the group shares, and what still needs payment.",
  },
  personal: {
    name: "Personal",
    hint: "Your share of group costs, what you paid for yourself, and money you lent.",
  },
  fund: {
    name: "Trip fund",
    hint: "Money members gave ahead. Paying a vendor takes each share from here.",
  },
};

/** One line under each section's name, such as "₱8,800 to pay". */
export type ModeFigures = Partial<Record<ExpenseMode, string>>;

/** What every section's heading needs from the page. */
export interface HeadingProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  onModeChange: (mode: ExpenseMode) => void;
  /** The page title, with the trip name and dates. */
  title?: ReactNode;
  figures?: ModeFigures;
}

/** The page's sections: three buttons beside the totals, or a row of names under them on phones. */
export function ModeSwitch({
  mode,
  onChange,
  figures,
}: {
  mode: ExpenseMode;
  onChange: (mode: ExpenseMode) => void;
  figures: ModeFigures;
}) {
  return (
    <div
      role="group"
      aria-label="Expenses view"
      className="flex gap-2 md:w-[200px] md:shrink-0 md:flex-col"
    >
      {(Object.keys(modes) as ExpenseMode[]).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          aria-labelledby={`expenses-view-${value}`}
          aria-describedby={
            figures[value] ? `expenses-figure-${value}` : undefined
          }
          className="grid min-h-11 min-w-0 flex-1 cursor-pointer content-center gap-0.5 rounded-xl border bg-card px-2 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-(--ocean) aria-pressed:bg-(--ocean) aria-pressed:text-white md:min-h-16 md:rounded-[16px] md:border-transparent md:bg-secondary md:px-5 md:py-2 md:text-left md:hover:bg-secondary/80 md:aria-pressed:border-transparent md:aria-pressed:bg-primary md:aria-pressed:text-primary-foreground"
          onClick={() => onChange(value)}
        >
          <span
            id={`expenses-view-${value}`}
            className="text-sm leading-5 font-medium md:text-[15px] md:font-semibold"
          >
            {modes[value].name}
          </span>
          {figures[value] && (
            <span
              id={`expenses-figure-${value}`}
              className={`text-[13px] leading-5 tabular-nums [overflow-wrap:anywhere] max-md:hidden ${mode === value ? "" : "text-muted-foreground"}`}
            >
              {figures[value]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

const hintKey = (mode: ExpenseMode) => `expenses-hint-${mode}`;

/** What a section is for, until "Got it". Remembered in this browser only. */
function ModeHint({ mode }: { mode: ExpenseMode }) {
  const [seen, setSeen] = useState(() => {
    try {
      return !!localStorage.getItem(hintKey(mode));
    } catch {
      return false;
    }
  });
  if (seen) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-muted py-2 pr-2 pl-4 text-sm leading-5">
      <p className="text-xs leading-5 font-semibold md:text-[13px]">
        {modes[mode].hint}
      </p>
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={() => {
          setSeen(true);
          try {
            localStorage.setItem(hintKey(mode), "1");
          } catch {
            // Storage can be blocked; the hint then returns on the next visit.
          }
        }}
      >
        Got it
      </Button>
    </div>
  );
}

/** The page heading and its add buttons, the totals card and the section switch. */
export function ExpensesHeading({
  headingRef,
  mode,
  onModeChange,
  title,
  figures = {},
  actions,
  label,
  groups = [],
}: HeadingProps & {
  mode: ExpenseMode;
  /** Add buttons, from md up; phones have the floating pill. */
  actions?: ReactNode;
  label?: string;
  /** Empty while loading or after a failure: the card then holds its place. */
  groups?: ComponentProps<typeof SummaryPanel>["groups"];
}) {
  return (
    <>
      <h2
        id="trip-expenses-heading"
        ref={headingRef}
        tabIndex={-1}
        className="sr-only"
      >
        Expenses
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">{title}</div>
        {actions && (
          <div className="flex flex-wrap items-center gap-3 max-md:hidden">
            {actions}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 max-md:mb-3 md:flex-row">
        {label && groups.length > 0 ? (
          <SummaryPanel label={label} groups={groups} />
        ) : (
          <div
            aria-hidden="true"
            className="min-h-32 flex-1 rounded-[20px] bg-(--ocean) max-md:flex-none"
          />
        )}
        <ModeSwitch mode={mode} onChange={onModeChange} figures={figures} />
      </div>
      <ModeHint key={mode} mode={mode} />
    </>
  );
}
