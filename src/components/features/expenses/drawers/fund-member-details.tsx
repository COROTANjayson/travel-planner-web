"use client";

import { PencilSimpleIcon } from "@phosphor-icons/react";
import {
  CardRowContent,
  drawerHeading,
  rowDetail,
} from "@/components/features/expenses/card-row";
import { paidOnLabel } from "@/components/features/expenses/drawers/payment-workspace/payment-history";
import { TripDialog } from "@/components/shared/trip-dialog";
import { Button } from "@/components/ui/button";
import { monthDay } from "@/lib/activity-time";
import type { ActivityLedger } from "@/lib/expenses";
import { fundLines, fundPurpose, type FundMember } from "@/lib/trip-fund";

const listClass =
  "divide-y sm:overflow-hidden sm:rounded-[16px] sm:border sm:bg-card";
const shortDate = (date: string) => {
  const { month, day } = monthDay(date);
  return `${month} ${day}`;
};
const rowClass =
  "flex items-center justify-between gap-3 py-3 [overflow-wrap:anywhere] sm:p-4";

/** One member's money in the trip fund: how much, what it pays, and when they gave it. */
export function FundMemberDetails({
  member,
  name,
  isMe,
  ledger,
  money,
  canManage,
  pending,
  onEdit,
  onReturn,
  onBack,
  finalFocus,
}: {
  member: FundMember;
  name: string;
  isMe: boolean;
  ledger: ActivityLedger;
  money: (amount: string | bigint) => string;
  canManage: boolean;
  pending: boolean;
  onEdit: (contributionID: number) => void;
  onReturn: () => void;
  onBack: () => void;
  finalFocus: () => HTMLElement | null;
}) {
  const lines = fundLines(member, ledger);
  return (
    <TripDialog
      open
      presentation="detail"
      variant="expense"
      mobilePresentation="tall-sheet"
      backLabel="Back to trip fund"
      backdropClassName="bg-black/60"
      title={name}
      bodyClassName="space-y-5 md:space-y-6"
      footerClassName="border-t pt-4 pb-4"
      onBack={onBack}
      finalFocus={finalFocus}
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
      footer={
        canManage && member.left > 0n ? (
          <div className="flex justify-end">
            <Button variant="outline" disabled={pending} onClick={onReturn}>
              Return money
            </Button>
          </div>
        ) : undefined
      }
    >
      <dl className="flex flex-wrap gap-x-4 gap-y-2">
        {[
          ["Given", member.given],
          ["Used", member.used],
          ["Left", member.left],
        ].map(([label, value]) => (
          <div key={String(label)} className="min-w-fit flex-1">
            <dt className={rowDetail}>{String(label)}</dt>
            <dd className="mt-0.5 text-lg leading-7 font-semibold tabular-nums">
              {money(value as bigint)}
            </dd>
          </div>
        ))}
      </dl>
      {member.contributions.length > 0 && (
        <section aria-label="Expenses this money is for" className="space-y-2">
          <h3 className={drawerHeading}>Expenses this money is for</h3>
          {lines.length ? (
            <ul className={listClass}>
              {lines.map((line) => (
                <li key={line.key} className={rowClass}>
                  <CardRowContent
                    title={line.expense.description}
                    detail={`${isMe ? "Your" : `${name}’s`} share of ${money(line.expense.amount_minor)}`}
                    value={money(line.amount)}
                    status={
                      line.status === "paid"
                        ? `Paid ${shortDate(line.paidOn!)}`
                        : line.status === "unpaid"
                          ? "Not paid yet"
                          : "Paid another way"
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className={rowDetail}>Any group expense. None paid yet.</p>
          )}
        </section>
      )}
      <section aria-label="Money given" className="space-y-2">
        <h3 className={drawerHeading}>Money given</h3>
        {member.contributions.length ? (
          <ul className={listClass}>
            {member.contributions.map((c) => (
              <li key={c.id} className={rowClass}>
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <CardRowContent
                    title={paidOnLabel(c.given_on)}
                    detail={fundPurpose([c])}
                    value={money(c.amount_minor)}
                    status={
                      BigInt(c.returned_minor) > 0n
                        ? `${money(c.returned_minor)} returned`
                        : undefined
                    }
                  />
                </div>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-mr-2 size-11 shrink-0"
                    disabled={pending}
                    aria-label={`Edit ${money(c.amount_minor)} given ${paidOnLabel(c.given_on)}`}
                    onClick={() => onEdit(c.id)}
                  >
                    <PencilSimpleIcon aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={rowDetail}>Nothing given yet</p>
        )}
      </section>
    </TripDialog>
  );
}
