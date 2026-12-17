"use client";

import { Temporal } from "@js-temporal/polyfill";
import { ApiError, useApi } from "@/lib/api";
import type { Place } from "@/lib/places";

/** A frozen, people-free copy of a trip's plan. Days count from 1. */
export interface TripTemplate {
  id: number;
  author_user_id: number;
  source_trip_id: number | null;
  name: string;
  description: string;
  destination: string;
  destination_place_id: number | null;
  time_zone: string;
  day_count: number;
  group_size: number;
  visibility: "private" | "public";
  content?: TemplateContent;
  created_at: string;
  updated_at: string;
}

export interface TemplateContent {
  activities: TemplateActivity[];
  prep: TemplatePrep[];
  costs: TemplateCost[];
}

export interface TemplateActivity {
  ref: number;
  title: string;
  category: string;
  day: number;
  /** HH:MM in the template's time zone. */
  start_time: string;
  duration_minutes: number;
  place: Place | null;
  checklist: string[];
}

export interface TemplatePrep {
  ref: number;
  title: string;
  kind: "one_person" | "everyone";
  activity_ref: number | null;
  /** Days from the first trip day (0 is day 1). */
  day_offset: number | null;
}

export interface TemplateCost {
  description: string;
  currency: string;
  amount_minor: string;
  amount_basis: "group" | "per_person";
  activity_ref: number | null;
  prep_ref: number | null;
}

export interface TemplateInput {
  name: string;
  description: string;
}

export const templateNameMax = 200;
export const templateDescriptionMax = 500;
export const templatesKey = ["templates"];
export const templateKey = (id: number) => ["templates", id];

export function validTemplateID(value: string): number | null {
  if (!/^[0-9]+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

export function todayIn(zone: string) {
  return Temporal.Now.zonedDateTimeISO(zone).toPlainDate().toString();
}

export function useTemplatesApi() {
  const api = useApi();
  async function read<T>(path: string, init?: RequestInit): Promise<T> {
    const result = await api<T>(path, init);
    if (result === undefined)
      throw new ApiError(500, "Something went wrong. Please try again.");
    return result;
  }
  const json = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const trimmed = (input: TemplateInput) => ({
    name: input.name.trim(),
    description: input.description.trim(),
  });
  return {
    list: (signal?: AbortSignal) =>
      read<TripTemplate[]>("/api/v1/templates?limit=100", { signal }),
    get: (id: number, signal?: AbortSignal) =>
      read<TripTemplate>(`/api/v1/templates/${id}`, { signal }),
    save: (tripID: number, input: TemplateInput) =>
      read<TripTemplate>(
        `/api/v1/trips/${tripID}/templates`,
        json("POST", trimmed(input)),
      ),
    update: (id: number, input: TemplateInput) =>
      read<TripTemplate>(
        `/api/v1/templates/${id}`,
        json("PATCH", trimmed(input)),
      ),
    remove: (id: number) =>
      api<void>(`/api/v1/templates/${id}`, { method: "DELETE" }),
    use: (id: number, startDate: string) =>
      read<{ trip_id: number }>(
        `/api/v1/templates/${id}/trips`,
        json("POST", { start_date: startDate }),
      ),
  };
}
