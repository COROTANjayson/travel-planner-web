"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { TemplateFormDialog } from "@/components/features/templates/dialogs/template-form-dialog";
import { Button } from "@/components/ui/button";
import type { Trip } from "@/lib/trips";
import {
  templatesKey,
  useTemplatesApi,
  type TemplateInput,
} from "@/lib/templates";

/** Editors save the trip's plan, without people, notes or payments, as a private template. */
export function SaveTemplateDialog({
  trip,
  open,
  setOpen,
  withTrigger = false,
}: {
  trip: Trip;
  open: boolean;
  setOpen: (open: boolean) => void;
  withTrigger?: boolean;
}) {
  const api = useTemplatesApi();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (input: TemplateInput) => api.save(trip.id, input),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: templatesKey });
      setOpen(false);
      toast.success("Saved as a template.", {
        action: (
          <Link
            href={`/templates/${saved.id}`}
            className="font-medium underline"
          >
            View
          </Link>
        ),
      });
    },
  });
  return (
    <TemplateFormDialog
      title="Save as template"
      description="Keeps the days, activities, places, checklists, prep tasks and shared costs. People, notes and payments are left out."
      submitLabel="Save template"
      pendingLabel="Saving…"
      initialValue={{ name: trip.name, description: "" }}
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
