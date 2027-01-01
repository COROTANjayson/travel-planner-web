"use client";

import { useRef, useState, type ReactNode } from "react";
import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import type { ExpenseEditor } from "@/components/features/expenses/activity-expense-form/activity-expense-form";
import { DeleteExpenseDialog } from "@/components/features/expenses/dialogs/delete-expense-dialog";
import { ExpenseEditorDialog } from "@/components/features/expenses/dialogs/expense-editor-dialog";
import { ExpenseCostEditor } from "@/components/features/expenses/drawers/cost-editor/expense-cost-editor";
import { GroupExpenseDetails } from "@/components/features/expenses/drawers/group-expense-details";
import { MemberBalanceDetails } from "@/components/features/expenses/drawers/member-balance-details";
import type { Screen } from "@/components/features/expenses/drawers/payment-workspace/expense-payment-workspace";
import {
  activityPlace,
  ExpenseEmpty,
  ExpenseFilters,
  balancesChipClass,
} from "@/components/features/expenses/expense-list-parts";
import {
  ExpensesHeading,
  type HeadingProps,
} from "@/components/features/expenses/mode-switch";
import { GroupExpenseList } from "@/components/features/expenses/group-expense-list";
import { BalancesList } from "@/components/features/expenses/balances-list";
import { useAddPill } from "@/components/features/expenses/add-pill";
import type {
  Context,
  useFinance,
} from "@/components/features/expenses/use-finance";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { uncovered } from "@/lib/activity-expenses";
import { ApiError } from "@/lib/api";
import {
  groupFilters,
  groupRows,
  groupTotals,
  matchesGroup,
  memberBalances,
  type GroupFilter,
} from "@/lib/expense-views";
import {
  expenseName,
  isUnlinked,
  tripPeople,
  type ActivityLedger,
  type Currency,
  type Expense,
  type ExpenseInput,
  type TransactionInput,
} from "@/lib/expenses";
import type { Activity } from "@/lib/itinerary";
import { moneyIn } from "@/lib/money";

/** Past this many expenses, the list gets a search field. */
const searchFrom = 9;

