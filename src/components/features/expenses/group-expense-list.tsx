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
  ExpenseDateList,
  rowAmountClass,
  rowButtonClass,
  rowDetailClass,
  rowNameClass,
  rowStatusClass,
} from "@/components/features/expenses/expense-list-parts";
import { OptionsMenu } from "@/components/shared/options-menu";
import type { GroupRow } from "@/lib/expense-views";
import type { Expense } from "@/lib/expenses";
import type { Activity } from "@/lib/itinerary";
import { categoryOf } from "@/lib/expense-views";

type Money = (amount: string | bigint, currency: string) => string;

export const peopleCount = (n: number) =>
  `${n} ${n === 1 ? "person" : "people"}`;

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
    <ExpenseDateList
      label="Group expenses"
      rows={rows}
      date={(row) => row.expense.incurred_on}
    >
      {(row) => {
        const e = row.expense;
        // What the group still has to pay on it, as the Balance above counts it.
        const left = row.needsPayment ? row.total - row.paid : 0n;
        const estimate = e.estimate && "Estimate";
        const place =
          (e.activity_id || e.activity_name) && activityPlace(e, activities);
        // Phones keep to the place; the details view has the rest.
        const short = [estimate, place];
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
            className="relative grid grid-cols-[40px_minmax(0,1fr)_fit-content(45%)] items-center gap-x-3 py-3.5 [overflow-wrap:anywhere] md:grid-cols-[40px_minmax(0,1fr)_fit-content(40%)_44px]"
          >
            <button
              type="button"
              data-expense-row={`group-${e.id}`}
              className={rowButtonClass}
              aria-haspopup="dialog"
              aria-label={`View ${e.description}`}
              onClick={() => onOpen(e)}
            />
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
            <span className="pointer-events-none grid min-w-0 gap-0.5 text-right">
              <span className={rowAmountClass}>
                {money(left > 0n ? left : row.total, e.currency)}
              </span>
              <span className={`${rowStatusClass} text-muted-foreground`}>
                {left > 0n
                  ? `Total ${money(row.total, e.currency)}`
                  : row.settled
                    ? "Settled"
                    : "Credit for review"}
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
      }}
    </ExpenseDateList>
  );
}
