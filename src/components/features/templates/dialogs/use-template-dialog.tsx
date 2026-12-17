"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { formatTripDates } from "@/lib/trips";
import { todayIn, useTemplatesApi, type TripTemplate } from "@/lib/templates";

/** Starts a new trip from the template on the chosen first day. */
export function UseTemplateDialog({
  template,
  open,
  setOpen,
}: {
  template: TripTemplate;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const api = useTemplatesApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [start, setStart] = useState(() => todayIn(template.time_zone));
  const use = useMutation({
    mutationFn: () => api.use(template.id, start),
    onSuccess: async ({ trip_id }) => {
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success("Trip created from template.");
      router.push(`/trips/${trip_id}`);
    },
  });
  let end: string | null = null;
  try {
    end = Temporal.PlainDate.from(start)
      .add({ days: template.day_count - 1 })
      .toString();
  } catch {
    end = null;
  }
  return (
    <TripDialog
      title="Use this template"
      description="Pick the first day. A new trip is made with the same activities and prep tasks; you add people and expenses yourself."
      className="md:max-w-[480px]"
      mobilePresentation="sheet"
      open={open}
      busy={use.isPending}
      onOpenChange={(next) => {
        if (use.isPending) return;
        use.reset();
        setOpen(next);
      }}
      trigger={
        <Button className="min-h-12 flex-1 rounded-full px-6 text-base md:flex-none">
          Use this template
        </Button>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (end && !use.isPending) use.mutate();
        }}
      >
        <FormField
          id="template-start"
          label="First day"
          type="date"
          required
          value={start}
          onChange={(event) => setStart(event.target.value)}
        />
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {end
            ? `${formatTripDates(start, end)} · ${template.day_count} ${template.day_count === 1 ? "day" : "days"} in ${template.destination}`
            : "Choose a valid date."}
        </p>
        {use.error && <TripError error={use.error} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={use.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="min-h-11"
            disabled={!end || use.isPending}
          >
            {use.isPending ? "Creating trip…" : "Create trip"}
          </Button>
        </div>
      </form>
    </TripDialog>
  );
}
