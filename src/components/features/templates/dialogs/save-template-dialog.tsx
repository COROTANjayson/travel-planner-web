"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { TemplateFormDialog } from "@/components/features/templates/dialogs/template-form-dialog";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import type { Activity } from "@/lib/itinerary";
import type { Trip } from "@/lib/trips";
import {
  suggestCover,
  templatesKey,
  useTemplatesApi,
  type TemplateInput,
} from "@/lib/templates";

/**
 * Editors save the trip's plan, without people, notes or payments, as a private
 * template. The trip's owner can share it with everyone instead.
 */
export function SaveTemplateDialog({
  trip,
  open,
  setOpen,
  canShare = false,
  withTrigger = false,
}: {
  trip: Trip;
  open: boolean;
  setOpen: (open: boolean) => void;
  canShare?: boolean;
  withTrigger?: boolean;
}) {
  const api = useTemplatesApi();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (input: TemplateInput) => api.save(trip.id, input),
    // The trip changed since the owner checked it: show the list again, fresh.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void queryClient.invalidateQueries({
          queryKey: ["trip", trip.id, "template-preview"],
        });
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: templatesKey });
      setOpen(false);
      const shared = saved.visibility === "public";
      toast.success(
        shared ? "Shared with everyone." : "Saved. Only you can see it.",
        {
          action: (
            <Link
              href={`/templates/${saved.id}`}
              className="font-medium underline"
            >
              View
            </Link>
          ),
        },
      );
    },
  });
  // The trip page has already loaded its activities; their titles help pick the cover.
  const activities = queryClient
    .getQueriesData<Activity[]>({
      queryKey: ["trip", trip.id, "activities", "board"],
    })
    .flatMap(([, data]) => data ?? []);
  const suggested = suggestCover({
    time_zone: trip.time_zone,
    name: trip.name,
    description: "",
    destination: trip.destination,
    content: { activities },
  });
  return (
    <TemplateFormDialog
      title="Save as template"
      description="Keeps the days, activities, places, checklists, prep tasks and shared costs. People, notes and payments are left out."
      submitLabel="Save template"
      pendingLabel="Saving…"
      initialValue={{
        name: trip.name,
        description: "",
        cover: suggested,
        visibility: "private",
      }}
      suggested={suggested}
      onlyYou
      canShare={canShare}
      reviewTripID={trip.id}
      open={open}
      setOpen={setOpen}
      pending={save.isPending}
      error={save.error}
      reset={save.reset}
      onSubmit={(input) => save.mutate(input)}
      trigger={
        withTrigger ? (
          <Button
            variant="ghost"
            className="[padding:0] size-11 min-h-11 [&]:[color:var(--muted-foreground)] [&:hover]:[color:var(--foreground)]"
            aria-label="Save as template"
            title="Save as template"
          >
            <BookmarkSimpleIcon aria-hidden="true" className="size-5" />
          </Button>
        ) : undefined
      }
    />
  );
}
