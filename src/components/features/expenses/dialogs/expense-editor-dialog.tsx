"use client";

import type { ComponentProps, Dispatch, SetStateAction } from "react";
import {
  ActivityExpenseForm,
  type ExpenseEditor,
} from "@/components/features/expenses/activity-expense-form/activity-expense-form";
import { TripDialog } from "@/components/shared/trip-dialog";
import { expenseModalProps } from "@/components/shared/trip-dialog-variants";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import type { useExpensesApi } from "@/lib/expenses";
import type { Participant } from "@/lib/memberships";
import type { Trip } from "@/lib/trips";

type FormProps = ComponentProps<typeof ActivityExpenseForm>;

export function ExpenseEditorDialog({
  editing,
  editor,
  setEditor,
  useCostEditor,
  activityID,
  activityTitle,
  options,
  pickActivities,
  people,
  participants,
  current,
  trip,
  data,
  currencies,
  api,
  writable,
  revision,
  setRevision,
  localError,
  setLocalError,
  save,
  close,
  finalFocus,
}: {
  editing: ExpenseEditor | null;
  editor: ExpenseEditor | null;
  setEditor: (editor: ExpenseEditor | null) => void;
  useCostEditor: boolean;
  activityID: string;
  activityTitle: string;
  options: FormProps["activities"];
  pickActivities?: FormProps["pickActivities"];
  people: FormProps["people"];
  participants?: Participant[];
  current?: Participant;
  trip: Trip;
  data?: FormProps["ledger"];
  currencies?: FormProps["currencies"];
  api: Pick<
    ReturnType<typeof useExpensesApi>,
    "pending" | "error" | "get" | "refresh" | "reset"
  >;
  writable: boolean;
  revision: number;
  setRevision: Dispatch<SetStateAction<number>>;
  localError: Error | null;
  setLocalError: (error: Error | null) => void;
  save: FormProps["onSave"];
  close: () => void;
  finalFocus: ComponentProps<typeof TripDialog>["finalFocus"];
}) {
  const loanRepayment =
    editing?.type === "repayment" &&
    !!editing.debt?.loan_id &&
    !editing.receipt;
  // Figma "Add money I lent": only the Expenses page passes activities to pick, and
  // only to lend. `editing` clears before the closing animation, so don't read it here.
  const lentModal = !!pickActivities;
  async function reload() {
    if (!editing) return;
    try {
      if (editing.cost) {
        const latest = await api.get("expenses", editing.cost.id);
        setEditor({ ...editing, cost: latest as typeof editing.cost });
      }
      if (editing.payment) {
        const latest = await api.get("expense_payments", editing.payment.id);
        setEditor({ ...editing, payment: latest as typeof editing.payment });
      }
      if (editing.receipt) {
        const latest = await api.get("settlements", editing.receipt.id);
        setEditor({ ...editing, receipt: latest as typeof editing.receipt });
      }
      await api.refresh();
      setRevision((n) => n + 1);
      setLocalError(null);
      api.reset();
    } catch (cause) {
      setLocalError(cause as Error);
    }
  }
  return (
    <TripDialog
      mobilePresentation={
        lentModal ? expenseModalProps.mobilePresentation : undefined
      }
      className={
        lentModal
          ? expenseModalProps.className
          : editing?.type === "loan" || loanRepayment
            ? "expense-editor-dialog bg-background [&_.ledger-form]:mx-auto [&_.ledger-form]:max-w-lg [&_.expense-form-actions]:border-0"
            : "expense-editor-dialog"
      }
      backdropClassName="bg-black/60"
      headerClassName={
        lentModal
          ? expenseModalProps.headerClassName
          : loanRepayment
            ? "items-center py-3!"
            : undefined
      }
      bodyClassName={
        lentModal
          ? `${expenseModalProps.bodyClassName} pb-0 md:pb-0`
          : loanRepayment
            ? "[&_.expense-form-actions]:pb-8 [&_.expense-form-actions]:bg-transparent"
            : undefined
      }
      open={!!editing && (editing.type !== "cost" || !useCostEditor)}
      title={
        lentModal
          ? "Add money I lent"
          : editing?.type === "cost"
            ? editing.cost
              ? "Edit expense"
              : "Add expense"
            : editing?.type === "loan"
              ? "Record money lent"
              : editing?.type === "payment"
                ? "Record booking payment"
                : editing?.receipt
                  ? "Correct receipt"
                  : editing?.debt?.loan_id
                    ? "Confirm money received"
                    : "Mark as paid"
      }
      description={
        loanRepayment || lentModal ? undefined : activityTitle || undefined
      }
      busy={api.pending}
      disablePointerDismissal
      finalFocus={finalFocus}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      {editing &&
        (editing.type !== "cost" || !useCostEditor) &&
        data &&
        currencies &&
        current && (
          <>
            <ActivityExpenseForm
              key={`${revision}-${editing.type}-${editing.cost?.id ?? "new"}-${editing.memberID ?? ""}-${editing.payment?.id ?? ""}-${editing.receipt?.id ?? ""}-${editing.debt?.payment_id ?? editing.debt?.loan_id ?? ""}-${editing.debt?.from_user_id ?? ""}`}
              editor={editing}
              simpleRepayment={loanRepayment}
              activityID={activityID}
              activities={options}
              pickActivities={pickActivities}
              people={people}
              currencies={currencies}
              userID={current.user_id}
              currentUserIDs={participants?.map((p) => p.user_id)}
              zone={trip.time_zone}
              ledger={data}
              pending={api.pending || !writable}
              error={api.error}
              onDirty={() => {
                if (!editor) setEditor(editing);
              }}
              onSave={save}
              onCancel={close}
              onReload={reload}
            />
            {localError && <TripError error={localError} />}
            {api.error instanceof ApiError && api.error.status === 409 && (
              <Button variant="outline" onClick={reload}>
                Reload latest record
              </Button>
            )}
          </>
        )}
    </TripDialog>
  );
}
