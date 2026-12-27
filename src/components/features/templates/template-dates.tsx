"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { CalendarDotsIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { dateStrip, lastDay } from "@/lib/templates";
import { cn } from "@/lib/utils";

const at = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
const longDay = (date: string) =>
  at(date, { weekday: "long", month: "short", day: "numeric" });

export const startFromTemplateHref = (id: number, leave: string) =>
  `/trips/new?template=${id}&start=${leave}`;

function Strip({
  leave,
  dayCount,
  today,
  wide,
  pick,
}: {
  leave: string;
  dayCount: number;
  today: string;
  wide: boolean;
  pick: (date: string) => void;
}) {
  const days = dateStrip(leave, dayCount, wide);
  return (
    <ol
      className={cn(
        "grid h-[84px]",
        wide ? "grid-cols-14 max-md:hidden" : "grid-cols-7 md:hidden",
      )}
      aria-label="Tap a day to leave on it"
    >
      {days.map(({ date, inTrip, first }, i) => {
        const prev = days[i - 1]?.inTrip,
          next = days[i + 1]?.inTrip;
        return (
          <li
            key={date}
            className={cn(
              "flex",
              inTrip && "bg-[#ffc875]",
              inTrip && !prev && "rounded-l-[22px]",
              inTrip && !next && "rounded-r-[22px]",
            )}
          >
            <button
              type="button"
              disabled={date < today}
              aria-pressed={first}
              aria-label={`Leave on ${longDay(date)}`}
              onClick={() => pick(date)}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white disabled:opacity-40",
                first && "bg-white",
                !inTrip && "hover:bg-[var(--ocean-raised)]",
              )}
            >
              <span
                className={cn(
                  "text-sm leading-5 font-medium",
                  inTrip ? "text-foreground" : "text-[var(--ocean-text)]",
                )}
              >
                {at(date, { weekday: "short" })}
              </span>
              <span
                className={cn(
                  "text-2xl leading-8 font-semibold tabular-nums",
                  inTrip ? "text-foreground" : "text-white",
                )}
              >
                {at(date, { day: "numeric" })}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** "When do you want to go?": pick the leaving day; the whole trip lights up. */
export function ClosingBanner({
  templateID,
  dayCount,
  leave,
  today,
  setLeave,
}: {
  templateID: number;
  dayCount: number;
  leave: string;
  today: string;
  setLeave: (date: string) => void;
}) {
  const [calendar, setCalendar] = useState(false);
  const home = lastDay(leave, dayCount);
  return (
    <section
      aria-labelledby="template-when"
      className="space-y-7 rounded-3xl bg-[var(--ocean)] px-5 py-8 text-white max-md:-mx-5 max-md:rounded-none md:space-y-8 md:px-11 md:py-10"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <h2
          id="template-when"
          className="text-[25px] leading-8 font-semibold tracking-[-0.025em] md:text-[22px] md:leading-[30px]"
        >
          When do you want to go?
        </h2>
        <Popover open={calendar} onOpenChange={setCalendar}>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="flex h-12 w-fit items-center gap-2.5 rounded-full border border-[#7bb0a3] pr-5 pl-[18px] text-base leading-[22px] font-semibold hover:bg-[var(--ocean-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aqua)]"
                aria-label={`Choose another date. ${at(leave, { month: "long", year: "numeric" })}`}
              />
            }
          >
            <CalendarDotsIcon aria-hidden="true" className="size-5" />
            {at(leave, { month: "long", year: "numeric" })}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-2">
            <Calendar
              autoFocus
              mode="single"
              showOutsideDays={false}
              defaultMonth={parseISO(leave)}
              selected={parseISO(leave)}
              disabled={{ before: parseISO(today) }}
              onSelect={(day) => {
                if (!day) return;
                setLeave(format(day, "yyyy-MM-dd"));
                setCalendar(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <Strip
        leave={leave}
        dayCount={dayCount}
        today={today}
        wide
        pick={setLeave}
      />
      <Strip
        leave={leave}
        dayCount={dayCount}
        today={today}
        wide={false}
        pick={setLeave}
      />
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <p
          aria-live="polite"
          className="text-[17px] leading-7 text-[var(--ocean-text)] md:text-[19px]"
        >
          Leave{" "}
          <span className="font-semibold text-white">{longDay(leave)}</span>
          <br className="md:hidden" />
          <span className="md:hidden">Home </span>
          <span className="max-md:hidden"> and get home </span>
          <span className="font-semibold text-white">{longDay(home)}</span>
        </p>
        <Button
          size="lg"
          className="rounded-full bg-[var(--aqua)] px-6 text-base font-semibold text-[var(--ocean)] hover:bg-[#d5efe8] max-md:hidden"
          render={<Link href={startFromTemplateHref(templateID, leave)} />}
          nativeButton={false}
        >
          Use this template
        </Button>
      </div>
    </section>
  );
}
