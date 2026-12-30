"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDotsIcon } from "@phosphor-icons/react";
import { fieldRequired } from "@/components/shared/field-required";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

/** One date, YYYY-MM-DD or "" for none: a field that opens a calendar. */
export function DateField({
  id,
  label,
  required = false,
  value,
  onChange,
  invalid = false,
}: {
  id: string;
  label: string;
  /** A required date can be changed but not cleared. */
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const day = value ? parseISO(value) : undefined;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className={required ? fieldRequired : undefined}>
        {label}
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? "setup-problem" : undefined}
              className="setup-field h-auto min-h-12 w-full justify-start gap-2.5 rounded-lg border-input px-3 text-left font-normal md:min-h-11"
            />
          }
        >
          <CalendarDotsIcon
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
          <span
            className={`min-w-0 flex-1 truncate text-base ${day ? "" : "text-muted-foreground"}`}
          >
            {day ? format(day, "MMM d, yyyy") : "Pick a date"}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          collisionAvoidance={{ side: "shift", align: "shift" }}
          className="w-auto max-w-[calc(100vw-2rem)] rounded-xl p-3 shadow-lg"
        >
          <Calendar
            autoFocus
            aria-label={label}
            mode="single"
            required={required}
            defaultMonth={day}
            selected={day}
            // Picking the chosen day again clears an optional date.
            onSelect={(next: Date | undefined) => {
              onChange(next ? format(next, "yyyy-MM-dd") : "");
              setOpen(false);
            }}
            className="bg-transparent p-0"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
