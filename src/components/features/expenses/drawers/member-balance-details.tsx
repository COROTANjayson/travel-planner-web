"use client";

import { useRef, useState } from "react";
import {
  BalanceLines,
  balanceWords,
} from "@/components/features/expenses/balances-list";
import {
  recordedKey,
  usePaymentStatus,
} from "@/components/features/expenses/drawers/payment-workspace/expense-payment-workspace";
import { MemberPaymentModal } from "@/components/features/expenses/drawers/payment-workspace/member-payment-modal";
import type { Context } from "@/components/features/expenses/use-finance";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { memberBalanceLines, type BalanceLine } from "@/lib/expense-views";
import type { ActivityLedger, Currency, Expense } from "@/lib/expenses";

const sum = (lines: BalanceLine[]) => lines.reduce((n, l) => n + l.amount, 0n);
const panelTitle = () =>
  document.querySelector<HTMLElement>('[data-presentation="detail"] h2');

/**
 * What makes up one member's Group balance in one currency. Editors mark the
 * business part paid; a payback is confirmed only by the person repaid.
 */
export function MemberBalanceDetails({
  user,
  currency,
  ledger,
  currencies,
  name,
  money,
  isEditor,
  onBack,
  finalFocus,
  ...context
}: Context & {
  user: number;
  currency: string;
  ledger: ActivityLedger;
  currencies: Currency[];
  name: (id: number) => string;
  money: (amount: bigint, currency: string) => string;
  isEditor: boolean;
  onBack: () => void;
  finalFocus: () => HTMLElement | null;
}) {
  const { current } = context;
  const me = current?.user_id ?? 0;
  const writable = !!current && current.role !== "viewer";
  const [paying, setPaying] = useState<{ cost: Expense; user: number } | null>(
    null,
  );
  const opener = useRef<HTMLElement | null>(null);
  const { pay, back } = memberBalanceLines(ledger, user, currency);
  const net = sum(back) - sum(pay);
  const you = user === me;
  const who = (id: number) => (id === me ? "You" : name(id));
  const words = balanceWords[you ? "you" : "group"];

  // The person who owes this line, when the viewer may record it.
  const debtor = (line: BalanceLine) => {
    if (!line.expense) return undefined;
    if (line.kind === "business") return isEditor ? user : undefined;
    if (line.kind === "payback" && writable && line.debt?.to_user_id === me)
      return line.debt.from_user_id;
  };
  function detail(line: BalanceLine) {
    const d = line.debt;
    if (line.kind === "business") return "To the business";
    if (line.kind === "credit" || !d) return "Credit to review";
    const text =
      d.from_user_id === user
        ? d.to_user_id === me
          ? "Owes you"
          : `Pay back ${name(d.to_user_id)}`
        : `${who(d.from_user_id)} ${d.from_user_id === me ? "pay" : "pays"} back`;
    if (debtor(line) !== undefined) return text;
    return `${text} · ${d.to_user_id === me ? "You confirm" : `${name(d.to_user_id)} confirms`}`;
  }
  const action = (line: BalanceLine) => {
    const owner = debtor(line);
    if (owner === undefined || !line.expense) return undefined;
    const cost = line.expense;
    return {
      label: line.kind === "business" ? "Mark paid" : "Received",
      onClick: () => {
        opener.current = document.activeElement as HTMLElement;
        setPaying({ cost, user: owner });
      },
    };
  };
  return (
    <TripDialog
      open
      presentation="detail"
      variant="expense"
      mobilePresentation="tall-sheet"
      backLabel="Back to balances"
      backdropClassName="bg-black/60"
      title={you ? "You" : name(user)}
      description={
        net === 0n
          ? "All settled"
          : `${net < 0n ? words.owes : words.owed} ${money(net < 0n ? -net : net, currency)}`
      }
      bodyClassName="space-y-4 md:space-y-5"
      onBack={onBack}
      finalFocus={finalFocus}
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
    >
      <BalanceLines
        label="To pay"
        hideLabel={!back.length}
        lines={pay}
        amount={(v) => money(v, currency)}
        detail={detail}
        action={action}
      />
      <BalanceLines
        label="To get back"
        hideLabel={!pay.length}
        lines={back}
        amount={(v) => money(v, currency)}
        detail={detail}
        action={action}
      />
      {!pay.length && !back.length && (
        <p className="text-sm leading-5 text-muted-foreground">
          {you ? "You’re all settled." : `All settled with ${name(user)}.`}
        </p>
      )}
      {paying && (
        <MemberPayment
          {...context}
          cost={paying.cost}
          user={paying.user}
          currency={
            currencies.find((c) => c.code === paying.cost.currency) ?? {
              code: paying.cost.currency,
              decimals: 2,
            }
          }
          // The line is gone once paid in full, so the panel takes focus back.
          finalFocus={() =>
            opener.current?.isConnected ? opener.current : panelTitle()
          }
          onClose={() => setPaying(null)}
        />
      )}
    </TripDialog>
  );
}

/** The member payment modal for one expense, over the balance panel. */
function MemberPayment({
  cost,
  user,
  currency,
  finalFocus,
  onClose,
  ...context
}: Context & {
  cost: Expense;
  user: number;
  currency: Currency;
  finalFocus: () => HTMLElement | null;
  onClose: () => void;
}) {
  const query = usePaymentStatus(context.trip.id, cost.id);
  const data = query.data;
  if (!data)
    return query.error ? (
      <TripError error={query.error} retry={() => void query.refetch()} />
    ) : (
      <p role="status" className="text-sm text-muted-foreground">
        Loading payments…
      </p>
    );
  return (
    <MemberPaymentModal
      key={`${user}:${recordedKey(data)}`}
      {...context}
      cost={cost}
      currency={currency}
      status={data}
      user={user}
      finalFocus={finalFocus}
      onBack={onClose}
      onClose={onClose}
    />
  );
}
