"use client";

import { useRef, useState, type ComponentProps } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { useFinance } from "@/components/features/expenses/use-finance";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dateLabel } from "@/lib/activity-time";
import type { Expense } from "@/lib/expenses";
import { plural } from "@/lib/utils";

/**
 * Puts expenses that stand alone on this activity. Everything else about them
 * is sent back as it was, so an estimate keeps re-splitting as people join.
 */
export function AddExistingExpenseDialog({
  api,
  activity,
  expenses,
  money,
  finalFocus,
  onClose,
}: {
  api: Pick<
    ReturnType<typeof useFinance>["api"],
    "pending" | "error" | "saveExpense"
  >;
  activity: { id: number; title: string };
  /** Expenses on neither an activity nor a prep task. */
  expenses: Expense[];
  money: (value: string, currency: string) => string;
  finalFocus: ComponentProps<typeof TripDialog>["finalFocus"];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const running = useRef(false);
  const term = query.trim().toLowerCase();
  const shown = expenses.filter((cost) =>
    cost.description.toLowerCase().includes(term),
  );
  // Expenses that already moved drop out of `expenses` after the ledger refreshes.
  const chosen = expenses.filter((cost) => picked.includes(cost.id));
  const busy = adding || api.pending;

  async function add() {
    if (running.current || busy || !chosen.length) return;
    running.current = true;
    setAdding(true);
    try {
      for (const [index, cost] of chosen.entries()) {
        const last = index === chosen.length - 1;
        if (
          !(await api.saveExpense(
            { ...cost, activity_id: activity.id },
            cost,
            undefined,
            last
              ? `${plural(chosen.length, "expense")} added to ${activity.title}.`
              : "",
          ))
        )
          return;
      }
      onClose();
    } catch {
      /* Keep the dialog open with the remaining picks and show the error. */
    } finally {
      running.current = false;
      setAdding(false);
    }
  }

  return (
    <TripDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title="Add existing expense"
      description={activity.title}
      mobilePresentation="fullscreen"
      // Opened over the activity drawer, which a nested dialog doesn't dim by default.
      backdropClassName="bg-black/60"
      busy={busy}
      finalFocus={finalFocus}
      footer={
        <div className="flex w-full gap-3 md:justify-end">
          <Button
            type="button"
            variant="ghost"
            className="flex-1 md:flex-none"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="lg"
            className="flex-1 md:flex-none"
            disabled={busy || !chosen.length}
            onClick={() => void add()}
          >
            {busy
              ? "Adding…"
              : chosen.length
                ? `Add ${plural(chosen.length, "expense")}`
                : "Add expenses"}
          </Button>
        </div>
      }
    >
      <div className="min-w-0 space-y-4 md:space-y-5">
        <div className="space-y-2">
          <Label htmlFor="add-existing-expense-search">Search</Label>
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="add-existing-expense-search"
              type="search"
              className="pl-9 md:min-h-12"
              placeholder="Search expenses"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        {!expenses.length ? (
          <p className="text-sm leading-5 text-muted-foreground">
            No expenses to add. Ones already on an activity or prep task stay
            there.
          </p>
        ) : !shown.length ? (
          <p className="text-sm leading-5 break-words text-muted-foreground">
            No expenses match “{query.trim()}”.
          </p>
        ) : (
          <ul
            aria-label="Expenses without an activity"
            className="divide-y sm:overflow-hidden sm:rounded-2xl sm:border sm:bg-card"
          >
            {shown.map((cost) => (
              <li key={cost.id}>
                <label className="flex cursor-pointer items-center gap-3 py-3 hover:bg-accent sm:px-3.5 md:p-4">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 cursor-pointer accent-primary"
                    disabled={busy}
                    checked={picked.includes(cost.id)}
                    onChange={(event) =>
                      setPicked(
                        event.target.checked
                          ? [...picked, cost.id]
                          : picked.filter((id) => id !== cost.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base leading-6 font-medium break-words">
                      {cost.description}
                    </span>
                    <span className="block text-[13px] leading-5 break-words text-muted-foreground">
                      {money(cost.amount_minor, cost.currency)} ·{" "}
                      {dateLabel(cost.incurred_on)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {api.error && <TripError error={api.error} />}
      </div>
    </TripDialog>
  );
}
