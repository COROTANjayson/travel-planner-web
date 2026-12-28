"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DeleteExpenseDialog } from "@/components/features/expenses/dialogs/delete-expense-dialog";
import { useFinance } from "@/components/features/expenses/use-finance";
import {
  EntryRow,
  StepFooter,
  useRowEntry,
  useKeyedSave,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { fieldRequired } from "@/components/shared/field-required";
import { Button } from "@/components/ui/button";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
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
import { dateLabel, localDate, timeLabel } from "@/lib/activity-time";
import { useApi } from "@/lib/api";
import type { Expense, ExpenseInput } from "@/lib/expenses";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import { moneyIn, parseMoney } from "@/lib/money";
import { prepKey, takesPart, totalsByCurrency, usePrepApi } from "@/lib/prep";
import { todayIn } from "@/lib/templates";

// One set of columns for the headings, saved rows, the entry row and the total.
const columns =
  "md:grid md:grid-cols-[minmax(0,1fr)_11rem_9.5rem_19rem_5rem] md:gap-0";
// A table cell from md up: a line on its right. The action column has none.
const cell = "min-w-0 md:border-r";
// Fields fill their cell from md up; a ring inside the cell shows focus.
const bare =
  "md:h-12 md:min-h-12 md:rounded-none md:border-0 md:bg-transparent md:px-3 md:shadow-none md:focus-visible:ring-2 md:focus-visible:ring-inset md:focus-visible:ring-ring/40 dark:md:bg-transparent";

export function ExpensesStep(props: SetupStepProps) {
  const { trip, participants, onFailure, next } = props;
  const read = useApi();
  const prep = usePrepApi(trip.id, onFailure);
  const { api, ledger, currencies } = useFinance(props);
  // These only fill the For list; without them an expense can still stand alone.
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
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PHP");
  const [date, setDate] = useState(() => todayIn(trip.time_zone));
  // For: first the kind, then which one of that kind.
  const [kind, setKind] = useState<"none" | "activity" | "task">("none");
  const [pick, setPick] = useState("");
  const [problem, setProblem] = useState<{
    field: "name" | "amount" | "date" | "for";
    message: string;
  } | null>(null);
  const [removing, setRemoving] = useState<Expense | null>(null);
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const known = currencies.data ?? [];
  const meta = known.find((c) => c.code === currency) ?? {
    code: currency,
    decimals: 2,
  };
  const money = moneyIn(known);
  // Activities under their day, with the start time, so same-named ones are told apart.
  const days = new Map<
    string,
    { value: string; label: string; hint: string }[]
  >();
  for (const a of [...(activities.data ?? [])].sort(
    (x, y) => Date.parse(x.starts_at) - Date.parse(y.starts_at),
  )) {
    const day = localDate(a.starts_at, trip.time_zone);
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push({
      value: String(a.id),
      label: a.title,
      hint: timeLabel(a.starts_at, trip.time_zone),
    });
  }
  const taskOptions = (tasks.data ?? []).map((t) => ({
    value: String(t.id),
    label: t.title,
    hint: "",
  }));
  const choices =
    kind === "activity"
      ? [...days].map(([day, options]) => ({ label: dateLabel(day), options }))
      : [{ label: "", options: taskOptions }];
  const picked = choices
    .flatMap((group) => group.options)
    .find((option) => option.value === pick);
  // Only kinds that have something to choose from.
  const kinds = [
    { value: "none", label: "None" },
    ...(days.size ? [{ value: "activity", label: "Activity" }] : []),
    ...(taskOptions.length ? [{ value: "task", label: "Prep task" }] : []),
  ];
  const clear = () => {
    setProblem(null);
    if (api.error) api.reset();
  };
  const { add, added } = useRowEntry(async () => {
    const stop = (
      field: "name" | "amount" | "date" | "for",
      message: string,
    ) => {
      setProblem({ field, message });
      return null;
    };
    if (!title.trim()) return stop("name", "Add a name.");
    let minor = "0";
    try {
      minor = parseMoney(amount, meta.decimals);
    } catch (cause) {
      return stop("amount", (cause as Error).message);
    }
    if (BigInt(minor) <= 0n)
      return stop("amount", "Enter an amount above zero.");
    if (!date) return stop("date", "Choose a date.");
    if (kind !== "none" && !picked)
      return stop(
        "for",
        kind === "activity" ? "Choose an activity." : "Choose a prep task.",
      );
    setProblem(null);
    const id = picked?.value;
    const input: ExpenseInput = {
      // Follows the headcount until someone edits or pays it, so people
      // invited in the first step are included once they join.
      estimate: true,
      ...(kind === "activity" && id ? { activity_id: Number(id) } : {}),
      ...(kind === "task" && id ? { prep_task_id: Number(id) } : {}),
      description: title.trim(),
      currency,
      amount_minor: minor,
      amount_basis: "group",
      incurred_on: date,
      payer_user_id: 0,
      split_mode: "equal",
      shares: participants
        .filter(takesPart)
        .map(({ user_id }) => ({ user_id })),
    };
    if (
      !(await keyed(input, (key) => api.saveExpense(input, undefined, key, "")))
    )
      return null;
    setTitle("");
    setAmount("");
    return input.description;
  }, name);

  const rows = ledger.data?.expenses ?? [];
  const typed = !!title.trim() || !!amount.trim();
  const place = (cost: Expense) =>
    cost.prep_task_name || cost.activity_name || "None";
  const invalid = (field: "name" | "amount" | "date" | "for") =>
    problem?.field === field
      ? { "aria-invalid": true, "aria-describedby": "setup-problem" }
      : {};
  const entryRow = (
    <EntryRow
      table
      className={`${columns} md:items-stretch`}
      busy={api.pending && !removing}
      problem={problem?.message ?? ""}
      added={added}
      onAdd={() => void add()}
    >
      <div className={`${cell} space-y-2 md:space-y-0`}>
        <Label
          htmlFor="setup-expense"
          className={`${fieldRequired} md:sr-only`}
        >
          Name
        </Label>
        <Input
          ref={name}
          className={bare}
          id="setup-expense"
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
      <div className={`${cell} space-y-2 md:space-y-0`}>
        <Label
          htmlFor="setup-expense-amount"
          className={`${fieldRequired} md:sr-only`}
        >
          Amount
        </Label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:gap-0">
          <Input
            id="setup-expense-amount"
            inputMode="decimal"
            autoComplete="off"
            className={`tabular-nums ${bare}`}
            placeholder={(0).toFixed(meta.decimals)}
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
              setCurrency(value);
              clear();
            }}
          >
            <SelectTrigger
              aria-label="Currency"
              className={`${bare} md:border-l md:border-solid md:border-border`}
            >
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
      </div>
      <div className={`${cell} space-y-2 md:space-y-0`}>
        <Label
          htmlFor="setup-expense-date"
          className={`${fieldRequired} md:sr-only`}
        >
          Date
        </Label>
        <Input
          className={bare}
          id="setup-expense-date"
          type="date"
          required
          min="0001-01-01"
          max="9999-12-31"
          {...invalid("date")}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            clear();
          }}
        />
      </div>
      <div className={`${cell} space-y-2 md:space-y-0`}>
        <Label htmlFor="setup-expense-for" className="md:sr-only">
          For
        </Label>
        <div
          className={
            kind === "none"
              ? ""
              : "grid gap-2 md:grid-cols-[7.5rem_minmax(0,1fr)] md:gap-0"
          }
        >
          <Select
            value={kind}
            onValueChange={(value) => {
              if (!value) return;
              setKind(value as typeof kind);
              setPick("");
              clear();
            }}
          >
            <SelectTrigger id="setup-expense-for" className={`w-full ${bare}`}>
              <SelectValue>
                {kinds.find((k) => k.value === kind)?.label ?? "None"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {kinds.map((k) => (
                <SelectItem key={k.value} className="min-h-11" value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {kind !== "none" && (
            <Select
              value={pick}
              onValueChange={(value) => {
                if (!value) return;
                setPick(value);
                clear();
              }}
            >
              <SelectTrigger
                aria-label={
                  kind === "activity" ? "Which activity" : "Which prep task"
                }
                {...invalid("for")}
                className={`w-full ${bare} md:border-l md:border-solid md:border-border`}
              >
                <SelectValue>
                  {picked ? (
                    picked.label
                  ) : (
                    <span className="text-muted-foreground">
                      {kind === "activity" ? "Choose activity" : "Choose task"}
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent
                alignItemWithTrigger={false}
                align="end"
                // Wide enough for a name and its time on one line.
                className="w-72 max-w-(--available-width)"
              >
                {choices.map((group) => (
                  <SelectGroup key={group.label || "tasks"}>
                    {group.label && <SelectLabel>{group.label}</SelectLabel>}
                    {group.options.map((option) => (
                      <SelectItem
                        key={option.value}
                        className="min-h-11"
                        value={option.value}
                      >
                        <span className="flex w-full min-w-0 items-baseline gap-3">
                          <span className="min-w-0 flex-1 whitespace-normal break-words">
                            {option.label}
                          </span>
                          {option.hint && (
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                              {option.hint}
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
    </EntryRow>
  );
  return (
    <div className="space-y-7">
      {api.error && !removing && <TripError error={api.error} />}
      {[ledger, currencies]
        .filter((query) => query.isError && !query.data)
        .slice(0, 1)
        .map((query) => (
          <TripError
            key="load"
            title="Your expenses couldn’t load"
            error={query.error}
            retry={() => {
              void ledger.refetch();
              void currencies.refetch();
            }}
            pending={ledger.isFetching || currencies.isFetching}
          />
        ))}
      <div className="md:overflow-hidden md:rounded-2xl md:border">
        <div
          aria-hidden="true"
          className={`hidden border-b bg-muted/50 text-[13px] font-medium text-muted-foreground ${columns} [&>span]:px-3 [&>span]:py-2`}
        >
          <span className={cell}>Name</span>
          <span className={cell}>Amount</span>
          <span className={cell}>Date</span>
          <span className={cell}>For</span>
          <span />
        </div>
        {rows.length > 0 && (
          <ul
            aria-label="Expenses added"
            className="divide-y border-b max-md:mb-6"
          >
            {rows.map((cost) => (
              <li
                key={cost.id}
                className={`flex items-center gap-3 py-3 md:items-stretch md:py-0 ${columns} md:[&>div>*]:px-3 md:[&>div>*]:py-2.5`}
              >
                {/* Phones: name over one line of details. Wider: one cell each. */}
                <div className="min-w-0 flex-1 md:contents">
                  <p className={`[overflow-wrap:anywhere] ${cell}`}>
                    {cost.description}
                  </p>
                  <p className="text-[13px] text-muted-foreground md:hidden">
                    {money(cost.amount_minor, cost.currency)} ·{" "}
                    {dateLabel(cost.incurred_on)} · {place(cost)}
                  </p>
                  <span className={`hidden tabular-nums md:block ${cell}`}>
                    {money(cost.amount_minor, cost.currency)}
                  </span>
                  <span className={`hidden md:block ${cell}`}>
                    {dateLabel(cost.incurred_on)}
                  </span>
                  <span
                    className={`hidden truncate text-muted-foreground md:block ${cell}`}
                  >
                    {place(cost)}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-muted-foreground md:mx-auto md:self-center"
                  disabled={api.pending}
                  aria-label={`Remove ${cost.description}`}
                  onClick={() => {
                    api.reset();
                    setRemoving(cost);
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        {entryRow}
        {rows.length > 0 && (
          <p
            className={`mt-4 text-sm font-semibold md:mt-0 md:border-t md:bg-muted/50 ${columns} md:[&>span]:px-3 md:[&>span]:py-2.5`}
          >
            <span>Total</span>{" "}
            <span className="tabular-nums">
              {totalsByCurrency(rows)
                .map((total) => money(total.amount_minor, total.currency))
                .join(" · ")}
            </span>
          </p>
        )}
      </div>
      <StepFooter
        step="expenses"
        tripID={trip.id}
        filled={typed || rows.length > 0}
        busy={api.pending}
        typed={typed}
        add={() => add(false)}
        next={next}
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
            if (cost && (await api.remove("expenses", cost))) setRemoving(null);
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
