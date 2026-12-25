"use client";

import { CaretRightIcon } from "@phosphor-icons/react";
import { CategoryBadge } from "@/components/features/itinerary/category-badge";
import {
  activityPlace,
  expenseListClass,
  rowAmountClass,
  rowButtonClass,
  RowDate,
  rowDetailClass,
  rowNameClass,
  rowStatusClass,
} from "@/components/features/expenses/expense-list-parts";
import { monthDay } from "@/lib/activity-time";
import type { PersonalRow } from "@/lib/expense-views";
import type { Activity } from "@/lib/itinerary";
import { categoryOf } from "@/lib/expense-views";

type Money = (amount: string | bigint, currency: string) => string;

export const loanStatus = (left: bigint, currency: string, money: Money) =>
  left > 0n
    ? `${money(left, currency)} to get back`
    : left < 0n
      ? "Credit for review"
      : "Paid back";

export function PersonalExpenseList({
  rows,
  activities,
  name,
  money,
  onOpen,
}: {
  rows: PersonalRow[];
  activities: Activity[];
  name: (id: number) => string;
  money: Money;
  onOpen: (row: PersonalRow) => void;
}) {
  return (
    <ol className={expenseListClass} aria-label="Personal expenses">
      {rows.map((row) => {
        const { record } = row;
        const { month, day } = monthDay(row.date);
        const open = row.kind === "loan" && row.left !== 0n;
        const detail =
          row.kind === "loan"
            ? `Lent to ${name(row.record.to_user_id)}`
            : (record.activity_id || record.activity_name) &&
              activityPlace(record, activities);
        return (
          <li
            key={`${row.kind}-${record.id}`}
            className="relative grid grid-cols-[40px_minmax(0,1fr)_fit-content(45%)] items-center gap-x-3 py-3.5 [overflow-wrap:anywhere] md:px-4 md:grid-cols-[36px_40px_minmax(0,1fr)_fit-content(40%)_16px]"
          >
            <button
              type="button"
              data-expense-row={`${row.kind}-${record.id}`}
              className={rowButtonClass}
              aria-haspopup="dialog"
              aria-label={`View ${record.description}`}
              onClick={() => onOpen(row)}
            />
            <RowDate date={row.date} />
            <CategoryBadge
              category={categoryOf(record, activities)}
              iconOnly
              className="pointer-events-none size-10!"
            />
            <span className="pointer-events-none grid min-w-0 gap-0.5">
              <span className={rowNameClass}>{record.description}</span>
              <span className={`max-md:truncate ${rowDetailClass}`}>
                <span className="md:hidden">
                  {month} {day}
                  {detail && " · "}
                </span>
                {detail}
              </span>
            </span>
            <span className="pointer-events-none grid min-w-0 gap-0.5 text-right">
              <span className={rowAmountClass}>
                {money(
                  row.kind === "shared" ? row.share : record.amount_minor,
                  record.currency,
                )}
              </span>
              <span
                className={`${rowStatusClass} ${open ? "text-primary" : "text-muted-foreground"}`}
              >
                {row.kind === "loan"
                  ? loanStatus(row.left, record.currency, money)
                  : row.kind === "shared"
                    ? "Your share"
                    : "Only you"}
              </span>
            </span>
            <CaretRightIcon
              aria-hidden="true"
              className="pointer-events-none hidden size-4 text-muted-foreground md:block"
            />
          </li>
        );
      })}
    </ol>
  );
}
