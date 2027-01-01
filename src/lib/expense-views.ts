import {
  memberPaymentState,
  personalTotals,
  uncovered,
} from "./activity-expenses";
import type { ActivityLedger, Debt, Expense, Loan } from "./expenses";
import type { PersonalExpense } from "./personal-expenses";

// The trip Expenses page: Group (the shared ledger's expenses) and Personal
// (your shares of group expenses, private expenses, and money you lent).
// Amounts stay per currency throughout.

export const groupFilters = {
  payment: "Needs payment",
  settled: "Settled",
  all: "All",
} as const;
export type GroupFilter = keyof typeof groupFilters;

export const personalFilters = {
  all: "All",
  expenses: "Expenses",
  lent: "Owed to you",
} as const;
export type PersonalFilter = keyof typeof personalFilters;

/** The live activity's category, else the one the API kept after it was deleted. */
export const categoryOf = (
  expense: Pick<Expense, "activity_id" | "activity_category">,
  activities: { id: number; category: string }[],
) =>
  activities.find((a) => a.id === expense.activity_id)?.category ||
  expense.activity_category ||
  "Other";

const pos = (v: bigint) => (v > 0n ? v : 0n);
const sum = (values: bigint[]) => values.reduce((n, v) => n + v, 0n);

/** Group figures cover expenses only, so loans never reach them. */
export const expensesOnly = (ledger: ActivityLedger): ActivityLedger => ({
  ...ledger,
  loans: [],
  debts: ledger.debts.filter((d) => d.payment_id),
});

export interface GroupRow {
  expense: Expense;
  total: bigint;
  share: bigint;
  /** Settled part of everyone's shares. */
  paid: bigint;
  /** The business is fully paid, so what remains is owed between people. */
  covered: boolean;
  people: number;
  paidPeople: number;
  payers: number[];
  noPayer: boolean;
  needsPayment: boolean;
  settled: boolean;
  owe: bigint;
  owed: bigint;
  /** The part of `owed` that is a credit to review rather than a reimbursement. */
  credit: bigint;
}

export function groupRow(
  expense: Expense,
  ledger: ActivityLedger,
  me: number,
): GroupRow {
  const payments = ledger.payments.filter((p) => p.expense_id === expense.id);
  // Shares can change after a payment, so someone it covered may no longer be
  // in the split and still owe or be owed.
  const ids = uncovered(expense, ledger).map((s) => s.user_id);
  const states = new Map(
    [...new Set([...ids, me])].map((id) => [
      id,
      memberPaymentState(expense, ledger, id),
    ]),
  );
  const members = ids.filter((id) => {
    const s = states.get(id)!;
    return (
      expense.shares.some((share) => share.user_id === id) ||
      s.remaining > 0n ||
      s.credit > 0n
    );
  });
  const of = (id: number) => states.get(id)!;
  const needsPayment = members.some((id) => of(id).remaining > 0n);
  const credited = members.some((id) => of(id).credit > 0n);
  const mine = of(me);
  return {
    expense,
    total: BigInt(expense.amount_minor),
    share: mine.share,
    paid: sum(members.map((id) => of(id).paid)),
    covered:
      payments.length > 0 && members.every((id) => of(id).business === 0n),
    people: members.length,
    paidPeople: members.filter(
      (id) => of(id).remaining === 0n && of(id).credit === 0n,
    ).length,
    payers: [...new Set(payments.map((p) => p.payer_user_id))],
    noPayer:
      needsPayment && !payments.length && !expense.planned_coverer_user_id,
    needsPayment,
    settled: !needsPayment && !credited,
    // A reimbursement corrected below what was received is owed back.
    owe:
      mine.remaining +
      sum(
        ledger.debts
          .filter(
            (d) =>
              d.to_user_id === me &&
              payments.some((p) => p.id === d.payment_id),
          )
          .map((d) => pos(-BigInt(d.amount_minor))),
      ),
    owed: mine.receivable + mine.credit,
    credit: mine.credit,
  };
}

/** Every live expense, newest first, including ones you have no share in. */
export const groupRows = (ledger: ActivityLedger, me: number) =>
  ledger.expenses
    .map((e) => groupRow(e, ledger, me))
    .sort(
      (a, b) =>
        b.expense.incurred_on.localeCompare(a.expense.incurred_on) ||
        b.expense.id - a.expense.id,
    );

export const matchesGroup = (filter: GroupFilter, row: GroupRow) =>
  filter === "all" ||
  (filter === "payment" && row.needsPayment) ||
  (filter === "settled" && row.settled);

