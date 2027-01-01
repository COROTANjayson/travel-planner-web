"use client";

import { useState } from "react";
import { CaretRightIcon } from "@phosphor-icons/react";
import { rowDetail, rowTitle } from "@/components/features/expenses/card-row";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { monthDay } from "@/lib/activity-time";
import type { Expense } from "@/lib/expenses";

const listClass =
  "divide-y sm:overflow-hidden sm:rounded-[16px] sm:border sm:bg-card";
const checkRowClass =
  "flex min-h-12 cursor-pointer items-center gap-3 py-3 [overflow-wrap:anywhere] sm:px-4";

/** Which expenses money is set aside for; none ticked means any group expense. */
export function FundUseStep({
  options,
  selected,
  onChange,
  money,
}: {
  /** The member's share of each expense, still to pay. */
  options: { expense: Expense; share: bigint }[];
  selected: number[];
  onChange: (ids: number[]) => void;
  money: (amount: bigint) => string;
}) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const shown = options.filter((o) =>
    o.expense.description.toLowerCase().includes(term),
  );
  const days = [...new Set(shown.map((o) => o.expense.incurred_on))]
    .sort()
    .reverse();
  // Days start open when they hold a tick, or the newest one when nothing is ticked.
  const [initial] = useState(
    () =>
      new Set(
        options
          .filter((o) => selected.includes(o.expense.id))
          .map((o) => o.expense.incurred_on)
          .concat(selected.length ? [] : days.slice(0, 1)),
      ),
  );
  const unpaid = options.filter((o) => o.share > 0n).length;
  const all = shown.map((o) => o.expense.id);
  const allSelected =
    all.length > 0 && all.every((id) => selected.includes(id));
  return (
    <div className="grid gap-4">
      <div className={listClass}>
        <label className={checkRowClass}>
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={!selected.length}
            // Ticking an expense below is what turns this off.
            onChange={() => onChange([])}
          />
          <span className={rowTitle}>Any group expense</span>
        </label>
      </div>
      {options.length > 0 ? (
        <div className="grid gap-2">
          <SearchField
            aria-label="Search expenses"
            placeholder="Search expenses"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p className={rowDetail}>{unpaid} not paid yet</p>
            {all.length > 0 && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() =>
                  onChange(
                    allSelected
                      ? selected.filter((id) => !all.includes(id))
                      : [...new Set([...selected, ...all])],
                  )
                }
              >
                {allSelected ? "Clear all" : "Select all"}
              </Button>
            )}
          </div>
          {days.map((day) => {
            const rows = shown.filter((o) => o.expense.incurred_on === day);
            const on = monthDay(day);
            const ticked = rows.filter((o) =>
              selected.includes(o.expense.id),
            ).length;
            return (
              <details
                // Searching opens every day; leaving it goes back to the first view.
                key={`${day}-${!!term}`}
                open={!!term || initial.has(day)}
                className="group/day"
              >
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                  <CaretRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground group-open/day:rotate-90"
                  />
                  <span className={rowTitle}>
                    {on.month} {on.day}
                  </span>
                  <span className={rowDetail}>
                    {rows.length} {rows.length === 1 ? "expense" : "expenses"}
                    {ticked > 0 && ` · ${ticked} selected`}
                  </span>
                </summary>
                <div className={`${listClass} sm:mb-2`}>
                  {rows.map(({ expense, share }) => (
                    <label key={expense.id} className={checkRowClass}>
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-primary"
                        checked={selected.includes(expense.id)}
                        onChange={(event) =>
                          onChange(
                            event.target.checked
                              ? [...selected, expense.id]
                              : selected.filter((id) => id !== expense.id),
                          )
                        }
                      />
                      <span className="min-w-0 flex-1 text-[15px] leading-5">
                        {expense.description}
                      </span>
                      <span className="shrink-0 text-sm leading-5 text-muted-foreground tabular-nums">
                        {share > 0n ? money(share) : "Paid"}
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            );
          })}
          {!days.length && (
            <p className={rowDetail}>
              No expense name matches “{search.trim()}”.
            </p>
          )}
        </div>
      ) : (
        <p className={rowDetail}>This member has no unpaid group expenses.</p>
      )}
    </div>
  );
}
