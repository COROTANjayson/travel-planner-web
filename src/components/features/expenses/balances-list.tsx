import {
  ExpenseEmpty,
  expenseListClass,
  rowAmountClass,
  rowNameClass,
  rowStatusClass,
} from "@/components/features/expenses/expense-list-parts";
import type { BalanceGroup } from "@/lib/expense-views";

const words = {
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
}: {
  groups: BalanceGroup[];
  name: (id: number) => string;
  money: (amount: bigint, currency: string) => string;
  me: number;
  wording: "group" | "personal";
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
          {/* shortcut: rows are view-only; make each a button when balance details exist. */}
          <ol className={expenseListClass}>
            {rows.map(({ user_id, net }) => {
              const owes = net < 0n;
              const you = wording === "group" && user_id === me;
              const w = words[you ? "you" : wording];
              return (
                <li
                  key={user_id}
                  className="flex min-h-16 items-center justify-between gap-3 py-3.5 [overflow-wrap:anywhere] md:px-4"
                >
                  <span className={`min-w-0 ${rowNameClass}`}>
                    {you ? "You" : name(user_id)}
                  </span>
                  <span className="grid shrink-0 gap-0.5 text-right">
                    <span className={rowAmountClass}>
                      {money(owes ? -net : net, currency)}
                    </span>
                    <span
                      className={`${rowStatusClass} ${owes ? "text-destructive" : "text-primary"}`}
                    >
                      {owes ? w.owes : w.owed}
                    </span>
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
