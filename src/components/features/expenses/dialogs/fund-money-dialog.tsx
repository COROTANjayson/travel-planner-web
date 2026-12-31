"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { FundUseStep } from "@/components/features/expenses/dialogs/fund-use-step";
import { DetailRow } from "@/components/features/expenses/drawers/cost-editor/cost-step";
import { ExpenseAmountPanel } from "@/components/features/expenses/expense-amount-panel";
import {
  ExpenseDateField,
  ExpensePriceField,
} from "@/components/features/expenses/expense-fields";
import { ExpenseSelect } from "@/components/features/expenses/expense-forms";
import { fieldRequired } from "@/components/shared/field-required";
import { TripDialog } from "@/components/shared/trip-dialog";
import { expenseModalProps } from "@/components/shared/trip-dialog-variants";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import {
  expenseName,
  type ActivityLedger,
  type Currency,
  type ExpensePerson,
} from "@/lib/expenses";
import { expenseMoney, moneyInput, parseMoney } from "@/lib/money";
import {
  contributionLeft,
  fundMember,
  unpaidShare,
  type FundContribution,
  type FundInput,
  type TripFund,
} from "@/lib/trip-fund";

/** Add money a member gave, or correct it. "Use for" opens a second step. */
export function FundMoneyDialog({
  fund,
  record,
  ledger,
  members,
  currency,
  zone,
  pending,
  onSave,
  onDelete,
  onClose,
  finalFocus,
}: {
  fund: TripFund;
  /** The money being corrected. */
  record?: FundContribution;
  ledger: ActivityLedger;
  /** Who can give: never the holder. */
  members: ExpensePerson[];
  currency: Currency;
  zone: string;
  pending: boolean;
  onSave: (input: FundInput) => Promise<void>;
  onDelete: () => void;
  onClose: () => void;
  finalFocus: () => HTMLElement | null;
}) {
  const formID = useId();
  const [member, setMember] = useState(
    record?.member_user_id ?? (members.length === 1 ? members[0].user_id : 0),
  );
  const [amount, setAmount] = useState(
    record ? moneyInput(record.amount_minor, currency.decimals) : "",
  );
  const [date, setDate] = useState(
    () =>
      record?.given_on ??
      Temporal.Now.zonedDateTimeISO(zone).toPlainDate().toString(),
  );
  const [chosen, setChosen] = useState(record?.expense_ids ?? []);
  /** The "Use for" step's own ticks, until "Use these expenses". */
  const [draft, setDraft] = useState<number[] | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  useEffect(() => {
    if (failure) feedback.current?.focus();
  }, [failure]);
  const money = (value: string | bigint) =>
    expenseMoney(String(value), currency);
  const name = expenseName(members.find((p) => p.user_id === member));
  const spent = record
    ? BigInt(record.used_minor) + BigInt(record.returned_minor)
    : 0n;
  let minor = "";
  let problem = "";
  if (amount.trim())
    try {
      minor = parseMoney(amount, currency.decimals);
      if (BigInt(minor) <= 0n) problem = "Enter a positive amount.";
      else if (BigInt(minor) < spent)
        problem = `${money(spent)} was already used or returned.`;
    } catch (cause) {
      problem = (cause as Error).message;
    }
  const valid = !!minor && !problem;
  // What this member will have left once this is saved.
  const after =
    member && valid
      ? fundMember(fund, member).left -
        (record && record.member_user_id === member
          ? contributionLeft(record)
          : 0n) +
        BigInt(minor) -
        spent
      : undefined;
  const usable = ledger.expenses
    .filter(
      (e) =>
        e.currency === fund.currency &&
        e.shares.some((s) => s.user_id === member),
    )
    .map((expense) => ({
      expense,
      share: unpaidShare(expense, ledger, member),
    }))
    // An expense already ticked stays listed after it is paid.
    .filter((o) => o.share > 0n || chosen.includes(o.expense.id));
  async function submit() {
    if (pending || busy.current) return;
    // TripError only shows ApiError text; these messages are written for the user.
    const missing = !member
      ? "Choose who gave the money."
      : !amount.trim()
        ? "Enter an amount."
        : problem || (!date ? "Choose a date." : "");
    if (missing) return setFailure(new ApiError(422, missing));
    busy.current = true;
    setFailure(null);
    try {
      await onSave({
        member_user_id: member,
        amount_minor: minor,
        given_on: date,
        expense_ids: chosen,
      });
    } catch (cause) {
      setFailure(cause as Error);
    } finally {
      busy.current = false;
    }
  }
  const footerClass =
    "flex gap-3 max-sm:[&>*]:flex-1 sm:justify-end [&>[data-slot=button]]:justify-center!";
  const selected = usable.filter((o) => draft?.includes(o.expense.id));
  return (
    <TripDialog
      open
      {...expenseModalProps}
      finalFocus={finalFocus}
      title={
        draft
          ? "Use for which expenses?"
          : record
            ? "Edit money given"
            : "Add money to trip fund"
      }
      description={
        draft ? (valid ? `${name} · ${money(minor)}` : name) : undefined
      }
      busy={pending}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      footer={
        draft ? (
          <div className="grid gap-4">
            <p
              aria-live="polite"
              className="-mx-4 -mt-4 flex justify-between gap-3 bg-[var(--trip-sand)] px-4 py-3 text-sm leading-5 font-semibold tabular-nums md:-mx-6 md:px-6"
            >
              <span>
                {draft.length
                  ? `${draft.length} selected`
                  : "Any group expense"}
              </span>
              {draft.length > 0 && (
                <span>
                  {money(selected.reduce((n, o) => n + o.share, 0n))}
                  {valid && ` of ${money(minor)}`}
                </span>
              )}
            </p>
            <div className={footerClass}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDraft(null)}
              >
                Back
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  setChosen(draft);
                  setDraft(null);
                }}
              >
                Use these expenses
              </Button>
            </div>
          </div>
        ) : (
          <div className={footerClass}>
            {record && spent === 0n && (
              <Button
                type="button"
                variant="link"
                className="text-destructive sm:mr-auto"
                disabled={pending}
                onClick={onDelete}
              >
                Delete
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" size="lg" form={formID} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        )
      }
    >
      {draft ? (
        <FundUseStep
          options={usable}
          selected={draft}
          onChange={setDraft}
          money={money}
        />
      ) : (
        <form
          id={formID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            return submit();
          }}
        >
          <fieldset disabled={pending} className="min-w-0 space-y-5">
            <ExpenseSelect
              id={`${formID}-member`}
              label="Who gave the money?"
              required
              placeholder="Choose a person"
              value={member ? String(member) : ""}
              disabled={spent > 0n}
              options={members.map((p) => ({
                value: String(p.user_id),
                label: expenseName(p),
              }))}
              onChange={(value) => {
                const next = Number(value);
                setMember(next);
                // Another member may not share the expenses already ticked.
                setChosen((ids) =>
                  ids.filter((id) =>
                    ledger.expenses.some(
                      (e) =>
                        e.id === id && e.shares.some((s) => s.user_id === next),
                    ),
                  ),
                );
                setFailure(null);
              }}
            />
            <ExpenseAmountPanel
              inputID={`${formID}-amount`}
              required
              label="Amount given"
              currency={currency.code}
              footer={
                <p
                  aria-live="polite"
                  className={problem ? "text-[#ffd5ca]" : undefined}
                >
                  {problem ||
                    (after === undefined
                      ? "Enter what they gave you"
                      : `${name} will have ${money(after)} in the trip fund`)}
                </p>
              }
            >
              <ExpensePriceField
                id={`${formID}-amount`}
                required
                currency={currency}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFailure(null);
                }}
              />
            </ExpenseAmountPanel>
            <DetailRow
              id={`${formID}-use`}
              labelID={`${formID}-use-label`}
              aria-labelledby={`${formID}-use-label ${formID}-use`}
              label="Use for"
              value={
                chosen.length
                  ? `${chosen.length} ${chosen.length === 1 ? "expense" : "expenses"}`
                  : "Any group expense"
              }
              disabled={!member}
              onClick={() => {
                setFailure(null);
                setDraft(chosen);
              }}
            />
            <div className="space-y-2">
              <Label htmlFor={`${formID}-date`} className={fieldRequired}>
                Date
              </Label>
              <ExpenseDateField
                id={`${formID}-date`}
                required
                min="0001-01-01"
                max="9999-12-31"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setFailure(null);
                }}
              />
            </div>
            {failure && (
              <div ref={feedback} tabIndex={-1}>
                <TripError error={failure} />
              </div>
            )}
          </fieldset>
        </form>
      )}
    </TripDialog>
  );
}
