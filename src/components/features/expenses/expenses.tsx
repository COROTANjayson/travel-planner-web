"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ClockCounterClockwiseIcon } from "@phosphor-icons/react";
import { ExpenseHistoryDrawer } from "@/components/features/expenses/drawers/expense-history-drawer";
import { ExpenseListLoading } from "@/components/features/expenses/expense-list-parts";
import { GroupExpenses } from "@/components/features/expenses/group-expenses";
import {
  ExpensesHeading,
  type ExpenseMode,
  type ModeFigures,
} from "@/components/features/expenses/mode-switch";
import { PersonalExpenses } from "@/components/features/expenses/personal-expenses";
import { TripFund } from "@/components/features/expenses/trip-fund";
import {
  useFinance,
  type Context,
} from "@/components/features/expenses/use-finance";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { ApiError, useApi } from "@/lib/api";
import {
  groupFilters,
  groupTotals,
  personalFilters,
  personalRows,
  personalSummary,
  type GroupFilter,
  type PersonalFilter,
} from "@/lib/expense-views";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import { moneyIn } from "@/lib/money";
import {
  personalExpensesKey,
  usePersonalExpensesApi,
} from "@/lib/personal-expenses";
import { fundLeft, useTripFund } from "@/lib/trip-fund";

/** The trip Expenses page: Group (shared), Personal (private) and Trip fund modes. */
export function Expenses(
  props: Context & {
    active: boolean;
    /** The page title, with the trip name and dates. */
    title?: ReactNode;
  },
) {
  const { trip, active, title, participants, current, onFailure } = props;
  const context = { trip, participants, current, onFailure };
  const { api, ledger, currencies } = useFinance(props, active);
  const personalApi = usePersonalExpensesApi(trip.id, onFailure);
  const personal = useQuery({
    queryKey: personalExpensesKey(trip.id),
    queryFn: ({ signal }) => personalApi.list(signal),
    enabled: active,
    retry: false,
  });
  const fund = useTripFund(trip.id, active);
  const read = useApi();
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    enabled: active,
    retry: false,
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
  });
  useEffect(() => {
    if (
      personal.error instanceof ApiError &&
      [403, 404].includes(personal.error.status)
    )
      void onFailure(personal.error);
  }, [personal.error, onFailure]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const historyTrigger = useRef<HTMLButtonElement | null>(null);
  // Mode and filter live in the URL, so returning from Prep or an itinerary
  // page, or reloading, shows the same list.
  const params = useSearchParams();
  const wanted = params.get("mode");
  const mode: ExpenseMode =
    wanted === "personal" || wanted === "fund" ? wanted : "group";
  const filter = params.get("filter") ?? "";
  function show(nextMode: ExpenseMode, nextFilter: string, expenseID?: number) {
    const next = new URLSearchParams(params);
    if (nextMode === "group") next.delete("mode");
    else next.set("mode", nextMode);
    if (nextFilter === "all") next.delete("filter");
    else next.set("filter", nextFilter);
    if (expenseID) next.set("expense", String(expenseID));
    else next.delete("expense");
    window.history.replaceState(
      null,
      "",
      next.size ? `?${next}` : window.location.pathname,
    );
  }
  if (!active) return null;
  const changeMode = (next: ExpenseMode) => {
    if (next !== mode) show(next, "all");
  };
  const group = mode === "group";
  const currencyList = currencies.data;
  const loading =
    currencies.isPending ||
    (group
      ? ledger.isPending
      : mode === "fund"
        ? ledger.isPending || fund.isPending
        : personal.isPending || (ledger.isPending && !ledger.error));
  const ready = group
    ? ledger.data && currencyList
    : mode === "fund"
      ? ledger.data && currencyList && fund.data
      : currencyList && (personal.data || ledger.data);
  const money = moneyIn(currencyList ?? []);
  const me = current?.user_id ?? 0;
  // Currencies are never combined: "₱8,800 + JPY 500 to pay".
  const figure = (
    parts: { amount: bigint; currency: string }[],
    of: string,
  ) => {
    const some = parts.filter((p) => p.amount > 0n);
    return some.length
      ? `${some.map((p) => money(p.amount, p.currency)).join(" + ")} ${of}`
      : money(0n, trip.currency);
  };
  const figures: ModeFigures = {};
  if (currencyList && ledger.data)
    figures.group = figure(
      groupTotals(ledger.data, me).map((t) => ({
        amount: t.balance,
        currency: t.currency,
      })),
      "to pay",
    );
  if (currencyList && personal.data && ledger.data)
    figures.personal = figure(
      personalSummary(
        personalRows(personal.data, ledger.data, me),
        ledger.data,
        me,
      ).map((t) => ({ amount: t.total, currency: t.currency })),
      "total",
    );
  if (currencyList && fund.data)
    figures.fund = figure(
      [{ amount: fundLeft(fund.data), currency: fund.data.currency }],
      "left",
    );
  const heading = { headingRef, onModeChange: changeMode, title, figures };
  // A failed half is reported next to the half that loaded.
  const errors = [
    ledger.error && {
      key: "ledger",
      title: mode === "personal" ? "Money you lent couldn’t load" : undefined,
      query: ledger,
    },
    mode === "fund" &&
      fund.error && {
        key: "fund",
        title: "The trip fund couldn’t load",
        query: fund,
      },
    mode === "personal" &&
      personal.error && {
        key: "personal",
        title: "Your personal expenses couldn’t load",
        query: personal,
      },
    currencies.error && {
      key: "currencies",
      title: undefined,
      query: currencies,
    },
    mode !== "fund" &&
      activities.error && {
        key: "activities",
        title: "Activities couldn’t load",
        query: activities,
      },
  ].filter((e) => !!e);
  const errorList = errors.map((e) => (
    <TripError
      key={e.key}
      title={e.title}
      error={e.query.error}
      retry={() => void e.query.refetch()}
      pending={e.query.isFetching}
    />
  ));
  return (
    <section
      className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6"
      aria-labelledby="trip-expenses-heading"
    >
      {!ready && <ExpensesHeading {...heading} mode={mode} />}
      {!ready && errorList}
      {!ready && loading && <ExpenseListLoading label="Loading expenses…" />}
      {group && ledger.data && currencyList && (
        <GroupExpenses
          {...context}
          {...heading}
          errors={errorList}
          ledger={ledger.data}
          activities={activities.data ?? []}
          currencies={currencyList}
          api={api}
          filter={
            Object.hasOwn(groupFilters, filter)
              ? (filter as GroupFilter)
              : "all"
          }
          setFilter={(next) => show("group", next)}
          initialOpenID={Number(params.get("expense")) || undefined}
          onCloseExpense={() => show("group", filter || "all")}
        />
      )}
      {mode === "personal" && ready && currencyList && (
        <PersonalExpenses
          {...context}
          {...heading}
          errors={errorList}
          expenses={personal.data}
          ledger={ledger.data}
          activities={activities.data ?? []}
          activitiesError={!activities.data}
          currencies={currencyList}
          api={personalApi}
          loans={api}
          filter={
            Object.hasOwn(personalFilters, filter)
              ? (filter as PersonalFilter)
              : "all"
          }
          setFilter={(next) => show("personal", next)}
          onOpenShared={(id) => show("group", "all", id)}
        />
      )}
      {mode === "fund" && ledger.data && currencyList && fund.data && (
        <TripFund
          {...context}
          {...heading}
          errors={errorList}
          fund={fund.data}
          ledger={ledger.data}
          currencies={currencyList}
        />
      )}
      {mode !== "fund" && ledger.data && currencyList && (
        <Button
          ref={historyTrigger}
          variant="ghost"
          className="justify-self-start text-muted-foreground"
          onClick={() => setHistoryOpen(true)}
        >
          <ClockCounterClockwiseIcon aria-hidden="true" />
          Balances and history
        </Button>
      )}
      {historyOpen && (
        <ExpenseHistoryDrawer
          {...context}
          onBack={() => setHistoryOpen(false)}
          finalFocus={() => historyTrigger.current ?? headingRef.current}
        />
      )}
    </section>
  );
}
