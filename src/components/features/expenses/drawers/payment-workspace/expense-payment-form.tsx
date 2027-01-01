"use client";

import { ExpenseSummary } from "@/components/features/expenses/expense-layout";
import { ExpenseAmountPanel } from "@/components/features/expenses/expense-amount-panel";
import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import { useApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  ExpenseDateField,
  ExpensePriceField,
} from "@/components/features/expenses/expense-fields";
import { Label } from "@/components/ui/label";
import { expenseMoney, moneyInput, parseMoney } from "@/lib/money";
import {
  expenseName,
  useExpensesApi,
  type PaymentStatus,
  type PaymentPreview,
  type TransactionInput,
} from "@/lib/expenses";
import type { Context } from "@/components/features/expenses/drawers/payment-workspace/expense-payment-workspace";
import { ExpenseSelect } from "@/components/features/expenses/expense-forms";
import { TripDialog } from "@/components/shared/trip-dialog";
import { expenseModalProps } from "@/components/shared/trip-dialog-variants";
import { TripError } from "@/components/shared/trip-states";
import { fundCanPay, useTripFund } from "@/lib/trip-fund";

/**
 * Booking payment: a payment to the business by whoever paid first, which
 * the API allocates own-share-first. Members' own payments and repayments are
 * recorded in their payment modal (member-payment-modal.tsx).
 */
