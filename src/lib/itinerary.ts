"use client";

import {
  CoffeeIcon,
  AirplaneIcon,
  MountainsIcon,
  ForkKnifeIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, useApi } from "@/lib/api";
import { type Place } from "@/lib/places";
import { toast } from "sonner";

export const activityCategoryIcons: Record<string, Icon> = {
  Rest: CoffeeIcon,
  Eating: ForkKnifeIcon,
  Travel: AirplaneIcon,
  Activity: MountainsIcon,
};

/** Badge and selected-chip colours per category (Figma category/*). */
export const activityCategoryColors: Record<string, string> = {
  Rest: "bg-[#f0ebfa] text-[#65438b]",
  Eating: "bg-[#fff0e2] text-[#945020]",
  Travel: "bg-[#e8f0ff] text-[#315da3]",
  Activity: "bg-[#e6f4ec] text-[#316747]",
};

export const activityCategories = [
  "Rest",
  "Eating",
  "Travel",
  "Activity",
] as const;
export interface ChecklistItem {
  text: string;
  done: boolean;
}
import { expenseInput, type CostChange } from "./expenses";

export interface ActivityInput {
  expense_changes?: CostChange[];
  title: string;
  starts_at: string;
  ends_at: string;
  time_zone: string;
  notes: string;
  place_id: number | null;
  category: string;
  checklist: ChecklistItem[];
  /** The version the editor read; required when replacing an activity. */
  version?: number;
  /** Other activities to move in the same save, so nothing overlaps. */
  move_activities?: { id: number; version: number; starts_at: string }[];
}
/** An activity in the way of a save, and where it moves to. */
export interface ScheduleMove {
  id: number;
  title: string;
  version: number;
  starts_at: string;
  ends_at: string;
  new_starts_at: string;
  new_ends_at: string;
}
/** A save waiting for the user to move the activities it overlaps. */
export interface PendingConflict {
  moves: ScheduleMove[];
  /** The activity that can't move any later; the save needs another time. */
  noRoom: ScheduleMove | null;
  saving: boolean;
  /** The list was refreshed by a save from this window. */
  changed: boolean;
  error: Error | null;
  decide: (confirmed: boolean) => void;
}

/** The moves a refused save needs, if an overlap is why it failed. */
function scheduleConflict(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body as
    | { schedule_conflicts?: ScheduleMove[]; no_room?: ScheduleMove | null }
    | null
    | undefined;
  return body?.schedule_conflicts
    ? { moves: body.schedule_conflicts, noRoom: body.no_room ?? null }
    : null;
}

export interface Activity extends ActivityInput {
  id: number;
  version: number;
  trip_id: number;
  created_by_user_id: number;
  created_at: string;
  updated_at: string;
  place: Place | null;
}
export interface ActivityConflict {
  activity_ids: [number, number];
  overlap_starts_at: string;
  overlap_ends_at: string;
}
export const activityPageSize = 10;
export function activityInput(input: ActivityInput): ActivityInput {
  return {
    ...(input.expense_changes?.length
      ? {
          expense_changes: input.expense_changes.map((c) => ({
            ...expenseInput(c),
            ...(c.id ? { id: c.id } : {}),
          })),
        }
      : {}),
    title: input.title.trim(),
    starts_at: input.starts_at,
    ends_at: input.ends_at,
    time_zone: input.time_zone.trim(),
    notes: input.notes,
    place_id: input.place_id ?? null,
    category: input.category.trim(),
    checklist: input.checklist.map((item) => ({
      text: item.text.trim(),
      done: item.done,
    })),
    ...(input.version ? { version: input.version } : {}),
    ...(input.move_activities?.length
      ? { move_activities: input.move_activities }
      : {}),
  };
}

export const allActivitiesKey = (tripID: number) => [
  "trip",
  tripID,
  "activities",
  "all",
];

/** Every activity on the trip, in start order. The API pages at 100. */
export async function allActivities(
  api: ReturnType<typeof useApi>,
  tripID: number,
  signal?: AbortSignal,
) {
  const all: Activity[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api<Activity[]>(
      `/api/v1/trips/${tripID}/activities?limit=100&offset=${offset}`,
      { signal },
    );
    if (!page) throw new ApiError(500, "Unable to load activities.");
    all.push(...page);
    if (page.length < 100)
      return all.sort(
        (a, b) => a.starts_at.localeCompare(b.starts_at) || a.id - b.id,
      );
  }
}

