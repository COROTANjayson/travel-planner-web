"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { uncovered } from "@/lib/activity-expenses";
import { ApiError, useApi } from "@/lib/api";
import type { ActivityLedger, Expense, ExpensePerson } from "@/lib/expenses";

/** Money one member gave ahead. It only ever pays that member's own shares. */
export interface FundContribution {
  id: number;
  member_user_id: number;
  /** Who recorded it, and so who held it. */
  holder_user_id: number;
  currency: string;
  amount_minor: string;
  used_minor: string;
  returned_minor: string;
  given_on: string;
  /** Live expenses it is set aside for; empty means any group expense. */
  expense_ids: number[];
  version: number;
}
export interface TripFund {
  currency: string;
  /** 0 while no money is left, when any owner or editor may add some. */
  holder_user_id: number;
  contributions: FundContribution[];
  people: ExpensePerson[];
}
export interface FundInput {
  member_user_id: number;
  amount_minor: string;
  given_on: string;
  expense_ids: number[];
}
export interface FundReturnInput {
  member_user_id: number;
  amount_minor: string;
  returned_on: string;
}
export interface FundMember {
  user_id: number;
  given: bigint;
  used: bigint;
  left: bigint;
  contributions: FundContribution[];
}

export const contributionLeft = (c: FundContribution) =>
  BigInt(c.amount_minor) - BigInt(c.used_minor) - BigInt(c.returned_minor);

const sum = (values: bigint[]) => values.reduce((n, v) => n + v, 0n);

export function fundMember(fund: TripFund, user: number): FundMember {
  // Money spent before the trip's currency changed is never added to the rest.
  const contributions = fund.contributions.filter(
    (c) => c.member_user_id === user && c.currency === fund.currency,
  );
  return {
    user_id: user,
    given: sum(
      contributions.map(
        (c) => BigInt(c.amount_minor) - BigInt(c.returned_minor),
      ),
    ),
    used: sum(contributions.map((c) => BigInt(c.used_minor))),
    left: sum(contributions.map(contributionLeft)),
    contributions,
  };
}

/** Everyone who can give money, so not the holder, plus anyone who gave some and left. */
export function fundMembers(fund: TripFund, travelers: number[]) {
  const holder =
    fund.holder_user_id || fund.contributions.at(-1)?.holder_user_id;
  const gave = fund.contributions.map((c) => c.member_user_id);
  return [
    ...new Set([...travelers.filter((id) => id !== holder), ...gave]),
  ].map((id) => fundMember(fund, id));
}

export const fundLeft = (fund: TripFund) =>
  sum(fund.contributions.map(contributionLeft));

/** What a member's money is for, across everything they gave. */
export function fundPurpose(contributions: FundContribution[]) {
  const ids = new Set(contributions.flatMap((c) => c.expense_ids));
  return !contributions.length ||
    contributions.some((c) => !c.expense_ids.length)
    ? "Any group expense"
    : `For ${ids.size} ${ids.size === 1 ? "expense" : "expenses"}`;
}

/** The unpaid business part of a member's share. */
export const unpaidShare = (
  expense: Expense,
  ledger: ActivityLedger,
  user: number,
) =>
  BigInt(
    uncovered(expense, ledger).find((s) => s.user_id === user)?.amount_minor ??
      "0",
  );

export interface FundLine {
  key: string;
  expense: Expense;
  amount: bigint;
  /** paid: from the fund, on `paidOn`. other: this share was paid another way. */
  status: "paid" | "unpaid" | "other";
  paidOn?: string;
}

