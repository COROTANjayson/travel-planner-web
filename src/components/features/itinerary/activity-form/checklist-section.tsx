"use client";

import { cn } from "@/lib/utils";
import { XIcon } from "@phosphor-icons/react";
import type { ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChecklistItem } from "@/lib/itinerary";
import { LengthHint } from "@/components/shared/length-hint";

export type ChecklistDraft = ChecklistItem & { key: number };

export function ChecklistSection({
  prefix,
  section,
  checklist,
  setChecklist,
  checklistAddButtonRef,
  addButton,
}: {
  prefix: string;
  section?: "details" | "place" | "notes" | "checklist";
  checklist: ChecklistDraft[];
  setChecklist: (checklist: ChecklistDraft[]) => void;
  checklistAddButtonRef: RefObject<HTMLButtonElement | null>;
  addButton: ReactNode;
}) {
  return (
    <section
      className={cn(section ? "space-y-2" : "border-t border-border py-2")}
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id={`${prefix}-checklist-label`}
          className="text-[18px] leading-7 font-bold text-foreground"
        >
          To do
        </h3>
      </div>
      <div
        className={cn("space-y-3", section ? "pt-4" : "pt-1 pb-4")}
        role="group"
        aria-labelledby={`${prefix}-checklist-label`}
      >
        {section && (
          <p className="text-sm leading-6 text-muted-foreground lg:max-w-[70ch]">
            A simple list of things to do during this activity.
          </p>
        )}
        <ol className="divide-y divide-border empty:hidden sm:rounded-xl sm:border sm:border-border sm:bg-card">
          {checklist.map((item, index) => (
            <li
              key={item.key}
              className="flex min-h-14 items-center gap-1 py-1 text-sm sm:px-2 leading-6 first:rounded-t-xl last:rounded-b-xl"
            >
              <span
                className="mx-2 size-1.5 shrink-0 rounded-full bg-primary/65"
                aria-hidden="true"
              />
              <Input
                className="min-w-0 flex-1 rounded-md border-0 bg-transparent px-2 font-medium text-foreground shadow-none caret-primary selection:bg-secondary selection:text-foreground placeholder:font-normal placeholder:italic placeholder:text-muted-foreground hover:bg-accent/40 focus:bg-accent/50 focus:outline-2 focus:-outline-offset-2 focus:outline-ring focus-visible:ring-0 dark:bg-transparent"
                aria-label={`To-do item ${index + 1}`}
                autoFocus={!section || (section === "checklist" && index === 0)}
                required
                maxLength={200}
                value={item.text}
                placeholder="Add a task…"
                onChange={(event) =>
                  setChecklist(
                    checklist.map((current) =>
                      current.key === item.key
                        ? { ...current, text: event.target.value }
                        : current,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-0"
                aria-label={`Remove to-do item ${index + 1}`}
                title="Remove item"
                onClick={() => {
                  setChecklist(
                    checklist.filter((current) => current.key !== item.key),
                  );
                  requestAnimationFrame(() =>
                    checklistAddButtonRef.current?.focus(),
                  );
                }}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        <LengthHint
          value={checklist.find((item) => item.text.length >= 200)?.text ?? ""}
          max={200}
          label="To-do items"
        />
        {addButton}
        <p className="text-sm leading-6 text-muted-foreground lg:max-w-[70ch]">
          {checklist.length}/50 items
        </p>
      </div>
    </section>
  );
}
