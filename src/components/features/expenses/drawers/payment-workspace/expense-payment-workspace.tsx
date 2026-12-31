"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/api";
import { expenseMoney } from "@/lib/money";
import {
  expenseName,
  type Currency,
  type Expense,
  type PaymentStatus,
} from "@/lib/expenses";
import type { Participant } from "@/lib/memberships";
import type { Trip } from "@/lib/trips";
import { ExpensePaymentForm } from "@/components/features/expenses/drawers/payment-workspace/expense-payment-form";
import { MemberPaymentModal } from "@/components/features/expenses/drawers/payment-workspace/member-payment-modal";
import {
  BookingLine,
  PaymentListScreen,
} from "@/components/features/expenses/drawers/payment-workspace/payment-list-screen";
import { drawerHeading } from "@/components/features/expenses/card-row";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";

export type Context = {
  finalFocus?: () => HTMLElement | null;
  trip: Trip;
  cost: Expense;
  currency: Currency;
  current?: Participant;
  participants?: Participant[];
  onBack: () => void;
  backLabel?: string;
  onFailure: (error: Error) => void | Promise<void>;
};
/** The trip Expenses page shows the whole expense around its payments. */
export type ExpenseDetailSlots = {
  badge: ReactNode;
  description: string;
  /** `booking` is the booking status line, once payments load. */
  intro: (booking?: ReactNode) => ReactNode;
  after: (status: PaymentStatus) => ReactNode;
  footer: ReactNode;
  initialScreen?: Screen;
};
/** The modal open over the list: a member's payments or the booking payment. */
export type Screen = number | "reservation" | null;
/** One expense's payments, shared by every view that opens its payment modals. */
export function usePaymentStatus(tripID: number, costID: number) {
  const read = useApi();
  return useQuery({
    queryKey: ["trip", tripID, "expense-status", costID],
    queryFn: ({ signal }) =>
      read<PaymentStatus>(
        `/api/v1/trips/${tripID}/expenses/${costID}/payment-status`,
        { signal },
      ),
    retry: false,
  });
}
/** Follows the recorded payments, so an undo or change starts a modal fresh. */
export const recordedKey = (data: PaymentStatus) =>
  `${data.payments.map((p) => `${p.id}.${p.version}`).join()}:${data.receipts.map((s) => `${s.id}.${s.version}`).join()}`;
export function ExpensePaymentWorkspace(
  props: Context & { details?: ExpenseDetailSlots },
) {
  const { trip, cost, current, currency, details } = props;
  const query = usePaymentStatus(trip.id, cost.id);
  const [screen, setScreen] = useState<Screen>(details?.initialScreen ?? null);
  // The modals sit over this drawer, so they return focus inside it.
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const openScreen = (next: Screen) => {
    setOpener(document.activeElement as HTMLElement);
    setScreen(next);
  };
  const backToDrawer = () => (opener?.isConnected ? opener : null);
  const data = query.data;
  const editor = current?.role === "owner" || current?.role === "editor";
  const money = (value: string) => expenseMoney(value, currency);
  const name = (id: number) =>
    expenseName(data?.people.find((p) => p.user_id === id));
  // Tapping a member opens their payment modal over this drawer.
  const form =
    screen &&
    data &&
    (screen !== "reservation" ? (
      <MemberPaymentModal
        key={`${screen}:${recordedKey(data)}`}
        {...props}
        finalFocus={backToDrawer}
        status={data}
        user={screen}
        onClose={() => setScreen(null)}
      />
    ) : (
      <ExpensePaymentForm
        {...props}
        finalFocus={backToDrawer}
        status={data}
        onClose={() => setScreen(null)}
      />
    ));
  const canReserve =
    !!data && editor && BigInt(data.business_remaining_minor) > 0n;
  return (
    <>
      <TripDialog
        open
        finalFocus={props.finalFocus}
        focusTitleOnChange
        presentation="detail"
        mobilePresentation={details ? "tall-sheet" : undefined}
        className="activity-details-dialog expense-flow-dialog"
        variant="expense"
        backLabel={props.backLabel ?? "Back to activity"}
        onBack={props.onBack}
        backdropClassName="bg-black/60"
        title={cost.description}
        titleAccessory={details?.badge}
        description={
          details?.description ??
          `${money(cost.amount_minor)} · ${cost.shares.length} ${cost.shares.length === 1 ? "person" : "people"}`
        }
        bodyClassName={details ? "space-y-4 md:space-y-5" : undefined}
        footerClassName={details ? "border-t pt-4 pb-4" : undefined}
        footer={details?.footer}
        onOpenChange={(open) => {
          if (!open) props.onBack();
        }}
      >
        {details?.intro(
          data && (
            <BookingLine
              data={data}
              cost={cost}
              money={money}
              onRecord={
                canReserve ? () => openScreen("reservation") : undefined
              }
            />
          ),
        )}
        {query.isPending && <p role="status">Loading payments…</p>}
        {query.error && (
          <TripError error={query.error} retry={() => void query.refetch()} />
        )}
        {data && (
          <PaymentListScreen
            data={data}
            cost={cost}
            money={money}
            name={name}
            canReserve={canReserve}
            setScreen={openScreen}
            heading={details && <h3 className={drawerHeading}>Who’s in</h3>}
            showBooking={!details}
            payable={
              details &&
              ((row) =>
                (editor && BigInt(row.business_remaining_minor) > 0n) ||
                (current?.role !== "viewer" &&
                  row.reimbursements.some(
                    (d) =>
                      d.to_user_id === current?.user_id &&
                      BigInt(d.amount_minor) > 0n,
                  )))
            }
          />
        )}
        {data && details?.after(data)}
      </TripDialog>
      {form}
    </>
  );
}
