"use client";

import { useRef, useState, type ReactNode } from "react";
import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { useAddPill } from "@/components/features/expenses/add-pill";
import { ConfirmRemovalDialog } from "@/components/features/expenses/dialogs/confirm-removal-dialog";
import { FundMoneyDialog } from "@/components/features/expenses/dialogs/fund-money-dialog";
import { ReturnMoneyDialog } from "@/components/features/expenses/dialogs/return-money-dialog";
import { FundMemberDetails } from "@/components/features/expenses/drawers/fund-member-details";
import {
  expenseListClass,
  rowAmountClass,
  rowButtonClass,
  rowDetailClass,
  rowNameClass,
  rowStatusClass,
} from "@/components/features/expenses/expense-list-parts";
import {
  ExpensesHeading,
  type HeadingProps,
} from "@/components/features/expenses/mode-switch";
import type { Context } from "@/components/features/expenses/use-finance";
import { Button } from "@/components/ui/button";
import {
  expenseName,
  tripPeople,
  type ActivityLedger,
  type Currency,
} from "@/lib/expenses";
import { moneyIn } from "@/lib/money";
import {
  fundLeft,
  fundMember,
  fundMembers,
  fundPurpose,
  useTripFundApi,
  type FundContribution,
  type TripFund as Fund,
} from "@/lib/trip-fund";

