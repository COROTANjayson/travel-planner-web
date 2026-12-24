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
  RowDate,
  rowButtonClass,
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
    return { label: "You owe", amount: money(row.owe, code), tone: "owe" };
  if (row.owed > 0n)
    return {
      label: row.owed > row.credit ? "Owed to you" : "Credit for review",
      amount: money(row.owed, code),
      tone: "owed",
    };
  if (row.needsPayment) return { label: "Needs payment", tone: "payment" };
  return { label: row.settled ? "Settled" : "Credit for review", tone: "done" };
}

export function progressText(row: GroupRow, money: Money) {
  const code = row.expense.currency;
  const people = `${row.paidPeople} of ${peopleCount(row.people)}`;
  if (row.settled) return `All paid · ${people}`;
  const mark = row.expense.estimate ? "Estimate · " : "";
  return `${mark}${money(row.paid, code)} of ${money(row.total, code)} paid${row.covered ? " back" : ""} · ${row.noPayer ? "no payer yet" : people}`;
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
        // Mobile keeps the compact Personal-row layout; desktop adds who paid and how many.
        const extra = [
          e.prep_task_id || e.prep_task_name ? "From Prep" : "",
          row.payers.length === 1
            ? `Paid by ${name(row.payers[0])}`
            : row.payers.length
              ? `Paid by ${peopleCount(row.payers.length)}`
              : e.planned_coverer_user_id
                ? `${name(e.planned_coverer_user_id)} will pay first`
                : "",
          peopleCount(row.people),
        ]
          .filter(Boolean)
          .map((part) => ` · ${part}`)
          .join("");
        return (
          <li
            key={e.id}
            className="relative grid grid-cols-[40px_minmax(0,1fr)_fit-content(50%)] items-center gap-x-3 gap-y-1 px-3.5 py-3 [grid-template-areas:'icon_title_total'_'icon_detail_status'_'icon_progress_progress'] [overflow-wrap:anywhere] md:grid-cols-[36px_40px_minmax(0,1fr)_fit-content(40%)_44px] md:py-3.5 md:pr-2 md:pl-4 md:[grid-template-areas:'date_icon_title_total_action'_'date_icon_detail_share_action'_'date_icon_progress_status_action']"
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
              className="pointer-events-none size-10! self-start [grid-area:icon] md:self-center"
            />
            <span className="pointer-events-none text-[15px] leading-5 font-semibold [grid-area:title] md:text-base md:leading-[22px]">
              {e.description}
            </span>
            <span className="pointer-events-none text-[13px] leading-5 text-muted-foreground [grid-area:detail]">
              <span className="md:hidden">{`${month} ${day} · `}</span>
              {activityPlace(e, activities)}
              <span className="max-md:hidden">{extra}</span>
            </span>
            <span className="pointer-events-none flex min-w-0 items-center gap-2 text-xs leading-4 text-muted-foreground [grid-area:progress]">
              <span
                aria-hidden="true"
                className="h-1 w-full max-w-[120px] shrink-0 overflow-hidden rounded-full bg-muted max-md:w-16"
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{
                    width: `${Number((row.paid * 100n) / row.total)}%`,
                    minWidth: row.paid > 0n ? 2 : 0,
                  }}
                />
              </span>
              <span className="min-w-0 max-md:hidden">
                {progressText(row, money)}
              </span>
              {/* Counts money, like the bar beside it. */}
              <span className="min-w-0 md:hidden">
                {e.estimate && "Estimate · "}
                {row.settled
                  ? "All paid"
                  : row.noPayer
                    ? "No payer yet"
                    : `${money(row.paid, e.currency)} paid${row.covered ? " back" : ""}`}
              </span>
            </span>
            <span className="pointer-events-none min-w-0 text-right text-[15px] leading-5 font-semibold tabular-nums [grid-area:total] md:text-base md:leading-[22px]">
              {money(row.total, e.currency)}
            </span>
            <span className="pointer-events-none hidden min-w-0 text-right text-xs leading-4 text-muted-foreground tabular-nums [grid-area:share] md:block">
              Your share {money(row.share, e.currency)}
            </span>
            <span
              data-tone={status.tone}
              className={`pointer-events-none min-w-0 text-right text-xs leading-5 font-semibold tabular-nums [grid-area:status] ${tones[status.tone]}`}
            >
              {status.label}
              {status.amount && ` ${status.amount}`}
            </span>
            {/* Mobile opens the details view, which holds the same actions. */}
            <span className="relative grid size-11 place-items-center text-muted-foreground [grid-area:action] not-has-[button]:pointer-events-none max-md:hidden">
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