export function ExpensePaymentForm(
  props: Context & { status: PaymentStatus; onClose: () => void },
) {
  const { trip, cost, status, current } = props;
  const read = useApi();
  const api = useExpensesApi(trip.id, props.onFailure);
  const formID = useId();
  // A failed response may already have committed, so edits must keep the submission key.
  const key = useRef("");
  const reservationUnpaid =
    !!cost.planned_coverer_user_id &&
    !status.payments.some(
      (p) => p.payer_user_id === cost.planned_coverer_user_id,
    );
  const plannedAmount = BigInt(cost.planned_cover_amount_minor || "0");
  const me = current?.user_id ?? 0;
  const [chosenPayer, setPayer] = useState(cost.planned_coverer_user_id || me);
  const [date, setDate] = useState(
    Temporal.Now.zonedDateTimeISO(trip.time_zone).toPlainDate().toString(),
  );
  const [amount, setAmount] = useState(
    moneyInput(
      reservationUnpaid &&
        plannedAmount > 0n &&
        plannedAmount <= BigInt(status.business_remaining_minor)
        ? plannedAmount.toString()
        : status.business_remaining_minor,
      props.currency.decimals,
    ),
  );
  const [validation, setValidation] = useState<Error | null>(null);
  function change() {
    setValidation(null);
    api.reset();
  }
  const editor = current?.role === "owner" || current?.role === "editor";
  // The trip fund: only its holder pays from it, and only what it can cover.
  const fund = useTripFund(trip.id, editor);
  const canUseFund =
    !!me &&
    fund.data?.holder_user_id === me &&
    fundCanPay(
      fund.data,
      cost,
      status.members.filter((m) => m.user_id !== me),
    );
  const [fundChoice, setFundChoice] = useState<boolean | null>(null);
  const fromFund = canUseFund && (fundChoice ?? chosenPayer === me);
  const payer = fromFund ? me : chosenPayer;
  const allowed =
    editor && !!props.participants?.some((p) => p.user_id === payer);
  let minor = "",
    problem = "";
  try {
    minor = parseMoney(amount, props.currency.decimals);
    if (BigInt(minor) <= 0n) throw new Error("Enter a positive amount.");
  } catch (cause) {
    problem = (cause as Error).message;
  }
  const input: TransactionInput = {
    expense_id: cost.id,
    currency: cost.currency,
    amount_minor: minor,
    paid_on: date,
    payer_user_id: payer,
    ...(fromFund ? { from_fund: true } : {}),
  };
  const preview = useQuery({
    queryKey: [
      "trip",
      trip.id,
      "payment-preview",
      cost.id,
      payer,
      minor,
      date,
      fromFund,
    ],
    // Waits for the fund, so nobody saves before knowing it could have paid.
    enabled: allowed && !problem && !!date && !!payer && !fund.isPending,
    retry: false,
    queryFn: ({ signal }) =>
      read<PaymentPreview>(
        `/api/v1/trips/${trip.id}/expenses/${cost.id}/payment-preview`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal,
        },
      ),
  });
  const money = (value: string) => expenseMoney(value, props.currency);
  const name = (id: number) =>
    expenseName(
      props.participants?.find((p) => p.user_id === id) ??
        status.people.find((p) => p.user_id === id),
    );
  const shares = (fromFund && preview.data?.fund) || [];
  const used = shares.reduce((n, s) => n + BigInt(s.used_minor), 0n);
  const short = shares.filter((s) => BigInt(s.owes_minor) > 0n);
  const list = (names: string[]) =>
    new Intl.ListFormat(undefined, {
      style: "long",
      type: "conjunction",
    }).format(names);
  async function submit() {
    if (!allowed || api.pending) return;
    try {
      if (problem) throw new Error(problem);
      if (!preview.data || preview.error)
        throw preview.error ?? new Error("Wait for the coverage preview.");
      if (!key.current) key.current = crypto.randomUUID();
      const saved = await api.saveTransaction(
        "expense_payments",
        input,
        undefined,
        key.current,
      );
      if (saved) props.onClose();
    } catch (cause) {
      setValidation(cause as Error);
    }
  }
  return (
    <TripDialog
      open
      finalFocus={props.finalFocus}
      {...expenseModalProps}
      title={canUseFund ? "Record payment" : "Booking payment"}
      description={`${cost.description} · ${money(status.business_remaining_minor)} left`}
      busy={api.pending}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
      footer={
        <div className="flex gap-3 sm:justify-end max-sm:[&>*]:flex-1 [&>[data-slot=button]]:justify-center!">
          <Button
            type="button"
            variant="ghost"
            disabled={api.pending}
            onClick={props.onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="lg"
            form={formID}
            disabled={
              !allowed ||
              api.pending ||
              !!problem ||
              !preview.data ||
              preview.isFetching ||
              !!preview.error
            }
          >
            {api.pending
              ? "Saving…"
              : fromFund
                ? `Record ${minor && !problem ? money(minor) : "payment"}`
                : "Save payment"}
          </Button>
        </div>
      }
    >
      <form
        id={formID}
        className="figma-expense-form expense-payment-form reservation-form"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void submit();
        }}
      >
        <fieldset
          disabled={api.pending}
          className="min-w-0 space-y-4 md:space-y-5"
        >
          {!fromFund && (
            <ExpenseSelect
              id={`${formID}-payer`}
              label="Who paid?"
              value={String(payer)}
              disabled={!props.participants}
              options={(props.participants ?? []).map((p) => ({
                value: String(p.user_id),
                label: expenseName(p),
              }))}
              onChange={(value) => {
                setPayer(Number(value));
                // Changing who paid must not switch the fund on by itself.
                setFundChoice(false);
                change();
              }}
            />
          )}
          <ExpenseAmountPanel
            inputID={`${formID}-amount`}
            label="Amount paid"
            currency={cost.currency}
          >
            <ExpensePriceField
              currency={props.currency}
              id={`${formID}-amount`}
              value={amount}
              required
              onChange={(e) => {
                setAmount(e.target.value);
                change();
              }}
            />
          </ExpenseAmountPanel>
          <div className="space-y-2">
            <Label htmlFor={`${formID}-date`}>Date paid</Label>
            <ExpenseDateField
              id={`${formID}-date`}
              min="0001-01-01"
              max="9999-12-31"
              value={date}
              required
              onChange={(e) => {
                setDate(e.target.value);
                change();
              }}
            />
          </div>
          {canUseFund && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[14px] border border-input bg-card px-4 py-3">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={fromFund}
                onChange={(e) => {
                  setFundChoice(e.target.checked);
                  change();
                }}
              />
              <span className="text-[15px] leading-5 font-medium">
                Pay from trip fund
              </span>
            </label>
          )}
          {preview.isFetching && (
            <p role="status" className="text-sm">
              Calculating what this covers…
            </p>
          )}
          {preview.data && fromFund && (
            <>
              <div className="sm:overflow-hidden sm:rounded-[16px] sm:border sm:bg-card">
                <table className="w-full text-sm leading-5 tabular-nums [&_td]:py-3 [&_td]:pl-3 [&_td]:text-right [&_th]:py-3 [&_th]:font-medium [&_th:not(:first-child)]:pl-3 [&_th:not(:first-child)]:text-right [&_tr:not(:last-child)]:border-b [&_thead_tr]:border-b! sm:[&_tr>:first-child]:pl-4 sm:[&_tr>:last-child]:pr-4">
                  <caption className="sr-only">From each member</caption>
                  <thead className="text-[13px] text-muted-foreground">
                    <tr>
                      {["Member", "Share", "Used", "Owes you"].map((label) => (
                        <th
                          key={label}
                          scope="col"
                          className={
                            label === "Member" ? "text-left" : undefined
                          }
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shares.map((s) => (
                      <tr key={s.user_id}>
                        <th
                          scope="row"
                          className="text-left text-[15px] [overflow-wrap:anywhere]"
                        >
                          {name(s.user_id)}
                        </th>
                        <td>
                          {money(
                            String(BigInt(s.used_minor) + BigInt(s.owes_minor)),
                          )}
                        </td>
                        <td>{money(s.used_minor)}</td>
                        <td>{money(s.owes_minor)}</td>
                      </tr>
                    ))}
                    {BigInt(preview.data.own_covered_minor) > 0n && (
                      <tr>
                        <th scope="row" className="text-left text-[15px]">
                          You
                        </th>
                        <td>{money(preview.data.own_covered_minor)}</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-1 rounded-xl bg-[var(--trip-sand)] p-3 text-[13px] leading-5 font-semibold [overflow-wrap:anywhere]">
                <p>
                  {money(String(used))} from the trip fund.
                  {short.length > 0 &&
                    ` ${list(short.map((s) => name(s.user_id)))} will owe you ${money(String(short.reduce((n, s) => n + BigInt(s.owes_minor), 0n)))}${short.length > 1 ? " in total" : ""}.`}
                </p>
                {BigInt(preview.data.business_remaining_minor) > 0n && (
                  <p>
                    {money(preview.data.business_remaining_minor)} still left on
                    the booking
                  </p>
                )}
              </div>
            </>
          )}
          {preview.data && !fromFund && (
            <ExpenseSummary>
              {BigInt(preview.data.own_covered_minor) > 0n && (
                <p>
                  Covers {name(payer)}’s own share:{" "}
                  {money(preview.data.own_covered_minor)}
                </p>
              )}
              {[
                ...new Set(
                  preview.data.reimbursements.map((s) => s.amount_minor),
                ),
              ].map((value) => {
                const group = preview.data!.reimbursements.filter(
                  (s) => s.amount_minor === value,
                );
                return (
                  <p className="font-bold text-primary" key={value}>
                    {list(group.map((s) => name(s.user_id)))}{" "}
                    {group.length > 1 ? "each owe" : "owes"} {name(payer)}{" "}
                    {money(value)}
                  </p>
                );
              })}
              <p>
                {BigInt(preview.data.business_remaining_minor) > 0n
                  ? `${money(preview.data.business_remaining_minor)} still left on the booking`
                  : "Booking fully paid"}
              </p>
            </ExpenseSummary>
          )}
          <p
            className={
              allowed ? "sr-only" : "text-sm leading-7 text-muted-foreground"
            }
          >
            Only a planner/editor can confirm a payment to the business.
          </p>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          {(validation || api.error || preview.error) && (
            <TripError error={validation ?? api.error ?? preview.error} />
          )}
        </fieldset>
      </form>
    </TripDialog>
  );
}
