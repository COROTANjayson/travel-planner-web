"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DeleteExpenseDialog } from "@/components/features/expenses/dialogs/delete-expense-dialog";
import { useFinance } from "@/components/features/expenses/use-finance";
import { prepChipClass } from "@/components/features/prep/prep-select";
import {
  AddStep,
  AddedHead,
  AddedList,
  AddedRow,
  NothingYet,
  StepFooter,
  noteClass,
  noteSize,
  useNewRows,
  useRowEntry,
  useKeyedSave,
  setupMoney,
  useDrawer,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { fieldRequired } from "@/components/shared/field-required";
import { DateField } from "@/components/features/trips/setup/date-field";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dateLabel, localDate } from "@/lib/activity-time";
import { useApi } from "@/lib/api";
import type { Expense, ExpenseInput } from "@/lib/expenses";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import { moneyInput, parseMoney } from "@/lib/money";
import { prepKey, takesPart, usePrepApi } from "@/lib/prep";
import { cn, plural } from "@/lib/utils";

/** Rough costs, split evenly by everyone on the trip. Who pays comes later. */
export function ExpensesStep(props: SetupStepProps) {
  const { trip, participants, onFailure, next, back } = props;
  const read = useApi();
  const prep = usePrepApi(trip.id, onFailure);
  const drawer = useDrawer();
  const { api, ledger, currencies } = useFinance(props);
  // These only fill "What is it for?"; without them a cost is for the whole trip.
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
    retry: false,
  });
  const tasks = useQuery({
    queryKey: prepKey(trip.id),
    queryFn: ({ signal }) => prep.list(signal),
    retry: false,
  });
  const known = currencies.data ?? [];
  const decimals = (code: string) =>
    known.find((c) => c.code === code)?.decimals ?? 2;
  const money = setupMoney(known);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  // Null follows the trip currency until another is chosen for this cost.
  const [other, setOther] = useState<string | null>(null);
  const currency = other ?? trip.currency;
  const [perPerson, setPerPerson] = useState(false);
  // "0" is the whole trip; "a12" an activity; "t7" a prep task.
  const [subject, setSubject] = useState("0");
  const [date, setDate] = useState(trip.start_date);
  const [problem, setProblem] = useState<{
    field: "name" | "amount" | "date";
    message: string;
  } | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [removing, setRemoving] = useState<Expense | null>(null);
  const [clearing, setClearing] = useState(false);
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const sorted = [...(activities.data ?? [])].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
  const clear = () => {
    setProblem(null);
    if (api.error) api.reset();
  };
  const reset = () => {
    // An edited cost's choices don't carry over to the next new one.
    if (editing) {
      setOther(null);
      setPerPerson(false);
      setSubject("0");
      setDate(trip.start_date);
    }
    setEditing(null);
    setTitle("");
    setAmount("");
    clear();
  };
  const rows = ledger.data?.expenses ?? [];
  const fresh = useNewRows(ledger.data?.expenses.map((cost) => cost.id));

  const { add, added } = useRowEntry(async () => {
    const stop = (field: "name" | "amount" | "date", message: string) => {
      setProblem({ field, message });
      return null;
    };
    if (!title.trim()) return stop("name", "Name the cost first.");
    // Without the list, yen would be read as having cents.
    if (!known.length)
      return stop("amount", "Currencies haven’t loaded yet. Try again.");
    let minor = 0n;
    try {
      minor = BigInt(parseMoney(amount, decimals(currency)));
    } catch (cause) {
      return stop("amount", (cause as Error).message);
    }
    if (minor <= 0n) return stop("amount", "Enter an amount above zero.");
    if (!date) return stop("date", "Choose a date.");
    setProblem(null);
    const shares = participants
      .filter(takesPart)
      .map(({ user_id }) => ({ user_id }));
    const input: ExpenseInput = {
      // Follows who is on the trip until someone edits or pays it, so people
      // invited in the People step are included once they join.
      estimate: true,
      ...(subject[0] === "a" ? { activity_id: Number(subject.slice(1)) } : {}),
      ...(subject[0] === "t" ? { prep_task_id: Number(subject.slice(1)) } : {}),
      description: title.trim(),
      currency,
      // Per person: the total for those on the trip now; the API grows it as people join.
      amount_minor: (perPerson
        ? minor * BigInt(shares.length)
        : minor
      ).toString(),
      amount_basis: perPerson ? "per_person" : "group",
      incurred_on: date,
      payer_user_id: 0,
      split_mode: "equal",
      shares,
    };
    // The latest record: adding an estimate moves the others' versions on.
    const old = editing && rows.find((cost) => cost.id === editing.id);
    const saved = old
      ? !!(await api.saveExpense(
          { ...input, replace_estimate: true, version: old.version },
          old,
          undefined,
          "",
        ))
      : await keyed(input, (key) => api.saveExpense(input, undefined, key, ""));
    if (!saved) return null;
    reset();
    drawer.setOpen(false);
    return input.description;
  }, name);

  const typed = !drawer.phone && (!!title.trim() || !!amount.trim());
  /** What one person pays of a per-person cost. */
  const each = (cost: Expense) =>
    BigInt(cost.amount_minor) / BigInt(Math.max(cost.shares.length, 1));
  const invalid = (field: "name" | "amount" | "date") =>
    problem?.field === field
      ? { "aria-invalid": true, "aria-describedby": "setup-problem" }
      : {};
  // The template's own costs; ones added here are never cleared with them.
  const copied = rows.filter((cost) => cost.estimate && cost.from_template);

  const form = (
    <>
      <div className="space-y-2">
        <FormField
          ref={name}
          id="setup-expense"
          label="Cost"
          placeholder="e.g. Van rental"
          autoComplete="off"
          required
          maxLength={200}
          {...invalid("name")}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clear();
          }}
        />
        <LengthHint value={title} max={200} label="Names" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-expense-amount" className={fieldRequired}>
          Amount
        </Label>
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Input
            id="setup-expense-amount"
            inputMode="decimal"
            autoComplete="off"
            className="tabular-nums"
            placeholder={(0).toFixed(decimals(currency))}
            required
            {...invalid("amount")}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              clear();
            }}
          />
          <Select
            value={currency}
            onValueChange={(value) => {
              if (!value) return;
              setOther(value);
              clear();
            }}
          >
            <SelectTrigger aria-label="Currency" className="w-full">
              <SelectValue>{currency}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              {known.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {problem && (
          <p
            id="setup-problem"
            role="alert"
            className={`${noteSize} text-destructive`}
          >
            {problem.message}
          </p>
        )}
        <div
          role="group"
          aria-label="Amount is for"
          className="flex flex-wrap gap-1.5"
        >
          {[
            { label: "Whole group", value: false },
            { label: "Each person", value: true },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={perPerson === option.value}
              className={cn(
                prepChipClass,
                "min-h-10 px-2.5 text-xs text-foreground sm:min-h-10",
              )}
              onClick={() => setPerPerson(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {problem?.field !== "amount" && (
          <p className={noteClass}>Split evenly as people join.</p>
        )}
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="setup-expense-for">What is it for?</Label>
          <Select
            value={subject}
            onValueChange={(value) => {
              if (!value) return;
              setSubject(value);
              // A cost for one activity is on that activity's day.
              const activity = sorted.find((a) => `a${a.id}` === value);
              if (activity)
                setDate(localDate(activity.starts_at, trip.time_zone));
              clear();
            }}
          >
            <SelectTrigger id="setup-expense-for" className="w-full">
              <SelectValue>
                {subject === "0"
                  ? "Whole trip"
                  : (sorted.find((a) => `a${a.id}` === subject)?.title ??
                    tasks.data?.find((t) => `t${t.id}` === subject)?.title ??
                    "Whole trip")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent
              alignItemWithTrigger={false}
              className="w-72 max-w-(--available-width)"
            >
              <SelectItem className="min-h-11" value="0">
                Whole trip
              </SelectItem>
              {[
                {
                  label: "Activities",
                  options: sorted.map((a) => ({
                    value: `a${a.id}`,
                    label: a.title,
                  })),
                },
                {
                  label: "Prep tasks",
                  options: (tasks.data ?? []).map((t) => ({
                    value: `t${t.id}`,
                    label: t.title,
                  })),
                },
              ]
                .filter((group) => group.options.length)
                .map((group) => (
                  <SelectGroup key={group.label}>
                    <SelectLabel>{group.label}</SelectLabel>
                    {group.options.map((option) => (
                      <SelectItem
                        key={option.value}
                        className="min-h-11"
                        value={option.value}
                      >
                        <span className="whitespace-normal break-words">
                          {option.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
            </SelectContent>
          </Select>
        </div>
        <DateField
          id="setup-expense-date"
          label="Date"
          required
          invalid={problem?.field === "date"}
          value={date}
          onChange={(value) => {
            setDate(value);
            clear();
          }}
        />
      </div>
    </>
  );
  const list = (
    <>
      {[ledger, currencies]
        .filter((query) => query.isError && !query.data)
        .slice(0, 1)
        .map((query) => (
          <TripError
            key="load"
            title="Your costs couldn’t load"
            error={query.error}
            retry={() => {
              void ledger.refetch();
              void currencies.refetch();
            }}
            pending={ledger.isFetching || currencies.isFetching}
          />
        ))}
      {rows.length ? (
        <>
          <AddedHead
            title="Estimated costs"
            detail={plural(rows.length, "cost")}
          />
          <AddedList label="Costs added">
            {rows.map((cost) => (
              <AddedRow
                key={cost.id}
                fresh={fresh.includes(cost.id)}
                title={cost.description}
                sub={`${dateLabel(cost.incurred_on)} · ${
                  cost.amount_basis === "per_person"
                    ? "Each person"
                    : cost.prep_task_name || cost.activity_name || "Whole trip"
                }`}
                value={money(
                  cost.amount_basis === "per_person"
                    ? each(cost)
                    : cost.amount_minor,
                  cost.currency,
                )}
                disabled={api.pending || clearing}
                editing={editing?.id === cost.id}
                // Once paid or changed on the Expenses page, it is edited there.
                onEdit={
                  !cost.estimate
                    ? undefined
                    : () => {
                        if (editing?.id === cost.id) return reset();
                        clear();
                        setEditing(cost);
                        setTitle(cost.description);
                        const person = cost.amount_basis === "per_person";
                        setPerPerson(person);
                        setAmount(
                          moneyInput(
                            (person
                              ? each(cost)
                              : BigInt(cost.amount_minor)
                            ).toString(),
                            decimals(cost.currency),
                          ),
                        );
                        setOther(
                          cost.currency === trip.currency
                            ? null
                            : cost.currency,
                        );
                        setSubject(
                          cost.prep_task_id
                            ? `t${cost.prep_task_id}`
                            : cost.activity_id
                              ? `a${cost.activity_id}`
                              : "0",
                        );
                        setDate(cost.incurred_on);
                        drawer.setOpen(true);
                        name.current?.focus();
                      }
                }
                onRemove={() => {
                  api.reset();
                  setRemoving(cost);
                }}
              />
            ))}
          </AddedList>
          {copied.length > 0 && (
            <div className="flex items-center gap-3">
              <p className={`min-w-0 flex-1 ${noteClass}`}>
                Estimates from the template. Nobody is marked as paying.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 text-muted-foreground"
                disabled={api.pending || clearing}
                onClick={async () => {
                  setClearing(true);
                  // Else Continue would save the removed cost again.
                  if (editing?.from_template) reset();
                  // One at a time: the API takes one removal per call.
                  for (const cost of copied)
                    if (!(await api.remove("expenses", cost).catch(() => null)))
                      break;
                  setClearing(false);
                }}
              >
                Remove all
              </Button>
            </div>
          )}
        </>
      ) : (
        ledger.data && (
          <NothingYet title="No costs yet" line="What you add shows up here." />
        )
      )}
    </>
  );
  return (
    <div className="space-y-7 laptop:space-y-4">
      <AddStep
        noun="cost"
        editing={!!editing}
        filled={rows.length > 0}
        typed={typed}
        drawer={drawer}
        busy={api.pending && !removing}
        error={api.error && !removing && <TripError error={api.error} />}
        status={added}
        onAdd={() => void add()}
        // An unsaved edit is dropped; a new row keeps what was typed.
        onDrawerClose={() => editing && reset()}
        added={list}
      >
        {form}
      </AddStep>
      <StepFooter
        step="expenses"
        filled={typed || rows.length > 0}
        busy={api.pending || clearing}
        typed={typed}
        add={() => add(false)}
        next={next}
        back={back}
      />
      {removing && (
        <DeleteExpenseDialog
          cost={rows.find((cost) => cost.id === removing.id) ?? removing}
          hasPayments={
            !!ledger.data?.payments.some((p) => p.expense_id === removing.id)
          }
          isEditor
          available={rows.some((cost) => cost.id === removing.id)}
          pending={api.pending}
          money={money}
          onDelete={async () => {
            // The latest record: adding an estimate moves the others' versions on.
            const cost = rows.find((c) => c.id === removing.id);
            if (cost && (await api.remove("expenses", cost))) {
              if (editing?.id === cost.id) reset();
              setRemoving(null);
            }
          }}
          onClose={() => {
            if (api.pending) return;
            api.reset();
            setRemoving(null);
          }}
          finalFocus={name}
        />
      )}
    </div>
  );
}
