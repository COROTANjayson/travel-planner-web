"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFinance } from "@/components/features/expenses/use-finance";
import { DeletePrepTaskDialog } from "@/components/features/prep/dialogs/delete-prep-task-dialog";
import { PrepSelect } from "@/components/features/prep/prep-select";
import {
  AddStep,
  AddedHead,
  AddedList,
  AddedRow,
  NothingYet,
  QuickAdds,
  StepFooter,
  noteClass,
  noteSize,
  useDrawer,
  useNewRows,
  useRowEntry,
  useKeyedSave,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { DateField } from "@/components/features/trips/setup/date-field";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripError } from "@/components/shared/trip-states";
import { dateLabel } from "@/lib/activity-time";
import { useApi } from "@/lib/api";
import { allActivities, allActivitiesKey } from "@/lib/itinerary";
import { memberLabel } from "@/lib/memberships";
import {
  prepKey,
  prepTitleError,
  takesPart,
  usePrepApi,
  type PrepTask,
  type PrepTaskInput,
} from "@/lib/prep";
import { plural } from "@/lib/utils";

const common = [
  "Book transport",
  "Reserve a room",
  "Check IDs",
  "Get travel insurance",
  "Pack chargers",
];

/** Tasks before the trip: what, what for, who and by when. */
export function PrepStep(props: SetupStepProps) {
  const { trip, current, participants, onFailure, next, back } = props;
  const read = useApi();
  const api = usePrepApi(trip.id, onFailure);
  const tasks = useQuery({
    queryKey: prepKey(trip.id),
    queryFn: ({ signal }) => api.list(signal),
    retry: false,
  });
  // Only fills "What is it for?"; without it a task is still for the whole trip.
  const activities = useQuery({
    queryKey: allActivitiesKey(trip.id),
    queryFn: ({ signal }) => allActivities(read, trip.id, signal),
    retry: false,
  });
  const { ledger } = useFinance(props);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("0");
  const [who, setWho] = useState("anyone");
  const [due, setDue] = useState("");
  const [problem, setProblem] = useState("");
  const [editing, setEditing] = useState<PrepTask | null>(null);
  const [removing, setRemoving] = useState<PrepTask | null>(null);
  const drawer = useDrawer();
  const name = useRef<HTMLInputElement>(null);
  const keyed = useKeyedSave();
  const reset = () => {
    // An edited task's choices don't carry over to the next new one.
    if (editing) setWho("anyone");
    setEditing(null);
    setTitle("");
    setSubject("0");
    setDue("");
    setProblem("");
    if (api.error) api.reset();
  };
  const { add, added } = useRowEntry(async () => {
    const error = prepTitleError(title);
    setProblem(error ? "Name the task first." : "");
    if (error) return null;
    const person = /^\d+$/.test(who) ? Number(who) : null;
    const input: PrepTaskInput = {
      title: title.trim(),
      kind: who === "everyone" ? "everyone" : "one_person",
      assignee_user_id: who === "me" ? current.user_id : person,
      activity_id: Number(subject) || null,
      // Not shown here, so an edit keeps the day it is on.
      date: editing?.date ?? null,
      due_date: due || null,
    };
    if (editing) {
      const details = {
        title: input.title,
        kind: input.kind,
        activity_id: input.activity_id,
        date: input.date,
        due_date: input.due_date,
      };
      if (!(await api.update(editing.id, details, ""))) return null;
      // A different kind starts the task over, so who does it is set after.
      if (
        input.kind === "one_person" &&
        (editing.kind !== "one_person" ||
          (editing.assignee?.user_id ?? null) !== input.assignee_user_id) &&
        !(await api.assign(editing.id, input.assignee_user_id))
      )
        return null;
    } else if (!(await keyed(input, (key) => api.create(input, key, ""))))
      return null;
    reset();
    drawer.setOpen(false);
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
  const fresh = useNewRows(tasks.data?.map((task) => task.id));
  // The ones due first at the top; no deadline last.
  const rows = [...(tasks.data ?? [])].sort((a, b) =>
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
  );
  const typed = !drawer.phone && !!title.trim();
  const have = new Set(rows.map((task) => task.title.toLowerCase()));
  const form = (
    <>
      <div className="space-y-2">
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
        {problem && (
          <p
            id="setup-problem"
            role="alert"
            className="text-[13px] leading-5 text-destructive"
          >
            {problem}
          </p>
        )}
        <LengthHint value={title} max={200} label="Tasks" />
      </div>
      <QuickAdds
        title="Common tasks"
        items={common
          .filter((task) => !have.has(task.toLowerCase()))
          .slice(0, 4)
          .map((task) => ({ value: task, label: task }))}
        onPick={(label) => {
          setTitle(label);
          setProblem("");
          name.current?.focus();
        }}
      />
      <PrepSelect
        id="setup-task-for"
        label="What is it for?"
        options={[
          { value: "0", label: "Whole trip" },
          ...[...(activities.data ?? [])]
            .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
            .map((activity) => ({
              value: String(activity.id),
              label: activity.title,
            })),
        ]}
        value={subject}
        onChange={setSubject}
      />
      <div className="space-y-2">
        <div className="grid grid-cols-2 items-start gap-3">
          <PrepSelect
            id="setup-task-who"
            label="Who"
            options={[
              { value: "anyone", label: "Up for grabs" },
              { value: "me", label: "Me" },
              { value: "everyone", label: "Everyone" },
              ...participants
                .filter(
                  (person) =>
                    takesPart(person) && person.user_id !== current.user_id,
                )
                .map((person) => ({
                  value: String(person.user_id),
                  label: memberLabel(person),
                })),
            ]}
            value={who}
            onChange={setWho}
          />
          <DateField
            id="setup-task-due"
            label="Deadline"
            value={due}
            onChange={setDue}
          />
        </div>
        {due > trip.start_date ? (
          <p className={`${noteSize} text-[#625333]`}>
            This is after the trip starts. You can still add it.
          </p>
        ) : (
          <p className={noteClass}>
            The trip starts {dateLabel(trip.start_date)}. You can pick invited
            people once they join.
          </p>
        )}
      </div>
    </>
  );
  const list = (
    <>
      {tasks.isError && !tasks.data && (
        <TripError
          title="Your tasks couldn’t load"
          error={tasks.error}
          retry={() => void tasks.refetch()}
          pending={tasks.isFetching}
        />
      )}
      {rows.length ? (
        <>
          <AddedHead
            title="Before you go"
            detail={plural(rows.length, "task")}
          />
          <AddedList label="Tasks added">
            {rows.map((task) => (
              <AddedRow
                key={task.id}
                fresh={fresh.includes(task.id)}
                title={task.title}
                sub={[
                  doing(task),
                  task.due_date
                    ? `Due ${dateLabel(task.due_date)}`
                    : "No deadline",
                  task.activity?.title,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                disabled={api.pending}
                editing={editing?.id === task.id}
                onEdit={() => {
                  if (editing?.id === task.id) return reset();
                  api.reset();
                  setProblem("");
                  setEditing(task);
                  setTitle(task.title);
                  setSubject(String(task.activity?.id ?? 0));
                  setDue(task.due_date ?? "");
                  setWho(
                    task.kind === "everyone"
                      ? "everyone"
                      : !task.assignee
                        ? "anyone"
                        : task.assignee.user_id === current.user_id
                          ? "me"
                          : String(task.assignee.user_id),
                  );
                  drawer.setOpen(true);
                  name.current?.focus();
                }}
                onRemove={() => {
                  api.reset();
                  setRemoving(task);
                }}
              />
            ))}
          </AddedList>
          {trip.source_template_id && (
            <p className={noteClass}>
              From the template. “By Day 1” became {dateLabel(trip.start_date)},
              and one-person tasks are up for grabs.
            </p>
          )}
        </>
      ) : (
        tasks.data && (
          <NothingYet
            title="No tasks yet"
            line="The ones due first will be at the top."
          />
        )
      )}
    </>
  );
  return (
    <div className="space-y-7 laptop:space-y-4">
      <AddStep
        noun="task"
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
        step="prep"
        filled={typed || rows.length > 0}
        busy={api.pending}
        typed={typed}
        add={() => add(false)}
        next={next}
        back={back}
      />
      {removing && (
        <DeletePrepTaskDialog
          api={api}
          task={removing}
          expenses={
            ledger.data?.expenses.filter((e) => e.prep_task_id === removing.id)
              .length
          }
          finalFocus={name}
          onClose={() => {
            api.reset();
            if (editing?.id === removing.id) reset();
            setRemoving(null);
          }}
        />
      )}
    </div>
  );
}
