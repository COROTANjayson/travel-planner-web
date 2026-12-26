import { CaretRightIcon } from "@phosphor-icons/react";
import { rowDetail, rowTitle } from "@/components/features/expenses/card-row";
import { Button } from "@/components/ui/button";
import {
  ExpenseEmpty,
  expenseListClass,
  rowAmountClass,
  rowButtonClass,
  rowNameClass,
  rowStatusClass,
} from "@/components/features/expenses/expense-list-parts";
import type { BalanceGroup, BalanceLine } from "@/lib/expense-views";

export const balanceWords = {
  group: { owes: "Owes", owed: "Is owed" },
  you: { owes: "You owe", owed: "You’re owed" },
  personal: { owes: "You owe", owed: "Owes you" },
};

/** Who still owes or is owed, one net figure per person and currency; shown in place of the expense list. */
export function BalancesList({
  groups,
  name,
  money,
  me,
  wording,
  onOpen,
}: {
  groups: BalanceGroup[];
  name: (id: number) => string;
  money: (amount: bigint, currency: string) => string;
  me: number;
  wording: "group" | "personal";
  /** Opens the panel with the amounts behind one row. */
  onOpen: (user: number, currency: string) => void;
}) {
  const shown = groups.filter((g) => g.rows.length);
  if (!shown.length)
    return (
      <ExpenseEmpty
        title="Everyone is settled"
        detail="No one owes anything right now."
      />
    );
  return (
    <div className="grid gap-4">
      {shown.map(({ currency, rows }) => (
        <section key={currency} aria-label={`Balances in ${currency}`}>
          {shown.length > 1 && (
            <p className="mb-2 text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
              {currency}
            </p>
          )}
          <ol className={expenseListClass}>
            {rows.map(({ user_id, net }) => {
              const owes = net < 0n;
              const you = wording === "group" && user_id === me;
              const w = balanceWords[you ? "you" : wording];
              const who = you ? "You" : name(user_id);
              return (
                <li
                  key={user_id}
                  className="relative flex min-h-16 items-center justify-between gap-3 py-3.5 [overflow-wrap:anywhere]"
                >
                  <button
                    type="button"
                    data-balance-row={`${user_id}-${currency}`}
                    className={rowButtonClass}
                    aria-haspopup="dialog"
                    aria-label={`View balance: ${who}, ${owes ? w.owes : w.owed} ${money(owes ? -net : net, currency)}`}
                    onClick={() => onOpen(user_id, currency)}
                  />
                  <span className={`min-w-0 ${rowNameClass}`}>{who}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="grid gap-0.5 text-right">
                      <span className={rowAmountClass}>
                        {money(owes ? -net : net, currency)}
                      </span>
                      <span
                        className={`${rowStatusClass} ${owes ? "text-destructive" : "text-primary"}`}
                      >
                        {owes ? w.owes : w.owed}
                      </span>
                    </span>
                    <CaretRightIcon
                      aria-hidden="true"
                      className="pointer-events-none hidden size-4 text-muted-foreground md:block"
                    />
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** One side of a balance panel: each amount, why it is owed, and its action. */
export function BalanceLines({
  label,
  lines,
  amount,
  detail,
  action,
  hideLabel,
}: {
  label: string;
  /** The panel's summary already says it: keep the name for screen readers only. */
  hideLabel?: boolean;
  lines: BalanceLine[];
  amount: (value: bigint) => string;
  detail: (line: BalanceLine) => string;
  action: (
    line: BalanceLine,
  ) => { label: string; onClick: () => void } | undefined;
}) {
  if (!lines.length) return null;
  return (
    <section aria-label={label} className="space-y-3">
      <h3 className={hideLabel ? "sr-only" : rowTitle}>{label}</h3>
      <ul className="divide-y sm:overflow-hidden sm:rounded-[16px] sm:border sm:bg-card">
        {lines.map((line) => {
          const act = action(line);
          return (
            <li
              key={line.key}
              className="flex items-center gap-3 py-3 [overflow-wrap:anywhere] sm:p-4"
            >
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={rowTitle}>{line.title}</span>
                <span className={rowDetail}>{detail(line)}</span>
              </span>
              <span
                className={`max-w-[40%] text-right tabular-nums ${rowTitle}`}
              >
                {amount(line.amount)}
              </span>
              {act && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="relative shrink-0 after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
                  aria-label={`${act.label}: ${line.title}, ${amount(line.amount)}`}
                  onClick={act.onClick}
                >
                  {act.label}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
