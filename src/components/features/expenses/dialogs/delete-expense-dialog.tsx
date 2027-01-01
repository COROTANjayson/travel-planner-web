"use client";

import { useRef, useState, type ComponentProps } from "react";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Expense } from "@/lib/expenses";
import { useTripFund } from "@/lib/trip-fund";

export function DeleteExpenseDialog({
  cost,
  hasPayments,
  isEditor,
  available,
  pending,
  money,
  onDelete,
  onClose,
  finalFocus,
}: {
  cost: Expense;
  hasPayments: boolean;
  isEditor: boolean;
  available: boolean;
  pending: boolean;
  money: (amount: string | bigint, currency: string) => string;
  onDelete: () => Promise<void>;
  onClose: () => void;
  finalFocus: ComponentProps<typeof AlertDialogContent>["finalFocus"];
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [error, setError] = useState<Error | null>(null);
  const blocked = !isEditor || !available;
  const setAside = useTripFund(cost.trip_id, !blocked).data?.contributions.some(
    (c) => c.expense_ids.includes(cost.id),
  );
  const explanation = !available
    ? "This expense is no longer available. Refresh the list to see the latest expenses."
    : !isEditor
      ? "Only trip owners and editors can delete expenses."
      : hasPayments
        ? "This removes the expense, its recorded payments and linked reimbursements from the trip’s balances. This cannot be undone."
        : "This removes the expense and its planned shares for everyone on this trip. This cannot be undone.";
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending && !busy.current) onClose();
      }}
    >
      <AlertDialogContent
        tripSheet
        initialFocus={cancel}
        finalFocus={finalFocus}
        aria-busy={pending}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {blocked ? "Expense can’t be deleted" : "Delete this expense?"}
          </AlertDialogTitle>
          <AlertDialogDescription>{explanation}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2 px-4 pb-5 md:px-6 [overflow-wrap:anywhere]">
          <p className="font-semibold">{cost.description}</p>
          <p className="text-sm text-muted-foreground">
            Total {money(cost.amount_minor, cost.currency)} ·{" "}
            {cost.shares.length}{" "}
            {cost.shares.length === 1 ? "person" : "people"} ·{" "}
            {hasPayments ? "Payments recorded" : "No payments recorded"}
          </p>
          {setAside && !blocked && (
            <p className="text-sm leading-5">
              Money set aside for this expense stays in the trip fund.
            </p>
          )}
          {error && <TripError error={error} />}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel
            ref={cancel}
            disabled={pending}
            className="min-h-11"
          >
            {blocked ? "Close" : "Cancel"}
          </AlertDialogCancel>
          {!blocked && (
            <Button
              variant="destructive"
              disabled={pending}
              size="lg"
              onClick={async () => {
                if (pending || busy.current) return;
                busy.current = true;
                setError(null);
                try {
                  await onDelete();
                } catch (cause) {
                  setError(cause as Error);
                } finally {
                  busy.current = false;
                }
              }}
            >
              {pending ? "Deleting…" : error ? "Try again" : "Delete expense"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
