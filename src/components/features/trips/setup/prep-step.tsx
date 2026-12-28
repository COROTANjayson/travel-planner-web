"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFinance } from "@/components/features/expenses/use-finance";
import { DeletePrepTaskDialog } from "@/components/features/prep/dialogs/delete-prep-task-dialog";
import { PrepSelect } from "@/components/features/prep/prep-select";
import {
  EntryRow,
  SavedRows,
  StepFooter,
  useRowEntry,
  useFold,
  AddMore,
  useKeyedSave,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
import { memberLabel } from "@/lib/memberships";
import {
  dueLabel,
  prepKey,
  prepTitleError,
  usePrepApi,
  type PrepTask,
  type PrepTaskInput,
} from "@/lib/prep";

const whoOptions = [
  { value: "anyone", label: "Up for grabs" },
  { value: "me", label: "Me" },
  { value: "everyone", label: "Everyone" },
];

export function PrepStep(props: SetupStepProps) {
  const { trip, current, onFailure, next } = props;
  const api = usePrepApi(trip.id, onFailure);
  const tasks = useQuery({
    queryKey: prepKey(trip.id),
    queryFn: ({ signal }) => api.list(signal),
    retry: false,
  });
  const { ledger } = useFinance(props);
  const [title, setTitle] = useState("");
  const [who, setWho] = useState("anyone");
  const [due, setDue] = useState("");
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState<PrepTask | null>(null);
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const { add, added } = useRowEntry(async () => {
    const error = prepTitleError(title);
    setProblem(error ?? "");
    if (error) return null;
    const input: PrepTaskInput = {
      title: title.trim(),
      kind: who === "everyone" ? "everyone" : "one_person",
      assignee_user_id: who === "me" ? current.user_id : null,
      activity_id: null,
      date: null,
      due_date: due || null,
    };
    if (!(await keyed(input, (key) => api.create(input, key, "")))) return null;
    setTitle("");
    setDue("");
    return input.title;
  }, name);

  const doing = (task: PrepTask) =>
    task.kind === "everyone"
      ? "Everyone"
      : !task.assignee
        ? "Up for grabs"
        : task.assignee.user_id === current.user_id
          ? "Me"
          : memberLabel(task.assignee);
  const rows = tasks.data ?? [];
  const typed = !!title.trim();
  const { more, entering, folded, fold, open } = useFold(
    rows.length > 0,
    add,
    name,
  );
  const entryRow = (
    <EntryRow
      className="md:grid-cols-[minmax(0,1fr)_13rem_11rem_auto]"
      busy={api.pending && !removing}
      problem={problem}
      added={added}
      onAdd={() => void fold()}
    >
      <div className="min-w-0 space-y-2">
        <FormField
          ref={name}
          id="setup-task"
          label="Task"
          placeholder="e.g. Book the ferry"
          autoComplete="off"
          required
          maxLength={200}
          aria-invalid={!!problem}
          aria-describedby={problem ? "setup-problem" : undefined}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setProblem("");
            if (api.error) api.reset();
          }}
        />
        <LengthHint value={title} max={200} label="Tasks" />
      </div>
      <PrepSelect
        id="setup-task-who"
        label="Who"
        options={whoOptions}
        value={who}
        onChange={setWho}
      />
      <FormField
        id="setup-task-due"
        label="Deadline"
        type="date"
        value={due}
        onChange={(event) => setDue(event.target.value)}
      />
    </EntryRow>
  );
  return (
    <div className="space-y-7">
      {!rows.length && entryRow}
      {api.error && !removing && <TripError error={api.error} />}
      {tasks.isError && !tasks.data && (
        <TripError
          title="Your tasks couldn’t load"
          error={tasks.error}
          retry={() => void tasks.refetch()}
          pending={tasks.isFetching}
        />
      )}
      <SavedRows
        label="Tasks added"
        disabled={api.pending}
        rows={rows.map((task) => ({
          id: task.id,
          title: task.title,
          meta: [doing(task), dueLabel(task)?.text].filter(Boolean).join(" · "),
          onRemove: () => {
            api.reset();
            setRemoving(task);
          },
        }))}
      />
      {rows.length > 0 &&
        (entering ? (
          entryRow
        ) : (
          <AddMore
            label="Add task"
            added={added}
            open={open}
            buttonRef={more}
          />
        ))}
      <StepFooter
        step="prep"
        tripID={trip.id}
        filled={typed || rows.length > 0}
        busy={api.pending}
        typed={typed}
        add={() => add(false)}
        next={next}
      />
      {removing && (
        <DeletePrepTaskDialog
          api={api}
          task={removing}
          expenses={
            ledger.data?.expenses.filter((e) => e.prep_task_id === removing.id)
              .length
          }
          finalFocus={folded && rows.length > 1 ? more : name}
          onClose={() => {
            api.reset();
            setRemoving(null);
          }}
        />
      )}
    </div>
  );
}
