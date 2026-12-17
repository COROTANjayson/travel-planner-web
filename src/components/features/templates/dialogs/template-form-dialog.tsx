"use client";

import { useState, type ReactElement } from "react";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  templateDescriptionMax,
  templateNameMax,
  type TemplateInput,
} from "@/lib/templates";

/** Name and description form, used to save a trip as a template and to rename one. */
export function TemplateFormDialog({
  title,
  description,
  submitLabel,
  pendingLabel,
  initialValue,
  open,
  setOpen,
  trigger,
  pending,
  error,
  onSubmit,
  reset,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pendingLabel: string;
  initialValue: TemplateInput;
  open: boolean;
  setOpen: (open: boolean) => void;
  trigger?: ReactElement;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: TemplateInput) => void;
  reset: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const blank = !value.name.trim();
  return (
    <TripDialog
      title={title}
      description={description}
      className="md:max-w-[520px]"
      mobilePresentation="sheet"
      open={open}
      busy={pending}
      trigger={trigger}
      onOpenChange={(next) => {
        if (pending) return;
        reset();
        // Each opening starts from the current values.
        if (next) setValue(initialValue);
        setOpen(next);
      }}
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending && !blank) onSubmit(value);
        }}
      >
        <div className="space-y-2">
          <FormField
            id="template-name"
            label="Template name"
            required
            maxLength={templateNameMax}
            value={value.name}
            onChange={(event) =>
              setValue({ ...value, name: event.target.value })
            }
          />
          <LengthHint
            value={value.name}
            max={templateNameMax}
            label="Template name"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="template-description">Description (optional)</Label>
          <textarea
            id="template-description"
            rows={3}
            maxLength={templateDescriptionMax}
            value={value.description}
            placeholder="Who is it for, what makes it good?"
            onChange={(event) =>
              setValue({ ...value, description: event.target.value })
            }
            className="w-full min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30 disabled:opacity-50"
          />
          <LengthHint
            value={value.description}
            max={templateDescriptionMax}
            label="Description"
          />
        </div>
        {error && <TripError error={error} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => {
              reset();
              setOpen(false);
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="min-h-11"
            disabled={pending || blank}
          >
            {pending ? pendingLabel : submitLabel}
          </Button>
        </div>
      </form>
    </TripDialog>
  );
}
