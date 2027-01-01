"use client";

import { useId, useRef, useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { ExpenseAmountPanel } from "@/components/features/expenses/expense-amount-panel";
import {
  ExpenseDateField,
  ExpensePriceField,
} from "@/components/features/expenses/expense-fields";
import { fieldRequired } from "@/components/shared/field-required";
import { TripDialog } from "@/components/shared/trip-dialog";
import { expenseModalProps } from "@/components/shared/trip-dialog-variants";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Currency } from "@/lib/expenses";
import { expenseMoney, moneyInput, parseMoney } from "@/lib/money";
import type { FundMember, FundReturnInput } from "@/lib/trip-fund";

/** The holder gives a member back some or all of what they have left. */
export function ReturnMoneyDialog({
  member,
  name,
  currency,
  zone,
  pending,
  onSave,
  onClose,
  finalFocus,
}: {
  member: FundMember;
  name: string;
  currency: Currency;
  zone: string;
  pending: boolean;
  onSave: (input: FundReturnInput) => Promise<void>;
  onClose: () => void;
  finalFocus: () => HTMLElement | null;
}) {
  const formID = useId();
  const [amount, setAmount] = useState(
    moneyInput(member.left.toString(), currency.decimals),
  );
  const [date, setDate] = useState(() =>
    Temporal.Now.zonedDateTimeISO(zone).toPlainDate().toString(),
  );
  const [failure, setFailure] = useState<Error | null>(null);
  const busy = useRef(false);
  const money = (value: bigint) => expenseMoney(value.toString(), currency);
  let minor = "";
  let problem = "";
  try {
    minor = parseMoney(amount, currency.decimals);
    if (BigInt(minor) <= 0n) problem = "Enter a positive amount.";
    else if (BigInt(minor) > member.left)
      problem = `Enter at most ${money(member.left)}.`;
  } catch (cause) {
    problem = (cause as Error).message;
  }
  async function submit() {
    if (pending || busy.current || problem || !date) return;
    busy.current = true;
    setFailure(null);
    try {
      await onSave({
        member_user_id: member.user_id,
        amount_minor: minor,
        returned_on: date,
      });
    } catch (cause) {
      setFailure(cause as Error);
    } finally {
      busy.current = false;
    }
  }
  return (
    <TripDialog
      open
      {...expenseModalProps}
      finalFocus={finalFocus}
      title="Return money"
      description={`${name} · ${money(member.left)} left`}
      busy={pending}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      footer={
        <div className="flex gap-3 max-sm:[&>*]:flex-1 sm:justify-end [&>[data-slot=button]]:justify-center!">
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="lg"
            form={formID}
            disabled={pending || !!problem || !date}
          >
            {pending ? "Saving…" : "Return money"}
          </Button>
        </div>
      }
    >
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
          <ExpenseAmountPanel
            inputID={`${formID}-amount`}
            required
            label="Amount returned"
            currency={currency.code}
            footer={
              <p
                aria-live="polite"
                className={problem ? "text-[#ffd5ca]" : undefined}
              >
                {problem ||
                  `${name} will have ${money(member.left - BigInt(minor))} in the trip fund`}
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
          {failure && <TripError error={failure} />}
        </fieldset>
      </form>
    </TripDialog>
  );
}
