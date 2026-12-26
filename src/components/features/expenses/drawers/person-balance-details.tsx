"use client";

import { BalanceLines } from "@/components/features/expenses/balances-list";
import { TripDialog } from "@/components/shared/trip-dialog";
import { counterpartLines, type BalanceLine } from "@/lib/expense-views";
import type { ActivityLedger, Debt } from "@/lib/expenses";

const sum = (lines: BalanceLine[]) => lines.reduce((n, l) => n + l.amount, 0n);

/**
 * What you and one other person owe each other in one currency, loans and
 * group paybacks together. Only the person repaid confirms money received.
 */
export function PersonBalanceDetails({
  other,
  currency,
  ledger,
  me,
  name,
  money,
  canReceive,
  onReceive,
  onBack,
  finalFocus,
}: {
  other: number;
  currency: string;
  ledger: ActivityLedger;
  me: number;
  name: (id: number) => string;
  money: (amount: bigint, currency: string) => string;
  canReceive: boolean;
  onReceive: (debt: Debt) => void;
  onBack: () => void;
  finalFocus: () => HTMLElement | null;
}) {
  const { owesYou, youOwe } = counterpartLines(ledger, me, other, currency);
  const net = sum(owesYou) - sum(youOwe);
  const amount = (value: bigint) => money(value, currency);
  const receivable = (line: BalanceLine) =>
    canReceive && line.kind === "payback" && line.debt?.to_user_id === me;
  function detail(line: BalanceLine) {
    const kind = line.debt?.loan_id ? "Loan" : "Payback";
    if (line.kind === "credit") return `${kind} · credit to review`;
    if (line.debt?.to_user_id !== me)
      return `${kind} · ${name(other)} confirms`;
    return kind;
  }
  return (
    <TripDialog
      open
      presentation="detail"
      variant="expense"
      mobilePresentation="tall-sheet"
      backLabel="Back to balances"
      backdropClassName="bg-black/60"
      title={name(other)}
      description={
        net === 0n
          ? "All settled"
          : net > 0n
            ? `Owes you ${amount(net)}`
            : `You owe ${amount(-net)}`
      }
      bodyClassName="space-y-4 md:space-y-5"
      onBack={onBack}
      finalFocus={finalFocus}
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
    >
      {[["Owes you", owesYou] as const, ["You owe", youOwe] as const].map(
        ([label, lines]) => (
          <BalanceLines
            key={label}
            label={label}
            hideLabel={!owesYou.length || !youOwe.length}
            lines={lines}
            amount={amount}
            detail={detail}
            action={(line) => {
              const debt = line.debt;
              return debt && receivable(line)
                ? { label: "Received", onClick: () => onReceive(debt) }
                : undefined;
            }}
          />
        ),
      )}
      {!owesYou.length && !youOwe.length && (
        <p className="text-sm leading-5 text-muted-foreground">
          All settled with {name(other)}.
        </p>
      )}
    </TripDialog>
  );
}
