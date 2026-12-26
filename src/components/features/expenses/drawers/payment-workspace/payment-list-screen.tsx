"use client";

import { CaretRightIcon, CheckIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { Screen } from "@/components/features/expenses/drawers/payment-workspace/expense-payment-workspace";
import type {
  Expense,
  MemberPaymentStatus,
  PaymentStatus,
} from "@/lib/expenses";

// Mobile puts the name above its amounts; wider screens keep aligned columns.
const columns = "sm:grid sm:items-center sm:gap-3";
const plainColumns = "sm:grid-cols-[minmax(0,1fr)_repeat(3,72px)_14px]";
const actionColumns = "sm:grid-cols-[minmax(0,1fr)_repeat(3,72px)_76px]";

const isPaid = (row: MemberPaymentStatus) =>
  BigInt(row.remaining_minor) === 0n && BigInt(row.credit_minor) === 0n;

export function PaymentListScreen({
  data,
  cost,
  money,
  name,
  canReserve,
  setScreen,
  payable,
  heading,
  showBooking = true,
}: {
  data: PaymentStatus;
  cost: Expense;
  money: (value: string) => string;
  name: (id: number) => string;
  canReserve: boolean;
  setScreen: (screen: Screen) => void;
  /** With this, rows say Mark paid or Paid instead of showing only a chevron. */
  payable?: (row: MemberPaymentStatus) => boolean;
  /** Shown between the booking summary and the member table. */
  heading?: ReactNode;
  /** False when the booking line is shown elsewhere (the expense totals). */
  showBooking?: boolean;
}) {
  const layout = `${columns} ${payable ? actionColumns : plainColumns}`;
  return (
    <div className="expense-payment-list grid gap-4 sm:gap-5">
      {data.members.some((m) => BigInt(m.credit_minor) > 0n) && (
        <p className="text-sm text-primary">
          Some contributions exceed the updated shares. Review member credits
          before recording more payments.
        </p>
      )}
      {showBooking && (
        <div className="rounded-[16px] border bg-card px-3.5 py-3 sm:p-4">
          <BookingLine
            data={data}
            cost={cost}
            money={money}
            onRecord={canReserve ? () => setScreen("reservation") : undefined}
          />
        </div>
      )}
      {heading}
      <div className="figma-payment-table divide-y tabular-nums sm:overflow-hidden sm:rounded-[16px] sm:border sm:bg-card">
        <div
          aria-hidden="true"
          className={`${layout} hidden px-4 py-3 text-xs leading-5 font-medium text-muted-foreground [&>:not(:first-child)]:text-right`}
        >
          <span>Member</span>
          <span>Share</span>
          <span>Paid</span>
          <span>Left</span>
          <span />
        </div>
        {data.members.map((row) => (
          <button
            key={row.user_id}
            type="button"
            className={`figma-payment-row ${layout} relative block min-h-11 w-full cursor-pointer py-3 text-left sm:p-4 text-sm leading-5 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset`}
            aria-label={`${payable?.(row) ? "Mark paid:" : "View"} ${name(row.user_id)}’s ${cost.description} payment`}
            onClick={() => setScreen(row.user_id)}
          >
            <span
              className={`block min-w-0 ${payable ? "pr-20" : "pr-6"} text-base leading-6 font-medium [overflow-wrap:anywhere] sm:pr-0`}
            >
              {name(row.user_id)}
            </span>
            {/* Mobile: one line instead of three labelled columns. */}
            <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground tabular-nums sm:hidden">
              {BigInt(row.remaining_minor) > 0n
                ? `${money(row.remaining_minor)} left of ${money(row.share_minor)}`
                : BigInt(row.credit_minor) > 0n
                  ? `${money(row.credit_minor)} credit to review`
                  : `Share ${money(row.share_minor)}`}
            </span>
            <span className="hidden sm:contents">
              {[
                ["Share", row.share_minor],
                ["Paid", row.paid_minor],
                ["Left", row.remaining_minor],
              ].map(([label, value]) => (
                <span key={label} className="grid gap-1 sm:text-right">
                  <span className="text-xs text-muted-foreground sm:sr-only">
                    {label}
                  </span>
                  <span className="whitespace-nowrap sm:overflow-x-auto">
                    {money(value)}
                  </span>
                </span>
              ))}
            </span>
            <span className="absolute top-3.5 right-0 flex sm:right-4 items-center justify-end gap-1 text-xs leading-5 font-semibold text-primary sm:static">
              {payable?.(row) ? (
                "Mark paid"
              ) : payable && isPaid(row) ? (
                <>
                  <CheckIcon aria-hidden="true" className="size-4" />
                  Paid
                </>
              ) : (
                <CaretRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** One line: how much of the booking is paid, with Record while some is left. */
export function BookingLine({
  data,
  cost,
  money,
  onRecord,
}: {
  data: PaymentStatus;
  cost: Expense;
  money: (value: string) => string;
  onRecord?: () => void;
}) {
  const left = BigInt(data.business_remaining_minor);
  return (
    <div className="flex min-h-6 items-center justify-between gap-3 text-sm leading-5 font-semibold [overflow-wrap:anywhere]">
      {left > 0n ? (
        <span>Booking: {money(data.business_remaining_minor)} left to pay</span>
      ) : left < 0n ? (
        <span>Booking: {money((-left).toString())} credit to review</span>
      ) : (
        <span className="flex items-center gap-1.5">
          <CheckIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-primary"
          />
          Booking fully paid
        </span>
      )}
      {onRecord && (
        <button
          type="button"
          aria-label={`Record booking payment for ${cost.description}`}
          onClick={onRecord}
          className="relative flex shrink-0 cursor-pointer items-center gap-1 rounded-sm text-xs leading-5 font-semibold text-primary outline-none before:absolute before:-inset-3 before:content-[''] hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Record
          <CaretRightIcon aria-hidden="true" className="size-3.5" />
        </button>
      )}
    </div>
  );
}