/** The expenses a member's money paid or is set aside for, paid ones first. */
export function fundLines(
  member: FundMember,
  ledger: ActivityLedger,
): FundLine[] {
  const own = new Set(member.contributions.map((c) => c.id));
  const setAside = new Set(member.contributions.flatMap((c) => c.expense_ids));
  const paid: FundLine[] = [];
  const rest: FundLine[] = [];
  for (const expense of ledger.expenses.toSorted(
    (a, b) => a.incurred_on.localeCompare(b.incurred_on) || a.id - b.id,
  )) {
    const receipts = ledger.settlements.filter(
      (s) =>
        s.fund_contribution_id &&
        own.has(s.fund_contribution_id) &&
        ledger.payments.some(
          (p) => p.id === s.payment_id && p.expense_id === expense.id,
        ),
    );
    if (receipts.length)
      paid.push({
        key: `paid-${expense.id}`,
        expense,
        amount: sum(receipts.map((s) => BigInt(s.amount_minor))),
        status: "paid",
        paidOn: receipts
          .map((s) => s.paid_on)
          .sort()
          .at(-1),
      });
    if (!setAside.has(expense.id)) continue;
    const unpaid = unpaidShare(expense, ledger, member.user_id);
    if (unpaid > 0n)
      rest.push({
        key: `unpaid-${expense.id}`,
        expense,
        amount: unpaid,
        status: "unpaid",
      });
    else if (!receipts.length)
      rest.push({
        key: `other-${expense.id}`,
        expense,
        amount: BigInt(
          expense.shares.find((s) => s.user_id === member.user_id)
            ?.amount_minor ?? "0",
        ),
        status: "other",
      });
  }
  return [...paid, ...rest];
}

/** Whether any of this money can pay something on this expense. */
export const fundCanPay = (
  fund: TripFund,
  expense: Expense,
  owing: { user_id: number; business_remaining_minor: string }[],
) =>
  fund.currency === expense.currency &&
  fund.contributions.some(
    (c) =>
      contributionLeft(c) > 0n &&
      (!c.expense_ids.length || c.expense_ids.includes(expense.id)) &&
      owing.some(
        (m) =>
          m.user_id === c.member_user_id &&
          BigInt(m.business_remaining_minor) > 0n,
      ),
  );

export const tripFundKey = (tripID: number) => ["trip", tripID, "fund"];

export function useTripFund(tripID: number, enabled = true) {
  const read = useApi();
  return useQuery({
    queryKey: tripFundKey(tripID),
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const fund = await read<TripFund>(`/api/v1/trips/${tripID}/fund`, {
        signal,
      });
      if (!fund) throw new ApiError(500, "Unable to load the trip fund.");
      return fund;
    },
  });
}

export function useTripFundApi(
  tripID: number,
  onFailure: (error: Error) => void | Promise<void>,
) {
  const api = useApi();
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const base = `/api/v1/trips/${tripID}/fund`;
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: tripFundKey(tripID) }),
      client.invalidateQueries({
        queryKey: ["trip", tripID, "payment-preview"],
      }),
    ]);
  async function mutate(
    path: string,
    method: "POST" | "PUT" | "DELETE",
    message: string,
    body?: object,
    key?: string,
  ) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      await api(`${base}${path}`, {
        method,
        ...(body
          ? {
              headers: {
                "Content-Type": "application/json",
                ...(key ? { "Idempotency-Key": key } : {}),
              },
              body: JSON.stringify(body),
            }
          : {}),
      });
      await refresh();
      toast.success(message);
      return true;
    } catch (cause) {
      const failure =
        cause instanceof ApiError
          ? cause
          : new ApiError(
              500,
              "Saving may have completed. Try again, or refresh before adding another record.",
            );
      if ([400, 403, 404, 409].includes(failure.status)) await refresh();
      if (failure.status === 403) await onFailure(failure);
      throw failure;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return {
    pending,
    save: (input: FundInput, record?: FundContribution, key?: string) =>
      record
        ? mutate(`/contributions/${record.id}`, "PUT", "Trip fund updated.", {
            ...input,
            version: record.version,
          })
        : mutate(
            "/contributions",
            "POST",
            "Money added to the trip fund.",
            input,
            key,
          ),
    remove: (record: FundContribution) =>
      mutate(
        `/contributions/${record.id}?version=${record.version}`,
        "DELETE",
        "Money deleted from the trip fund.",
      ),
    giveBack: (input: FundReturnInput, key: string) =>
      mutate("/returns", "POST", "Money returned.", input, key),
  };
}