/** Money members gave ahead to one holder. Everyone sees it; only the holder changes it. */
export function TripFund({
  headingRef,
  onModeChange,
  title,
  figures,
  errors,
  fund,
  ledger,
  currencies,
  ...context
}: Context &
  HeadingProps & {
    /** Parts of the page that couldn't load, with their retries. */
    errors: ReactNode;
    fund: Fund;
    ledger: ActivityLedger;
    currencies: Currency[];
  }) {
  const { trip, participants, current, onFailure } = context;
  const api = useTripFundApi(trip.id, onFailure);
  const me = current?.user_id ?? 0;
  const canManage =
    (current?.role === "owner" || current?.role === "editor") &&
    (!fund.holder_user_id || fund.holder_user_id === me);
  const [open, setOpen] = useState(0);
  const [editing, setEditing] = useState<{ id?: number } | null>(null);
  const [returning, setReturning] = useState(false);
  const [removing, setRemoving] = useState<FundContribution | null>(null);
  const key = useRef("");
  const trigger = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement | null>(null);
  const pill = useAddPill("Add money");
  const people = tripPeople([...ledger.people, ...fund.people], participants);
  const name = (id: number) =>
    expenseName(people.find((p) => p.user_id === id));
  const money = moneyIn(currencies);
  const amount = (value: string | bigint) => money(value, fund.currency);
  const members = fundMembers(
    fund,
    (participants ?? []).map((p) => p.user_id),
  );
  const given = members.reduce((n, m) => n + m.given, 0n);
  const used = members.reduce((n, m) => n + m.used, 0n);
  const gave = members.filter((m) => m.given > 0n).length;
  const empty = !fund.contributions.length;
  const record = fund.contributions.find((c) => c.id === editing?.id);
  const opened = open ? fundMember(fund, open) : undefined;

  function edit(id?: number) {
    trigger.current = document.activeElement as HTMLElement;
    key.current = crypto.randomUUID();
    setEditing({ id });
  }
  const back = () =>
    trigger.current?.isConnected
      ? trigger.current
      : addButton.current?.isConnected
        ? addButton.current
        : headingRef.current;
  return (
    <>
      <ExpensesHeading
        headingRef={headingRef}
        mode="fund"
        onModeChange={onModeChange}
        title={title}
        figures={figures}
        actions={
          canManage &&
          !empty && (
            <Button size="lg" onClick={() => edit()}>
              <PlusIcon aria-hidden="true" />
              Add money
            </Button>
          )
        }
        label="Trip fund totals"
        groups={[
          {
            currency: fund.currency,
            cells: [
              [
                "Left in the trip fund",
                amount(fundLeft(fund)),
                undefined,
                given > 0n ? `${amount(used)} used of ${amount(given)}` : "",
              ],
              ["Money given", amount(given)],
              ["Paid from it", amount(used)],
              ["Members who gave", `${gave} of ${members.length}`],
            ],
          },
        ]}
      />
      {errors}
      {empty ? (
        <div className="grid justify-items-center gap-3 rounded-[16px] border bg-card px-5 py-8 text-center">
          <p className="text-base leading-[22px] font-semibold">
            No money in the trip fund yet
          </p>
          {canManage && (
            <Button ref={addButton} variant="outline" onClick={() => edit()}>
              <PlusIcon aria-hidden="true" />
              Add money
            </Button>
          )}
        </div>
      ) : (
        <ul aria-label="Trip fund" className={expenseListClass}>
          {members.map((m) => (
            <li
              key={m.user_id}
              className="relative flex min-h-16 items-center gap-3 py-3.5 [overflow-wrap:anywhere]"
            >
              <button
                type="button"
                data-fund-row={m.user_id}
                className={rowButtonClass}
                aria-haspopup="dialog"
                aria-label={`View ${name(m.user_id)}’s money`}
                onClick={() => setOpen(m.user_id)}
              />
              <span className="pointer-events-none grid min-w-0 flex-1 gap-0.5">
                <span className={rowNameClass}>{name(m.user_id)}</span>
                <span className={rowDetailClass}>
                  {m.given > 0n
                    ? fundPurpose(m.contributions)
                    : m.contributions.length
                      ? "All returned"
                      : "Nothing given yet"}
                </span>
              </span>
              <span className="pointer-events-none grid max-w-[50%] gap-0.5 text-right">
                <span
                  className={`${rowAmountClass} ${m.given > 0n ? "" : "text-muted-foreground"}`}
                >
                  {amount(m.left)}
                  {m.given > 0n && " left"}
                </span>
                {m.given > 0n && (
                  <span className={`${rowStatusClass} text-muted-foreground`}>
                    of {amount(m.given)}
                  </span>
                )}
              </span>
              <CaretRightIcon
                aria-hidden="true"
                className="pointer-events-none size-4 text-muted-foreground max-md:hidden"
              />
            </li>
          ))}
        </ul>
      )}
      {canManage && !empty && (
        <div className="mobile-add-activity fixed right-[max(1.25rem,env(safe-area-inset-right,0px))] bottom-[var(--app-bottom)] z-30 md:hidden">
          <Button className={pill.className} onClick={() => edit()}>
            {pill.content}
          </Button>
        </div>
      )}
      {opened && (
        <FundMemberDetails
          member={opened}
          name={name(opened.user_id)}
          isMe={opened.user_id === me}
          ledger={ledger}
          money={amount}
          canManage={canManage}
          pending={api.pending}
          onEdit={edit}
          onReturn={() => {
            trigger.current = document.activeElement as HTMLElement;
            key.current = crypto.randomUUID();
            setReturning(true);
          }}
          onBack={() => setOpen(0)}
          finalFocus={() =>
            document.querySelector<HTMLElement>(
              `[data-fund-row="${opened.user_id}"]`,
            ) ?? headingRef.current
          }
        />
      )}
      {editing && (!editing.id || record) && (
        <FundMoneyDialog
          fund={fund}
          record={record}
          ledger={ledger}
          members={people.filter(
            (p) =>
              p.user_id === record?.member_user_id ||
              (p.user_id !== me &&
                participants?.some((m) => m.user_id === p.user_id)),
          )}
          currency={
            currencies.find((c) => c.code === fund.currency) ?? {
              code: fund.currency,
              decimals: 2,
            }
          }
          zone={trip.time_zone}
          pending={api.pending}
          onSave={async (input) => {
            if (await api.save(input, record, key.current)) setEditing(null);
          }}
          onDelete={() => record && setRemoving(record)}
          onClose={() => setEditing(null)}
          finalFocus={back}
        />
      )}
      {returning && opened && (
        <ReturnMoneyDialog
          member={opened}
          name={name(opened.user_id)}
          currency={
            currencies.find((c) => c.code === fund.currency) ?? {
              code: fund.currency,
              decimals: 2,
            }
          }
          zone={trip.time_zone}
          pending={api.pending}
          onSave={async (input) => {
            if (await api.giveBack(input, key.current)) setReturning(false);
          }}
          onClose={() => setReturning(false)}
          finalFocus={back}
        />
      )}
      {removing && (
        <ConfirmRemovalDialog
          title="Delete this money?"
          description="This removes it from the trip fund for everyone. This cannot be undone."
          summary={`${name(removing.member_user_id)} · ${amount(removing.amount_minor)}`}
          confirmLabel="Delete money"
          pending={api.pending}
          onConfirm={async () => {
            // The latest version: the list may have refreshed since this opened.
            const latest = fund.contributions.find((c) => c.id === removing.id);
            if (await api.remove(latest ?? removing)) {
              setRemoving(null);
              setEditing(null);
            }
          }}
          onClose={() => setRemoving(null)}
          finalFocus={back}
        />
      )}
    </>
  );
}
