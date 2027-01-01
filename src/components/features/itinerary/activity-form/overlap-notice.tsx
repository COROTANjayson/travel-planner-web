"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { TripError } from "@/components/shared/trip-states";

export function OverlapNotice({
  overlaps,
}: {
  overlaps: UseQueryResult<
    | Array<{ id: number; title: string; starts_at: string; ends_at: string }>
    | undefined
  >;
}) {
  return overlaps.isPending ? (
    <p role="status" className="text-sm">
      Checking other activities…
    </p>
  ) : overlaps.isError ? (
    <TripError error={overlaps.error} retry={() => void overlaps.refetch()} />
  ) : overlaps.data && overlaps.data.length > 0 ? (
    <p role="alert" className="text-sm wrap-break-word text-destructive">
      Conflicts with {overlaps.data.map((item) => item.title).join(", ")}. You
      can move {overlaps.data.length === 1 ? "it" : "them"} when you save.
    </p>
  ) : null;
}