export function groupTotals(ledger: ActivityLedger, me: number) {
  const shared = expensesOnly(ledger);
  return [...new Set(shared.expenses.map((e) => e.currency))].map(
    (currency) => {
      const mine = personalTotals(shared, me, currency);
      const costs = shared.expenses.filter((e) => e.currency === currency);
      const total = sum(costs.map((e) => BigInt(e.amount_minor)));
      // Everyone's pending money, not only yours: a share stays pending until
      // its member pays, even once someone has covered the business for them.
      const vendors = sum(
        costs.flatMap((e) =>
          uncovered(e, shared).map((s) => pos(BigInt(s.amount_minor))),
        ),
      );
      const members = sum(
        shared.debts
          .filter(
            (d) => d.currency === currency && d.from_user_id !== d.to_user_id,
          )
          .map((d) => pos(BigInt(d.amount_minor))),
      );
      return {
        currency,
        total,
        /** Still owed to businesses. */
        vendors,
        /** Still owed to members who paid for others. */
        members,
        balance: vendors + members,
        paid: pos(total - vendors - members),
        share: mine.cost,
        owe: mine.remaining,
        owed: mine.owed,
      };
    },
  );
}

export type PersonalRow =
  | { kind: "expense"; date: string; record: PersonalExpense }
  | {
      kind: "shared";
      date: string;
      record: Expense;
      share: bigint;
      /** Reimbursements others still owe you on this expense. */
      owed: bigint;
    }
  | { kind: "loan"; date: string; record: Loan; left: bigint };

/** What is still to come back on a loan; negative means it was over-repaid. */
export const loanLeft = (ledger: ActivityLedger, loan: Loan) =>
  BigInt(
    ledger.debts.find((d) => d.loan_id === loan.id)?.amount_minor ??
      loan.amount_minor,
  );

