"use client";

import type { ComponentProps, RefObject } from "react";
import { UserIcon, UsersIcon } from "@phosphor-icons/react";
import { SummaryPanel } from "@/components/features/expenses/summary-panel";
import { Button } from "@/components/ui/button";

export type ExpenseMode = "group" | "personal";

/** Changes everything below it on the trip Expenses page. */
export function ModeSwitch({
  mode,
  onChange,
  onDark = false,
}: {
  mode: ExpenseMode;
  onChange: (mode: ExpenseMode) => void;
  /** Inside the dark totals card: the selected side turns white instead of teal. */
  onDark?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Expenses view"
      className={`flex w-fit gap-1 rounded-full p-0.5 md:p-1 ${onDark ? "bg-white/10" : "bg-muted"}`}
    >
      {(["group", "personal"] as const).map((value) => {
        const Icon = value === "group" ? UsersIcon : UserIcon;
        return (
          <Button
            key={value}
            type="button"
            variant="ghost"
            aria-pressed={mode === value}
            className={`min-h-11 gap-2 px-3 font-semibold md:min-h-9 max-md:text-[13px] max-md:[&_svg]:hidden md:px-4 [&_svg]:size-[18px]! ${
              onDark
                ? "text-(--ocean-text) hover:bg-white/10 hover:text-white focus-visible:ring-white/70 aria-pressed:bg-white aria-pressed:text-(--ocean) aria-pressed:hover:bg-white aria-pressed:hover:text-(--ocean)"
                : "text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            }`}
            onClick={() => onChange(value)}
          >
            <Icon aria-hidden="true" />
            {value === "group" ? "Group" : "Personal"}
          </Button>
        );
      })}
    </div>
  );
}

/** The page heading (for focus and screen readers) and the totals card holding the mode switch. */
export function ExpensesHeading({
  headingRef,
  mode,
  onModeChange,
  label,
  groups = [],
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  mode: ExpenseMode;
  onModeChange: (mode: ExpenseMode) => void;
  label?: string;
  /** Nothing to total yet (loading, or no expenses) leaves the switch on its own. */
  groups?: ComponentProps<typeof SummaryPanel>["groups"];
}) {
  const inPanel = !!label && groups.length > 0;
  const toggle = (
    <ModeSwitch mode={mode} onChange={onModeChange} onDark={inPanel} />
  );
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
      {inPanel ? (
        <SummaryPanel label={label} groups={groups}>
          {toggle}
        </SummaryPanel>
      ) : (
        <div className="flex">{toggle}</div>
      )}
    </>
  );
}
