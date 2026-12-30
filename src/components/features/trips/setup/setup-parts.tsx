"use client";

import { PlusIcon, XIcon } from "@phosphor-icons/react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { Actions } from "@/components/features/templates/template-new-trip";
import {
  listClass,
  listMetaClass,
  listTitleClass,
} from "@/components/shared/list-row";
import { TripDialog } from "@/components/shared/trip-dialog";
import { Button } from "@/components/ui/button";
import type { Participant } from "@/lib/memberships";
import { moneyIn } from "@/lib/money";
import { setupSteps, type SetupStep } from "@/lib/trip-setup";
import type { Trip } from "@/lib/trips";
import { cn } from "@/lib/utils";

/** What every step gets from the setup page. */
export type SetupStepProps = {
  trip: Trip;
  current: Participant;
  participants: Participant[];
  onFailure: (error: Error) => void | Promise<void>;
  /** Opens the next step. */
  next: () => void;
  /** Opens the step before; from People, the trip's own details. */
  back: () => void;
};

/** Amounts as the design writes them: ¥ too, where the app's formatter spells the code. */
export const setupMoney = (
  currencies: { code: string; decimals: number }[],
) => {
  const money = moneyIn(currencies);
  return (amount: string | bigint, code: string) =>
    money(amount, code).replace(/^JPY /, "¥");
};

/** The small line under a field or a list: one size down on phones. */
export const noteSize = "text-xs leading-4 md:text-[13px] md:leading-5";
export const noteClass = `${noteSize} text-muted-foreground`;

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
 * The rows that appeared since the list first loaded, for about a second each, so
 * they can be pointed out once. Ids are undefined until the list has loaded.
 */
export function useNewRows<Id extends string | number>(ids: Id[] | undefined) {
  const [seen, setSeen] = useState(ids);
  const [fresh, setFresh] = useState<Id[]>([]);
  const unseen = seen ? ids?.filter((id) => !seen.includes(id)) : undefined;
  if (ids && !seen) setSeen(ids);
  else if (seen && unseen?.length) {
    setSeen([...seen, ...unseen]);
    setFresh(unseen);
  }
  useEffect(() => {
    if (!fresh.length) return;
    const timer = setTimeout(() => setFresh([]), 1000);
    return () => clearTimeout(timer);
  }, [fresh]);
  return fresh;
}

const phoneQuery = "(max-width: 767px)";
/** Phones add and edit in a drawer; wider screens have the form on the page. */
export function useDrawer() {
  const phone = useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(phoneQuery);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(phoneQuery).matches,
    () => false,
  );
  const [open, setOpen] = useState(false);
  return { phone, open: phone && open, setOpen };
}

/**
 * The step's form and what's added. Desktop: side by side from 1280px; stacked,
 * what's added goes first once there is something. Phones: only what's added,
 * and the form (`children`) opens in a drawer.
 */
export function AddStep({
  noun,
  editing = false,
  filled,
  typed,
  drawer,
  busy,
  problem,
  error,
  status,
  onAdd,
  onDrawerClose,
  extra,
  added,
  children,
}: {
  /** What a row is, such as "task". */
  noun: string;
  /** A saved row is in the form. */
  editing?: boolean;
  filled: boolean;
  /** The form has a row that isn't saved yet. */
  typed: boolean;
  drawer: ReturnType<typeof useDrawer>;
  busy: boolean;
  problem?: string;
  /** A failed save or removal. */
  error?: ReactNode;
  /** The last save, announced to screen readers. */
  status: string;
  onAdd: () => void;
  /** The drawer was dismissed without saving. */
  onDrawerClose?: () => void;
  /** Under the form in the drawer, outside it. */
  extra?: ReactNode;
  added: ReactNode;
  children: ReactNode;
}) {
  const label = `Add ${noun}`;
  const save = busy ? "Saving…" : editing ? "Save changes" : label;
  const form = (
    <form
      id="setup-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // A drawer's submit also reaches the page through React; stop it here.
        event.stopPropagation();
        onAdd();
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-5 laptop:space-y-3">
        {children}
        {problem && (
          <p
            id="setup-problem"
            role="alert"
            className="text-[13px] leading-5 text-destructive"
          >
            {problem}
          </p>
        )}
        {!drawer.phone && (
          // Solid while adding; once the form is empty again, the footer's button is.
          <Button
            type="submit"
            variant={filled && !typed ? "outline" : "default"}
            className="min-h-11 w-full laptop:min-h-9"
          >
            {save}
          </Button>
        )}
      </fieldset>
    </form>
  );
  const announced = (
    <p role="status" className="sr-only">
      {status}
    </p>
  );
  if (drawer.phone)
    return (
      <div className="space-y-3">
        {!drawer.open && error}
        {added}
        <div className="pt-3">
          <Button
            type="button"
            variant={filled ? "outline" : "default"}
            className="w-full"
            onClick={() => drawer.setOpen(true)}
          >
            <PlusIcon aria-hidden="true" />
            {label}
          </Button>
        </div>
        {announced}
        <TripDialog
          title={editing ? `Edit ${noun}` : label}
          mobilePresentation="sheet"
          headerClassName="items-center border-b-0 px-5 pt-5 pb-0"
          bodyClassName="space-y-5 px-5 pt-4 pb-5"
          footerClassName="px-5"
          open={drawer.open}
          busy={busy}
          onOpenChange={(next) => {
            drawer.setOpen(next);
            if (!next) onDrawerClose?.();
          }}
          footer={
            <Button
              type="submit"
              form="setup-form"
              size="lg"
              className="w-full"
              disabled={busy}
            >
              {save}
            </Button>
          }
        >
          {form}
          {error}
          {extra}
        </TripDialog>
      </div>
    );
  return (
    <div className="flex flex-col gap-8 xl:flex-row xl:gap-10">
      <div
        className={cn(
          "min-w-0 xl:w-[408px] xl:shrink-0",
          filled && "max-xl:order-2",
        )}
      >
        {form}
        {announced}
      </div>
      <div className="min-w-0 space-y-3 xl:flex-1">
        {error}
        {added}
        {extra}
      </div>
    </div>
  );
}

