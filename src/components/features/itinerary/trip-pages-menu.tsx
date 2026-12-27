"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ListChecksIcon,
  MoneyWavyIcon,
  CaretUpIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

const circle = "size-12 border-border shadow-[0_5px_18px_#123c401a]";

/**
 * Phones: one floating button above Add activity that unfolds into Expenses
 * and Prep. Tapping outside, pressing Escape or tapping it again folds it back.
 */
export function TripPagesMenu({ tripID }: { tripID: number }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const listID = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    // Folded, the hidden links still take up room; only the visible buttons
    // catch taps so the itinerary underneath stays usable.
    <nav
      ref={root}
      aria-label="Trip pages"
      className="pointer-events-none grid justify-items-end gap-3"
    >
      <div
        id={listID}
        data-open={open}
        // Visibility flips after the fold-out finishes, removing the links
        // from taps, focus and screen readers while folded.
        className="group/pages invisible grid gap-3 transition-[visibility] duration-150 data-[open=true]:pointer-events-auto data-[open=true]:visible data-[open=true]:duration-0"
      >
        {(
          [
            ["Expenses", "expenses", MoneyWavyIcon],
            ["Prep", "prep", ListChecksIcon],
          ] as const
        ).map(([label, path, Icon], index) => (
          <Button
            key={path}
            variant="outline"
            size="icon"
            // Unfolds nearest first; folds farthest first, a little faster.
            style={
              {
                "--open-delay": `${(1 - index) * 40}ms`,
                "--close-delay": `${index * 30}ms`,
              } as CSSProperties
            }
            className={`${circle} translate-y-3 scale-90 opacity-0 transition-[opacity,translate,scale] delay-(--close-delay) duration-150 ease-[cubic-bezier(0.4,0,1,1)] group-data-[open=true]/pages:translate-y-0 group-data-[open=true]/pages:scale-100 group-data-[open=true]/pages:opacity-100 group-data-[open=true]/pages:delay-(--open-delay) group-data-[open=true]/pages:duration-200 group-data-[open=true]/pages:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:transition-opacity`}
            aria-label={label}
            render={<Link href={`/trips/${tripID}/${path}`} />}
            nativeButton={false}
          >
            <Icon aria-hidden="true" className="size-5" />
          </Button>
        ))}
      </div>
      <Button
        ref={toggle}
        variant="outline"
        size="icon"
        className={`${circle} pointer-events-auto grid [&>svg]:col-start-1 [&>svg]:row-start-1 [&>svg]:transition-[opacity,rotate] [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:[&>svg]:transition-opacity`}
        aria-label={open ? "Hide Expenses and Prep" : "Expenses and Prep"}
        aria-expanded={open}
        aria-controls={listID}
        onClick={() => setOpen((value) => !value)}
      >
        {/* The chevron turns into the close cross and back. */}
        <CaretUpIcon
          aria-hidden="true"
          className={`size-5 ${open ? "rotate-90 opacity-0 motion-reduce:rotate-0" : ""}`}
        />
        <XIcon
          aria-hidden="true"
          className={`size-5 ${open ? "" : "-rotate-90 opacity-0 motion-reduce:rotate-0"}`}
        />
      </Button>
    </nav>
  );
}