export function useItineraryApi(
  tripID: number,
  onFailure: (error: Error) => void | Promise<void>,
) {
  const api = useApi();
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [conflict, setConflict] = useState<PendingConflict | null>(null);
  const base = `/api/v1/trips/${tripID}/activities`;
  async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
    const result = await api<T>(path, { signal });
    if (result === undefined)
      throw new ApiError(500, "Unable to load activities. Please try again.");
    return result;
  }
  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["trip", tripID, "activities"] }),
      client.invalidateQueries({ queryKey: ["trip", tripID, "conflicts"] }),
    ]);
  }, [client, tripID]);
  /**
   * Sends a change. One that would overlap other activities waits for the user, then goes
   * again with their moves; null when they go back instead.
   */
  async function send(
    method: "POST" | "PUT" | "DELETE",
    id?: number,
    input?: ActivityInput,
    requestKey?: string,
  ) {
    let body = input;
    let asked: ReturnType<typeof scheduleConflict> = null;
    try {
      for (;;) {
        let failed: Error | null = null;
        let changed = false;
        try {
          const result = await api<Activity>(
            id === undefined ? base : `${base}/${id}`,
            {
              method,
              ...(body
                ? {
                    headers: {
                      "Content-Type": "application/json",
                      ...(requestKey ? { "Idempotency-Key": requestKey } : {}),
                    },
                    body: JSON.stringify(activityInput(body)),
                  }
                : {}),
            },
          );
          return { result, moved: asked?.moves ?? [] };
        } catch (cause) {
          // Undo brings its own moves; other ones wouldn't undo anything, so it fails.
          const found = input?.move_activities?.length
            ? null
            : scheduleConflict(cause);
          if (found) {
            changed = asked !== null;
            asked = found;
          } else if (
            asked &&
            (!(cause instanceof ApiError) || cause.status >= 500)
          )
            failed = cause as Error;
          else throw cause;
        }
        const { moves, noRoom } = asked!;
        // Whatever was in the way is gone, so there is nothing to ask.
        const clear = !moves.length && !noRoom;
        if (!clear) {
          const waiting = { moves, noRoom, changed };
          const confirmed = await new Promise<boolean>((decide) =>
            setConflict({ ...waiting, error: failed, saving: false, decide }),
          );
          if (!confirmed) return null;
          setConflict({
            ...waiting,
            error: null,
            saving: true,
            decide: () => {},
          });
        }
        body = {
          ...input!,
          move_activities: moves.map((move) => ({
            id: move.id,
            version: move.version,
            starts_at: move.new_starts_at,
          })),
        };
      }
    } finally {
      setConflict(null);
    }
  }
  async function mutate(
    method: "POST" | "PUT" | "DELETE",
    id?: number,
    input?: ActivityInput,
    requestKey?: string,
    /** Replaces the usual toast; empty shows none. */
    message?: string,
  ) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const sent = await send(method, id, input, requestKey);
      if (!sent) {
        // What was in the way may be newer than the schedule on screen.
        // Not awaited: the form must unlock as the question closes, to take focus back.
        void refresh();
        return null;
      }
      const { result, moved } = sent;
      if (method !== "DELETE" && result === undefined)
        throw new ApiError(
          500,
          "Unable to save the activity. Please try again.",
        );
      const activityID = result?.id ?? id;
      const key = ["trip", tripID, "activity", activityID];
      await client.cancelQueries({ queryKey: key, exact: true });
      if (method === "DELETE")
        client.removeQueries({ queryKey: key, exact: true });
      else client.setQueryData(key, result);
      await refresh();
      // Activity edits and deletion also change linked financial records and Prep.
      await Promise.all(
        ["ledger", "expense-status", "personal-expenses", "prep"].map(
          (section) =>
            client.invalidateQueries({ queryKey: ["trip", tripID, section] }),
        ),
      );
      const success =
        message ??
        (method === "POST"
          ? "Activity created."
          : method === "PUT"
            ? "Activity updated."
            : "Activity deleted.");
      if (success) toast.success(success);
      return result ? { ...result, moved } : true;
    } catch (cause) {
      // Any conflict on a replace means saved data moved on; reload it either way.
      const conflict =
        method === "PUT" && cause instanceof ApiError && cause.status === 409;
      const stale = conflict && cause.message.includes("activity changed");
      const failure =
        cause instanceof ApiError && cause.status === 404
          ? new ApiError(
              404,
              "This activity is unavailable. The schedule has been refreshed.",
            )
          : stale
            ? new ApiError(
                409,
                "This activity changed elsewhere. The latest version is loaded and what you typed is kept; saving again replaces the parts you edited.",
              )
            : cause instanceof ApiError
              ? cause
              : new Error("Something went wrong. Please try again.");
      setError(failure);
      if (failure instanceof ApiError && failure.status === 404) {
        if (id !== undefined) {
          await client.cancelQueries({
            queryKey: ["trip", tripID, "activity", id],
            exact: true,
          });
          client.removeQueries({
            queryKey: ["trip", tripID, "activity", id],
            exact: true,
          });
        }
        await refresh();
      } else if (conflict) {
        // Reload the latest activity so the next save builds on it; drafts stay in the form.
        await Promise.all([
          client.invalidateQueries({
            queryKey: ["trip", tripID, "activity", id],
            exact: true,
          }),
          refresh(),
        ]);
      } else if (failure instanceof ApiError && failure.status === 403) {
        await onFailure(failure);
      }
      throw failure;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return {
    pending,
    error,
    conflict,
    reset: () => setError(null),
    refresh,
    list: (offset: number, signal?: AbortSignal) =>
      read<Activity[]>(
        `${base}?limit=${activityPageSize}&offset=${offset}`,
        signal,
      ),
    listRange: async (from: string, before: string, signal?: AbortSignal) => {
      const items: Activity[] = [];
      const size = 100;
      for (let offset = 0; ; offset += size) {
        const page = await read<Activity[]>(
          `${base}?limit=${size}&offset=${offset}&start_from=${encodeURIComponent(from)}&start_before=${encodeURIComponent(before)}`,
          signal,
        );
        items.push(...page);
        if (page.length < size) return items;
      }
    },
    get: (id: number, signal?: AbortSignal) =>
      read<Activity>(`${base}/${id}`, signal),
    conflicts: async (signal?: AbortSignal) => {
      // shortcut: read all conflicts before day filtering; add server date filtering if large trips make this slow.
      const all: ActivityConflict[] = [];
      for (let offset = 0; ; offset += activityPageSize) {
        const page = await read<ActivityConflict[]>(
          `${base}/conflicts?limit=${activityPageSize}&offset=${offset}`,
          signal,
        );
        all.push(...page);
        if (page.length < activityPageSize) return all;
      }
    },
    /** Null when the user went back from a schedule conflict. */
    save: (
      input: ActivityInput,
      id?: number,
      requestKey?: string,
      message?: string,
    ) =>
      mutate(id === undefined ? "POST" : "PUT", id, input, requestKey, message),
    remove: (id: number) => mutate("DELETE", id),
  };
}
