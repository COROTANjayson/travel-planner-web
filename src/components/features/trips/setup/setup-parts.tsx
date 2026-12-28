"use client";

import Link from "next/link";
import { PlusIcon } from "@phosphor-icons/react";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Actions } from "@/components/features/templates/template-new-trip";
import {
  listClass,
  listMetaClass,
  listRowClass,
  listTitleClass,
} from "@/components/shared/list-row";
import { Button } from "@/components/ui/button";
import type { Participant } from "@/lib/memberships";
import { setupSteps, stepAfter, type SetupStep } from "@/lib/trip-setup";
import type { Trip } from "@/lib/trips";
import { cn } from "@/lib/utils";

/** What every step gets from the setup page. */
export type SetupStepProps = {
  trip: Trip;
  current: Participant;
  participants: Participant[];
  onFailure: (error: Error) => void | Promise<void>;
  /** Opens the next step, or the trip after the last one. */
  next: () => void;
};

/**
 * Saves with one key per row: a retry of a failed row reuses it, so it can't be
 * added twice. Once saved the key is dropped, so the same row can be added again.
 */
export function useKeyedSave() {
  const last = useRef({ row: "", key: "" });
  return async (input: object, save: (key: string) => Promise<unknown>) => {
    const row = JSON.stringify(input);
    if (last.current.row !== row)
      last.current = { row, key: crypto.randomUUID() };
    const saved = !!(await save(last.current.key));
    if (saved) last.current = { row: "", key: "" };
    return saved;
  };
}

/**
 * Adding rows: `add` saves what is typed and says whether it worked. Focus goes
 * back to the first field, ready for the next row or a correction.
 */
export function useRowEntry(
  save: () => Promise<string | null>,
  first: RefObject<HTMLElement | null>,
) {
  const [added, setAdded] = useState("");
  const [turn, setTurn] = useState(0);
  const running = useRef(false);
  useEffect(() => {
    if (turn) first.current?.focus();
  }, [turn, first]);
  async function add(stay = true) {
    if (running.current) return false;
    running.current = true;
    setAdded("");
    let name: string | null = null;
    try {
      name = await save();
    } catch {
      /* The hook's own error shows under the row. */
    } finally {
      running.current = false;
    }
    if (name !== null) setAdded(`${name} added.`);
    if (stay || name === null) setTurn((n) => n + 1);
    return name !== null;
  }
  return { add, added };
}

/**
 * Once something is saved, the entry row folds into an Add button. `fold` adds
 * the typed row; when that works the row closes and focus moves to the button.
 */
export function useFold(
  saved: boolean,
  add: () => Promise<boolean>,
  first: RefObject<HTMLElement | null>,
) {
  const more = useRef<HTMLButtonElement>(null);
  const [entering, setEntering] = useState(false);
  // Set during a save: focus moves to the button once it shows.
  const closed = useRef(false);
  const folded = saved && !entering;
  useEffect(() => {
    if (entering) first.current?.focus();
    else if (folded && closed.current) {
      closed.current = false;
      more.current?.focus();
    }
  }, [entering, folded, first]);
  async function fold() {
    // Set first: the list may reload, and show the button, before add returns.
    closed.current = true;
    if (!(await add())) {
      closed.current = false;
      return;
    }
    setEntering(false);
  }
  return { more, entering, folded, fold, open: () => setEntering(true) };
}

/** The folded entry row. `added` keeps the last save announced. */
export function AddMore({
  label,
  added,
  open,
  buttonRef,
}: {
  label: string;
  added: string;
  open: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div>
      <Button ref={buttonRef} variant="outline" size="sm" onClick={open}>
        <PlusIcon aria-hidden="true" />
        {label}
      </Button>
      <p role="status" className="sr-only">
        {added}
      </p>
    </div>
  );
}

/** The entry row: fields stack on phones and sit in one line on wide screens. */
export function EntryRow({
  className,
  busy,
  problem,
  added,
  onAdd,
  table = false,
  children,
}: {
  className: string;
  busy: boolean;
  problem: string;
  added: string;
  onAdd: () => void;
  /** The last row of a table: column headings label it, so no gap for labels. */
  table?: boolean;
  children: ReactNode;
}) {
  return (
    <form
      noValidate
      // In a table the row sits flush on the next one.
      className={cn("space-y-3", table && "md:space-y-0")}
      onSubmit={(event) => {
        event.preventDefault();
        onAdd();
      }}
    >
      <fieldset
        disabled={busy}
        className={cn("grid min-w-0 items-start gap-4 md:gap-3", className)}
      >
        {children}
        {/* 22px: a label and its gap, so the button lines up with the inputs. */}
        <Button
          type="submit"
          variant="outline"
          className={cn(
            "min-h-12 max-md:col-span-full md:min-h-11",
            table
              ? "md:h-full md:rounded-none md:border-0 md:bg-transparent md:font-semibold md:text-primary"
              : "md:mt-[22px]",
          )}
        >
          {busy ? "Adding…" : "Add"}
        </Button>
      </fieldset>
      {problem && (
        <p
          id="setup-problem"
          role="alert"
          className={cn(
            "text-sm text-destructive",
            table && "md:border-t md:px-3 md:py-2",
          )}
        >
          {problem}
        </p>
      )}
      <p role="status" className="sr-only">
        {added}
      </p>
    </form>
  );
}

/** What this step has saved so far. */
export function SavedRows({
  label,
  rows,
  disabled,
  children,
}: {
  label: string;
  rows: { id: number; title: string; meta: string; onRemove: () => void }[];
  disabled: boolean;
  /** A line under the list, such as totals. */
  children?: ReactNode;
}) {
  if (!rows.length) return null;
  return (
    <div className="space-y-3">
      <ul aria-label={label} className={listClass}>
        {rows.map((row) => (
          <li key={row.id} className={`${listRowClass} sm:pr-3`}>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className={`[overflow-wrap:anywhere] ${listTitleClass}`}>
                {row.title}
              </p>
              <p className={`[overflow-wrap:anywhere] ${listMetaClass}`}>
                {row.meta}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground"
              disabled={disabled}
              aria-label={`Remove ${row.title}`}
              onClick={row.onRemove}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

/** Skip an empty step, Continue from a filled one, and finish on the last. */
export function StepFooter({
  step,
  tripID,
  filled,
  busy,
  typed,
  add,
  next,
}: {
  step: SetupStep;
  tripID: number;
  /** Something is saved or typed on this step. */
  filled: boolean;
  busy: boolean;
  /** A row is typed but not added yet: it is added before moving on. */
  typed: boolean;
  add: () => Promise<boolean>;
  next: () => void;
}) {
  const last = stepAfter(step) === null;
  const hint = `Step ${setupSteps.findIndex((s) => s.key === step) + 1} of ${setupSteps.length}`;
  return (
    <Actions
      hint={hint}
      mobileHint={hint}
      secondary={
        last ? null : (
          <Button
            variant="ghost"
            render={<Link href={`/trips/${tripID}`} />}
            nativeButton={false}
          >
            Go to trip
          </Button>
        )
      }
      primary={
        <Button
          size="lg"
          className="w-full md:w-auto"
          disabled={busy}
          onClick={async () => {
            if (!typed || (await add())) next();
          }}
        >
          {last ? "Go to trip" : filled ? "Continue" : "Skip"}
        </Button>
      }
    />
  );
}