/** The shared ledger's expenses, whoever they were split between. */
export function GroupExpenses({
  headingRef,
  onModeChange,
  title,
  figures,
  errors,
  ledger,
  activities,
  currencies,
  api,
  filter,
  setFilter,
  initialOpenID,
  onCloseExpense,
  ...context
}: Context &
  HeadingProps & {
    /** Parts of the page that couldn't load, with their retries. */
    errors: ReactNode;
    ledger: ActivityLedger;
    activities: Activity[];
    currencies: Currency[];
    api: ReturnType<typeof useFinance>["api"];
    filter: GroupFilter;
    setFilter: (filter: GroupFilter) => void;
    initialOpenID?: number;
    onCloseExpense?: () => void;
  }) {
  const { trip, participants, current, onFailure } = context;
  const isEditor = current?.role === "owner" || current?.role === "editor";
  const me = current?.user_id ?? 0;
  const [open, setOpen] = useState<{ id: number; screen?: Screen } | null>(
    initialOpenID ? { id: initialOpenID } : null,
  );
  const [editing, setEditing] = useState<{ cost?: Expense } | null>(null);
  const [legacy, setLegacy] = useState<ExpenseEditor | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [revision, setRevision] = useState(0);
  const [balances, setBalances] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [balance, setBalance] = useState<{
    user: number;
    currency: string;
  } | null>(null);
  const [localError, setLocalError] = useState<Error | null>(null);
  const key = useRef("");
  const trigger = useRef<HTMLElement | null>(null);
  // A deleted row can still be in the page while its dialog closes.
  const removed = useRef(0);
  const selectedFilter = useRef<HTMLButtonElement | null>(null);
  const seeBalances = useRef<HTMLButtonElement | null>(null);
  const people = tripPeople(ledger.people, participants);
  const name = (id: number) =>
    expenseName(people.find((p) => p.user_id === id));
  const money = moneyIn(currencies);
  const all = groupRows(ledger, me);
  const pill = useAddPill();
  const searchable = all.length >= searchFrom;
  const term = searchable && !balances ? search.trim().toLowerCase() : "";
  const rows = all.filter(
    (row) =>
      matchesGroup(filter, row) &&
      row.expense.description.toLowerCase().includes(term),
  );
  const counts = Object.fromEntries(
    (Object.keys(groupFilters) as GroupFilter[]).map((f) => [
      f,
      all.filter((row) => matchesGroup(f, row)).length,
    ]),
  );
  const opened = open && ledger.expenses.find((e) => e.id === open.id);
  const latestDeleting = ledger.expenses.find((e) => e.id === deleting?.id);
  const rowOf = (id?: number) =>
    id && id !== removed.current
      ? document.querySelector<HTMLElement>(`[data-expense-row="group-${id}"]`)
      : null;
  // The row may have left the list or the filter by the time a dialog closes.
  const focusBack = (id?: number) =>
    rowOf(id) ??
    (trigger.current?.isConnected ? trigger.current : null) ??
    selectedFilter.current ??
    headingRef.current;

  // Dialogs opened from inside a drawer return to it rather than to the list.
  const returnTo = (id?: number) =>
    trigger.current?.isConnected ? trigger.current : focusBack(id);

  // A menu's own items are gone once it closes, so the row takes focus back.
  function edit(cost?: Expense, fromMenu = false) {
    trigger.current = fromMenu ? null : (document.activeElement as HTMLElement);
    key.current = crypto.randomUUID();
    api.reset();
    setLocalError(null);
    // Costs saved with their payer, before payments were separate, keep their form.
    if (cost?.payer_user_id && !cost.activity_id && !cost.prep_task_name)
      setLegacy({ type: "cost", cost });
    else setEditing({ cost });
  }
  function close() {
    if (api.pending) return;
    setEditing(null);
    setLegacy(null);
    key.current = "";
    api.reset();
  }
  async function save(input: ExpenseInput | TransactionInput, cost?: Expense) {
    if (!isEditor)
      throw new ApiError(403, "Only a planner/editor can manage costs.");
    const saved = await api.saveExpense(
      input as ExpenseInput,
      cost,
      key.current,
    );
    if (!saved) return;
    key.current = "";
    setEditing(null);
    setLegacy(null);
  }
  function pay(cost: Expense) {
    const left = uncovered(cost, ledger).reduce(
      (n, s) => n + BigInt(s.amount_minor),
      0n,
    );
    // Once the business is paid, only each recipient can record repayments.
    setOpen({ id: cost.id, screen: left > 0n ? "reservation" : null });
  }
  function remove(cost: Expense, fromMenu = false) {
    if (!isEditor || api.pending) return;
    trigger.current = fromMenu ? null : (document.activeElement as HTMLElement);
    api.reset();
    setDeleting(cost);
  }
  async function confirmRemoval() {
    if (api.pending || !deleting) return;
    if (!isEditor)
      throw new ApiError(
        403,
        "You no longer have permission to delete expenses.",
      );
    if (!latestDeleting)
      throw new ApiError(404, "This expense is no longer available.");
    const index = rows.findIndex((r) => r.expense.id === latestDeleting.id);
    const next = rows[index + 1] ?? rows[index - 1];
    const saved = await api.remove("expenses", latestDeleting);
    if (!saved) return;
    removed.current = latestDeleting.id;
    trigger.current = rowOf(next?.expense.id);
    setOpen(null);
    setDeleting(null);
  }
  const add = (label: string, outline = false) =>
    isEditor && (
      <Button
        variant={outline ? "outline" : "default"}
        size={outline ? "default" : "lg"}
        onClick={() => edit()}
      >
        <PlusIcon aria-hidden="true" />
        {label}
      </Button>
    );
  return (
    <>
      <ExpensesHeading
        headingRef={headingRef}
        mode="group"
        onModeChange={onModeChange}
        title={title}
        figures={figures}
        actions={all.length > 0 && add("Add expense")}
        label="Group totals"
        groups={
          all.length
            ? groupTotals(ledger, me).map((t) => ({
                currency: t.currency,
                cells: [
                  [
                    "Balance",
                    money(t.balance, t.currency),
                    undefined,
                    t.balance > 0n
                      ? `${money(t.vendors, t.currency)} to vendors · ${money(t.members, t.currency)} to members`
                      : "",
                  ],
                  ["Total expenses", money(t.total, t.currency)],
                  ["Total paid", money(t.paid, t.currency)],
                  ["Your share", money(t.share, t.currency)],
                ],
              }))
            : [
                {
                  currency: trip.currency,
                  cells: [
                    ["Balance", money(0n, trip.currency)],
                    ["Total expenses", money(0n, trip.currency)],
                    ["Total paid", money(0n, trip.currency)],
                    ["Your share", money(0n, trip.currency)],
                  ],
                },
              ]
        }
      />
      {errors}
      {all.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0">
            <ExpenseFilters
              options={groupFilters}
              value={filter}
              onChange={(next) => {
                setBalances(false);
                setFilter(next);
              }}
              selectedRef={selectedFilter}
              inactive={balances}
              counts={counts}
            />
          </div>
          <Button
            ref={seeBalances}
            type="button"
            variant="ghost"
            aria-pressed={balances}
            className={balancesChipClass}
            onClick={() => setBalances((on) => !on)}
          >
            See balances
          </Button>
          {searchable && !balances && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden"
                aria-label="Search expenses"
                aria-expanded={searchOpen}
                onClick={() => {
                  // Folding the field away also drops what it was filtering by.
                  if (searchOpen) setSearch("");
                  setSearchOpen(!searchOpen);
                }}
              >
                <MagnifyingGlassIcon aria-hidden="true" />
              </Button>
              <SearchField
                aria-label="Search expenses"
                placeholder="Search expenses"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={`max-md:basis-full md:ml-auto md:w-[280px] ${searchOpen ? "" : "max-md:hidden"}`}
              />
            </>
          )}
        </div>
      )}
      <p role="status" className="sr-only">
        {all.length > 0 &&
          `${rows.length} of ${all.length} group expenses shown`}
      </p>
      {balances ? (
        <BalancesList
          wording="group"
          groups={memberBalances(
            ledger,
            people.map((p) => p.user_id),
          )}
          name={name}
          money={money}
          me={me}
          onOpen={(user, currency) => setBalance({ user, currency })}
        />
      ) : rows.length ? (
        <GroupExpenseList
          rows={rows}
          activities={activities}
          name={name}
          me={me}
          money={money}
          isEditor={isEditor}
          disabled={api.pending}
          onOpen={(cost) => setOpen({ id: cost.id })}
          onPay={pay}
          onEdit={(cost) => edit(cost, true)}
          onDelete={(cost) => remove(cost, true)}
        />
      ) : all.length ? (
        <ExpenseEmpty
          title={term ? "No expenses found" : "Nothing matches this filter"}
          detail={
            term
              ? `No expense name matches “${search.trim()}”.`
              : `No group expenses under ${groupFilters[filter]}.`
          }
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setFilter("all");
                selectedFilter.current?.focus();
              }}
            >
              Show all expenses
            </Button>
          }
        />
      ) : (
        <ExpenseEmpty
          title="No group expenses yet"
          detail="Add costs the group shares, like tours, rooms and transfers."
          action={add("Add group expense", true)}
        />
      )}
      {isEditor && all.length > 0 && (
        <div className="mobile-add-activity fixed right-[max(1.25rem,env(safe-area-inset-right,0px))] bottom-[var(--app-bottom)] z-30 md:hidden">
          <Button className={pill.className} onClick={() => edit()}>
            {pill.content}
          </Button>
        </div>
      )}
      {balance && (
        <MemberBalanceDetails
          {...context}
          user={balance.user}
          currency={balance.currency}
          ledger={ledger}
          currencies={currencies}
          name={name}
          money={money}
          isEditor={isEditor}
          onBack={() => setBalance(null)}
          // The row leaves the list once that balance is settled.
          finalFocus={() =>
            document.querySelector<HTMLElement>(
              `[data-balance-row="${balance.user}-${balance.currency}"]`,
            ) ?? seeBalances.current
          }
        />
      )}
      {opened && (
        <GroupExpenseDetails
          key={opened.id}
          trip={trip}
          cost={opened}
          currency={
            currencies.find((c) => c.code === opened.currency) ?? {
              code: opened.currency,
              decimals: 2,
            }
          }
          current={current}
          participants={participants}
          onFailure={onFailure}
          activities={activities}
          name={name}
          money={money}
          isEditor={isEditor}
          pending={api.pending}
          initialScreen={open.screen}
          onEdit={() => edit(opened)}
          onDelete={() => remove(opened)}
          onBack={() => {
            setOpen(null);
            if (initialOpenID) onCloseExpense?.();
          }}
          finalFocus={() => focusBack(opened.id)}
        />
      )}
      {editing && (
        <ExpenseCostEditor
          recordsPayment
          key={`${revision}-${editing.cost?.id ?? "new"}`}
          tripID={trip.id}
          activity={{
            id: editing.cost?.activity_id,
            title: editing.cost ? activityPlace(editing.cost, activities) : "",
          }}
          activities={
            editing.cost && !isUnlinked(editing.cost) ? undefined : activities
          }
          initial={editing.cost}
          people={people.filter(
            (p) =>
              editing.cost?.shares.some((s) => s.user_id === p.user_id) ||
              !participants ||
              participants.some((m) => m.user_id === p.user_id),
          )}
          currencies={currencies}
          zone={trip.time_zone}
          pending={api.pending}
          error={api.error}
          finalFocus={() => returnTo(editing.cost?.id)}
          onSave={(input) => save(input, editing.cost)}
          onReload={
            editing.cost
              ? async () => {
                  const latest = await api.get<Expense>(
                    "expenses",
                    editing.cost!.id,
                  );
                  setEditing({ cost: latest });
                  setRevision((n) => n + 1);
                  api.reset();
                }
              : undefined
          }
          onForbidden={(error) => void onFailure(error)}
          onBack={close}
          onDirty={() => api.reset()}
        />
      )}
      <ExpenseEditorDialog
        editing={legacy}
        editor={legacy}
        setEditor={setLegacy}
        useCostEditor={false}
        activityID="unassigned"
        activityTitle={
          legacy?.cost ? activityPlace(legacy.cost, activities) : ""
        }
        options={activities}
        people={people}
        participants={participants}
        current={current}
        trip={trip}
        data={ledger}
        currencies={currencies}
        api={api}
        writable={isEditor}
        revision={revision}
        setRevision={setRevision}
        localError={localError}
        setLocalError={setLocalError}
        save={(input) => save(input, legacy?.cost)}
        close={close}
        finalFocus={() => returnTo(legacy?.cost?.id)}
      />
      {deleting && (
        <DeleteExpenseDialog
          cost={latestDeleting ?? deleting}
          hasPayments={ledger.payments.some(
            (p) => p.expense_id === deleting.id,
          )}
          isEditor={isEditor}
          available={!!latestDeleting}
          pending={api.pending}
          money={money}
          onDelete={confirmRemoval}
          onClose={() => {
            if (api.pending) return;
            setDeleting(null);
            api.reset();
          }}
          finalFocus={() => returnTo(latestDeleting?.id)}
        />
      )}
    </>
  );
}
