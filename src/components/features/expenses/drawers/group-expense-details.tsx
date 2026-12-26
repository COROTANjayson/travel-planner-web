"use client";

import Link from "next/link";
import { CaretRightIcon } from "@phosphor-icons/react";
import {
  rowDetail,
  rowTitle,
  cardRowClass,
} from "@/components/features/expenses/card-row";
import {
  activityPlace,
  DetailTotals,
} from "@/components/features/expenses/expense-list-parts";
import {
  ExpensePaymentWorkspace,
  type Context,
  type Screen,
} from "@/components/features/expenses/drawers/payment-workspace/expense-payment-workspace";
import { paidOnLabel } from "@/components/features/expenses/drawers/payment-workspace/payment-history";
import { CategoryBadge } from "@/components/features/itinerary/category-badge";
import { Button } from "@/components/ui/button";
import { TripDialog } from "@/components/shared/trip-dialog";
import { expenseModalProps } from "@/components/shared/trip-dialog-variants";
import { dateLabel } from "@/lib/activity-time";
import type { Activity } from "@/lib/itinerary";
import { categoryOf } from "@/lib/expense-views";

export function GroupExpenseDetails({
  activities,
  name,
  money,
  isEditor,
  pending,
  initialScreen,
  onEdit,
  onDelete,
  ...props
}: Context & {
  activities: Activity[];
  name: (id: number) => string;
  money: (amount: string | bigint, currency: string) => string;
  isEditor: boolean;
  pending: boolean;
  initialScreen?: Screen;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { cost, trip, current } = props;
  const me = current?.user_id ?? 0;
  const amount = (value: string | bigint) => money(value, cost.currency);
  const share = cost.shares.find((s) => s.user_id === me)?.amount_minor ?? "0";
  const who = (id: number) => (id === me ? "You" : name(id));
  const to = (id: number) => (id === me ? "you" : name(id));
  return (
    <ExpensePaymentWorkspace
      {...props}
      backLabel="Back to expenses"
      details={{
        initialScreen,
        badge: <CategoryBadge category={categoryOf(cost, activities)} />,
        description: `${activityPlace(cost, activities)} · Cost date: ${dateLabel(cost.incurred_on)}`,
        intro: (booking) => (
          <>
            <DetailTotals
              items={[
                ["Total", amount(cost.amount_minor)],
                ["Your share", amount(share)],
              ]}
              footer={booking}
            />
            {cost.prep_task_id ? (
              <div className="overflow-hidden rounded-[16px] border bg-card">
                <Button
                  variant="ghost"
                  className={cardRowClass}
                  nativeButton={false}
                  render={
                    <Link
                      href={`/trips/${trip.id}/prep?task=${cost.prep_task_id}`}
                    />
                  }
                >
                  <span className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
                    <span className={rowTitle}>{cost.prep_task_name}</span>
                    <span className={rowDetail}>Prep task</span>
                  </span>
                  <CaretRightIcon
                    aria-hidden="true"
                    className="text-muted-foreground"
                  />
                </Button>
              </div>
            ) : cost.prep_task_name ? (
              <p className="text-sm leading-5 text-muted-foreground [overflow-wrap:anywhere]">
                From a deleted Prep task: {cost.prep_task_name}
              </p>
            ) : null}
          </>
        ),
        after: (status) => {
          const records = [
            ...status.payments.map((p) => ({
              key: `payment-${p.id}`,
              title: `${who(p.payer_user_id)} paid the booking`,
              date: p.paid_on,
              amount: p.amount_minor,
            })),
            ...status.receipts.map((r) => ({
              key: `receipt-${r.id}`,
              title: `${who(r.from_user_id)} paid ${to(r.to_user_id)}`,
              date: r.paid_on,
              amount: r.amount_minor,
            })),
          ].sort((a, b) => b.date.localeCompare(a.date));
          // History lives in its own modal so the drawer stays short.
          if (!records.length) return null;
          return (
            <TripDialog
              {...expenseModalProps}
              title="Payment history"
              description={cost.description}
              trigger={
                <Button
                  variant="link"
                  size="sm"
                  className="justify-self-start px-0 text-muted-foreground hover:text-foreground"
                >
                  View payment history ({records.length})
                </Button>
              }
            >
              <ul className="divide-y overflow-hidden rounded-[16px] border bg-card">
                {records.map((r) => (
                  <li
                    key={r.key}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 [overflow-wrap:anywhere] sm:p-4"
                  >
                    <span className="grid min-w-0 gap-0.5">
                      <span className={rowTitle}>{r.title}</span>
                      <span className={rowDetail}>{paidOnLabel(r.date)}</span>
                    </span>
                    <span
                      className={`max-w-[50%] text-right tabular-nums ${rowTitle}`}
                    >
                      {amount(r.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </TripDialog>
          );
        },
        footer: isEditor ? (
          <div className="grid grid-cols-[1fr_auto] items-center gap-3 md:flex [&_[data-slot=button]]:justify-center!">
            <Button
              variant="link"
              className="text-destructive max-md:order-3 md:mr-auto"
              disabled={pending}
              onClick={onDelete}
            >
              Delete
            </Button>
            <Button
              variant="outline"
              className="max-md:order-2"
              disabled={pending}
              onClick={onEdit}
            >
              Edit expense
            </Button>
          </div>
        ) : (
          <p className="text-sm leading-5 text-muted-foreground [overflow-wrap:anywhere]">
            Created by {to(cost.created_by_user_id)}
          </p>
        ),
      }}
    />
  );
}