/** Tappable suggestions that fill the form in. Hidden when there are none. */
export function QuickAdds({
  title,
  items,
  onPick,
}: {
  title: string;
  /** Values are unique; two people can share a label. */
  items: { value: string; label: string }[];
  onPick: (value: string) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="space-y-2">
      <p className={noteClass}>{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.map(({ value, label }) => (
          <Button
            key={value}
            type="button"
            variant="secondary"
            size="sm"
            className="max-w-full"
            onClick={() => onPick(value)}
          >
            <PlusIcon aria-hidden="true" />
            <span className="truncate">{label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

/** On phones the rows have no card around them, so the label is teal to stand apart. */
export function AddedHead({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="min-w-0 flex-1 text-[15px] leading-5 font-semibold max-sm:text-primary">
        {title}
      </h2>
      {detail && <p className={listMetaClass}>{detail}</p>}
    </div>
  );
}

export function AddedList({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <ul aria-label={label} className={listClass}>
      {children}
    </ul>
  );
}

/**
 * One added row. Desktop shows Edit; on phones tapping the row edits it.
 * Both keep the X to remove. Edit puts the row in the form, where the form's
 * button saves it; Edit again on the same row empties the form.
 */
export function AddedRow({
  title,
  sub,
  value,
  end,
  disabled,
  fresh = false,
  editing = false,
  onEdit,
  onRemove,
}: {
  /** Just added: slides into the list. */
  fresh?: boolean;
  /** This row is the one in the form. */
  editing?: boolean;
  title: string;
  sub?: string;
  /** An amount on the right. */
  value?: string;
  /** In place of Edit, such as a role. */
  end?: ReactNode;
  disabled?: boolean;
  onEdit?: () => void;
  /** Left out for a row that can't be removed here. */
  onRemove?: () => void;
}) {
  return (
    <li
      className={cn(
        "group/row grid",
        // Phones wait for the drawer to slide away first.
        fresh && "animate-row-in max-md:[--row-wait:200ms]",
      )}
    >
      <div className={cn("min-h-0 min-w-0", fresh && "overflow-hidden")}>
        <div
          className={cn(
            // Phones: 12px each side of a divider, nothing outside the first and last row.
            "relative flex items-center gap-2 py-3 max-sm:group-first/row:pt-0 max-sm:group-last/row:pb-0",
            fresh && "animate-row-slide",
            onRemove ? "sm:py-2 sm:pr-1 sm:pl-4" : "sm:px-4",
          )}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className={`[overflow-wrap:anywhere] ${listTitleClass}`}>
              {title}
            </p>
            {sub && (
              <p className={`[overflow-wrap:anywhere] ${listMetaClass}`}>
                {sub}
              </p>
            )}
          </div>
          {value && (
            <p className="shrink-0 text-right text-[15px] leading-5 font-semibold tabular-nums">
              {value}
            </p>
          )}
          {end}
          {onEdit && (
            // Phones: stretched over the row, so tapping the row edits it.
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground max-md:absolute max-md:inset-0 max-md:h-auto max-md:rounded-none max-md:opacity-0"
              disabled={disabled}
              aria-label={`Edit ${title}`}
              aria-pressed={editing}
              onClick={onEdit}
            >
              Edit
            </Button>
          )}
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative shrink-0 text-muted-foreground"
              disabled={disabled}
              aria-label={`Remove ${title}`}
              onClick={onRemove}
            >
              <XIcon aria-hidden="true" className="size-5" />
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

export function NothingYet({ title, line }: { title: string; line: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[15px] leading-5 font-semibold">{title}</p>
      <p className={listMetaClass}>{line}</p>
    </div>
  );
}

/**
 * Back, the step count and the main button. The main button says Skip for now
 * on an empty step; a half-typed row is added first, and the step stays open if
 * that fails.
 */
export function StepFooter({
  step,
  filled,
  busy,
  typed,
  add,
  next,
  back,
  label,
}: {
  step: SetupStep;
  /** Something is saved or typed on this step. */
  filled: boolean;
  busy: boolean;
  /** A row is typed but not added yet: it is added before moving on. */
  typed: boolean;
  add: () => Promise<boolean>;
  next: () => void;
  back: () => void;
  /** Replaces Continue, such as "Invite 2 and continue". */
  label?: string;
}) {
  const hint = `Step ${setupSteps.findIndex((s) => s.key === step) + 2} of ${setupSteps.length + 1}`;
  return (
    <Actions
      hint={hint}
      mobileHint={hint}
      back={
        <Button variant="ghost" disabled={busy} onClick={back}>
          Back
        </Button>
      }
      secondary={null}
      primary={
        <Button
          size="lg"
          // Outlined while the step's Add button is the solid one.
          variant={filled && !typed ? "default" : "outline"}
          className="w-full md:w-auto"
          disabled={busy}
          onClick={async () => {
            if (!typed || (await add())) next();
          }}
        >
          {filled ? (label ?? "Continue") : "Skip for now"}
        </Button>
      }
    />
  );
}
