"use client";

import {
  CaretRightIcon,
  PencilSimpleIcon,
  ReceiptIcon,
  TrashIcon,
} from "@phosphor-icons/react";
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
import { OptionsMenu } from "@/components/shared/options-menu";
import { monthDay } from "@/lib/activity-time";
import type { GroupRow } from "@/lib/expense-views";
import type { Expense } from "@/lib/expenses";
import type { Activity } from "@/lib/itinerary";
import { categoryOf } from "@/lib/expense-views";

type Money = (amount: string | bigint, currency: string) => string;

export const peopleCount = (n: number) =>
  `${n} ${n === 1 ? "person" : "people"}`;

/** Your own state on the expense first, then the group's. */
export function rowStatus(row: GroupRow, money: Money) {
  const code = row.expense.currency;
  if (row.owe > 0n)
    return { label: "You pay", amount: money(row.owe, code), tone: "owe" };
  if (row.owed > 0n)
    return {
      label: row.owed > row.credit ? "You get back" : "Credit for review",
      amount: money(row.owed, code),
      tone: "owed",
    };
  if (row.needsPayment) return { label: "Needs payment", tone: "payment" };
  return { label: row.settled ? "Settled" : "Credit for review", tone: "done" };
}

/** Counts money, like the bar beside it. */
export function progressText(row: GroupRow, money: Money) {
  if (row.settled) return "All paid";
  if (row.noPayer) return "No payer yet";
  return `${money(row.paid, row.expense.currency)} paid${row.covered ? " back" : ""}`;
}

const tones: Record<string, string> = {
  owe: "text-destructive",
  owed: "text-primary",
  payment: "text-[#625333]",
  done: "text-muted-foreground",
};

export function GroupExpenseList({
  rows,
  activities,
  name,
  money,
  isEditor,
  disabled,
  onOpen,
  onPay,
  onEdit,
  onDelete,
}: {
  rows: GroupRow[];
  activities: Activity[];
  name: (id: number) => string;
  money: Money;
  isEditor: boolean;
  disabled: boolean;
  onOpen: (expense: Expense) => void;
  onPay: (expense: Expense) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}) {
  return (
    <ol className={expenseListClass} aria-label="Group expenses">
      {rows.map((row) => {
        const e = row.expense;
        const { month, day } = monthDay(e.incurred_on);
        const status = rowStatus(row, money);
        const estimate = e.estimate && "Estimate";
        const place =
          (e.activity_id || e.activity_name) && activityPlace(e, activities);
        // Phones keep to the date and place; the details view has the rest.
        const short = [`${month} ${day}`, estimate, place];
        const full = [
          estimate,
          place,
          (e.prep_task_id || e.prep_task_name) && "From Prep",
          row.payers.length === 1
            ? `Paid by ${name(row.payers[0])}`
            : row.payers.length
              ? `Paid by ${peopleCount(row.payers.length)}`
              : e.planned_coverer_user_id &&
                `${name(e.planned_coverer_user_id)} will pay first`,
          peopleCount(row.people),
        ];
        return (
          <li
            key={e.id}
            className="relative grid grid-cols-[40px_minmax(0,1fr)_fit-content(45%)] items-center gap-x-3 py-3.5 [overflow-wrap:anywhere] md:pr-2 md:pl-4 md:grid-cols-[36px_40px_minmax(0,1fr)_120px_152px_44px]"
          >
            <button
              type="button"
              data-expense-row={`group-${e.id}`}
              className={rowButtonClass}
              aria-haspopup="dialog"
              aria-label={`View ${e.description}`}
              onClick={() => onOpen(e)}
            />
            <RowDate date={e.incurred_on} />
            <CategoryBadge
              category={categoryOf(e, activities)}
              iconOnly
              className="pointer-events-none size-10!"
            />
            <span className="pointer-events-none grid min-w-0 gap-0.5">
              <span className={rowNameClass}>{e.description}</span>
              <span className={`truncate md:hidden ${rowDetailClass}`}>
                {short.filter(Boolean).join(" · ")}
              </span>
              <span className={`max-md:hidden ${rowDetailClass}`}>
                {full.filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="pointer-events-none grid min-w-0 gap-1.5 text-xs leading-4 text-muted-foreground tabular-nums max-md:hidden">
              <span
                aria-hidden="true"
                className="h-1 overflow-hidden rounded-full bg-muted"
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{
                    width: `${Number((row.paid * 100n) / row.total)}%`,
                    minWidth: row.paid > 0n ? 2 : 0,
                  }}
                />
              </span>
              {progressText(row, money)}
            </span>
            <span className="pointer-events-none grid min-w-0 gap-0.5 text-right">
              <span className={rowAmountClass}>
                {money(row.total, e.currency)}
              </span>
              <span
                data-tone={status.tone}
                className={`${rowStatusClass} ${tones[status.tone]}`}
              >
                {status.label}
                {status.amount && ` ${status.amount}`}
              </span>
            </span>
            {/* Mobile opens the details view, which holds the same actions. */}
            <span className="relative grid size-11 place-items-center text-muted-foreground not-has-[button]:pointer-events-none max-md:hidden">
              {isEditor ? (
                <OptionsMenu
                  name={e.description}
                  description={`${money(row.total, e.currency)} · ${row.paidPeople} of ${row.people} paid`}
                  disabled={disabled}
                  items={[
                    {
                      label: "Record a payment",
                      icon: <ReceiptIcon aria-hidden="true" />,
                      onClick: () => onPay(e),
                    },
                    {
                      label: "Edit expense",
                      icon: <PencilSimpleIcon aria-hidden="true" />,
                      onClick: () => onEdit(e),
                    },
                    {
                      label: "Delete",
                      icon: <TrashIcon aria-hidden="true" />,
                      destructive: true,
                      onClick: () => onDelete(e),
                    },
                  ]}
                />
              ) : (
                <CaretRightIcon aria-hidden="true" className="size-4" />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