export function personalRows(
  expenses: PersonalExpense[],
  ledger: ActivityLedger,
  me: number,
): PersonalRow[] {
  return [
    ...groupRows(expensesOnly(ledger), me)
      .map((row) => ({
        kind: "shared" as const,
        date: row.expense.incurred_on,
        record: row.expense,
        share: row.share,
        owed: row.owed - row.credit,
      }))
      .filter((row) => row.share > 0n || row.owed > 0n),
    ...expenses.map((record) => ({
      kind: "expense" as const,
      date: record.incurred_on,
      record,
    })),
    ...ledger.loans
      .filter((l) => l.from_user_id === me)
      .map((record) => ({
        kind: "loan" as const,
        date: record.paid_on,
        record,
        left: loanLeft(ledger, record),
      })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.record.id - a.record.id);
}

/** Owed to you: loans, plus group expenses others still owe you on. */
export const matchesPersonal = (filter: PersonalFilter, row: PersonalRow) =>
  filter === "all" ||
  (filter === "lent"
    ? row.kind === "loan" || (row.kind === "shared" && row.owed > 0n)
    : row.kind === "expense" || (row.kind === "shared" && row.share > 0n));

/**
 * Total counts private expenses and your shares of group ones, never loans. What
 * you owe can be in a currency without a row of its own.
 */
export function personalSummary(
  rows: PersonalRow[],
  ledger: ActivityLedger,
  me: number,
) {
  const inCurrency = (currency: string) => {
    const own = rows.filter((r) => r.record.currency === currency);
    return {
      currency,
      total: sum(
        own
          .filter((r) => r.kind !== "loan")
          .map((r) =>
            r.kind === "shared" ? r.share : BigInt(r.record.amount_minor),
          ),
      ),
      lent: sum([
        ...own.map((r) => (r.kind === "loan" ? pos(r.left) : 0n)),
        ...ledger.debts
          .filter(
            (d) =>
              d.payment_id && d.to_user_id === me && d.currency === currency,
          )
          .map((d) => pos(BigInt(d.amount_minor))),
      ]),
      toPay: personalTotals(ledger, me, currency).remaining,
    };
  };
  const used = new Set(rows.map((r) => r.record.currency));
  return [
    ...new Set([
      ...used,
      ...[...ledger.expenses, ...ledger.debts].map((r) => r.currency),
    ]),
  ]
    .map(inCurrency)
    .filter((t) => used.has(t.currency) || t.lent > 0n || t.toPay > 0n);
}

/** Money you still owe on loans, kept apart from Group's expense figures. */
export const borrowedLoans = (ledger: ActivityLedger, me: number) =>
  ledger.loans.filter((l) => l.to_user_id === me);

export interface Balance {
  user_id: number;
  /** Positive: they are owed. Negative: they owe. */
  net: bigint;
}
export interface BalanceGroup {
  currency: string;
  rows: Balance[];
}

// Most owing first, then most owed; settled people are left out.
const balanceGroups = (nets: Map<string, Map<number, bigint>>) =>
  [...nets].map(([currency, people]) => ({
    currency,
    rows: [...people]
      .filter(([, net]) => net !== 0n)
      .map(([user_id, net]) => ({ user_id, net }))
      .sort((a, b) => (a.net < b.net ? -1 : a.net > b.net ? 1 : 0)),
  }));

/** Each member's net on group expenses, unpaid vendor part included, loans left out. */
export function memberBalances(
  ledger: ActivityLedger,
  users: number[],
): BalanceGroup[] {
  const shared = expensesOnly(ledger);
  const nets = new Map<string, Map<number, bigint>>();
  for (const currency of new Set(shared.expenses.map((e) => e.currency))) {
    const people = new Map<number, bigint>();
    for (const user of new Set(users)) {
      const t = personalTotals(shared, user, currency);
      people.set(user, t.owed - t.remaining);
    }
    nets.set(currency, people);
  }
  return balanceGroups(nets);
}

/** One amount behind a balance, always positive; its side says who owes. */
export interface BalanceLine {
  key: string;
  title: string;
  amount: bigint;
  /** credit: over-paid or over-repaid money to review, never actionable. */
  kind: "business" | "payback" | "credit";
  /** Missing only for a payback whose expense is no longer live. */
  expense?: Expense;
  debt?: Debt;
}

/** The lines behind one member's `memberBalances` net: sum(back) − sum(pay) equals it. */
export function memberBalanceLines(
  ledger: ActivityLedger,
  user: number,
  currency: string,
) {
  const shared = expensesOnly(ledger);
  const pay: BalanceLine[] = [];
  const back: BalanceLine[] = [];
  for (const expense of shared.expenses) {
    if (expense.currency !== currency) continue;
    const left = BigInt(
      uncovered(expense, shared).find((s) => s.user_id === user)
        ?.amount_minor ?? "0",
    );
    if (left === 0n) continue;
    (left > 0n ? pay : back).push({
      key: `business-${expense.id}`,
      title: expense.description,
      amount: left > 0n ? left : -left,
      kind: left > 0n ? "business" : "credit",
      expense,
    });
  }
  for (const debt of shared.debts) {
    if (debt.currency !== currency || debt.from_user_id === debt.to_user_id)
      continue;
    if (debt.from_user_id !== user && debt.to_user_id !== user) continue;
    const value = BigInt(debt.amount_minor);
    if (value === 0n) continue;
    const id = shared.payments.find(
      (p) => p.id === debt.payment_id,
    )?.expense_id;
    const expense = shared.expenses.find((e) => e.id === id);
    // Positive debts flow from → to; a negative one was over-repaid and flows back.
    const owes = (debt.from_user_id === user) === value > 0n;
    (owes ? pay : back).push({
      key: `debt-${debt.payment_id}-${debt.from_user_id}-${debt.to_user_id}`,
      title: expense?.description ?? debt.description,
      amount: value > 0n ? value : -value,
      kind: value > 0n ? "payback" : "credit",
      expense,
      debt,
    });
  }
  return { pay, back };
}

/** The debts behind one `counterpartBalances` net: sum(owesYou) − sum(youOwe) equals it. */
export function counterpartLines(
  ledger: ActivityLedger,
  me: number,
  other: number,
  currency: string,
) {
  const owesYou: BalanceLine[] = [];
  const youOwe: BalanceLine[] = [];
  for (const debt of ledger.debts) {
    if (debt.currency !== currency) continue;
    const pair =
      (debt.from_user_id === other && debt.to_user_id === me) ||
      (debt.from_user_id === me && debt.to_user_id === other);
    if (!pair || me === other) continue;
    const value = BigInt(debt.amount_minor);
    if (value === 0n) continue;
    const toMe = (debt.to_user_id === me) === value > 0n;
    (toMe ? owesYou : youOwe).push({
      key: `${debt.loan_id ? "loan" : "payment"}-${debt.loan_id ?? debt.payment_id}-${debt.from_user_id}-${debt.to_user_id}`,
      title: debt.description || (debt.loan_id ? "Loan" : "Payback"),
      amount: value > 0n ? value : -value,
      kind: value > 0n ? "payback" : "credit",
      debt,
    });
  }
  return { owesYou, youOwe };
}

/** What each other person and you owe each other, loans and group debts netted. */
export function counterpartBalances(
  ledger: ActivityLedger,
  me: number,
): BalanceGroup[] {
  const nets = new Map<string, Map<number, bigint>>();
  for (const d of ledger.debts) {
    if (d.from_user_id === d.to_user_id) continue;
    if (d.from_user_id !== me && d.to_user_id !== me) continue;
    const other = d.from_user_id === me ? d.to_user_id : d.from_user_id;
    const value = BigInt(d.amount_minor) * (d.to_user_id === me ? 1n : -1n);
    const people = nets.get(d.currency) ?? new Map<number, bigint>();
    people.set(other, (people.get(other) ?? 0n) + value);
    nets.set(d.currency, people);
  }
  return balanceGroups(nets);
}
