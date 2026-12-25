"use client";

import { ArrowRightIcon, MapPinIcon, SunIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { activityCategoryColors, activityCategoryIcons } from "@/lib/itinerary";
import { costEach } from "@/lib/money";
import {
  formatDuration,
  mainPlan,
  partOfDay,
  type TemplateActivity,
  type TripTemplate,
} from "@/lib/templates";
import { cn } from "@/lib/utils";

// Solid marks for the chosen stop and each day's main plan, as in the design.
const solid: Record<string, string> = {
  Rest: "bg-[#65438b] text-white",
  Eating: "bg-[#945020] text-white",
  Travel: "bg-[#315da3] text-white",
  Activity: "bg-[#316747] text-white",
};

export function CategoryMark({
  category,
  on = false,
  className,
}: {
  category: string;
  on?: boolean;
  className?: string;
}) {
  const Glyph = activityCategoryIcons[category] ?? MapPinIcon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        (on ? solid : activityCategoryColors)[category] ??
          (on ? "bg-primary text-white" : "bg-secondary text-primary"),
        className,
      )}
    >
      <Glyph className="size-1/2" />
    </span>
  );
}

function SunMark({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-[#5c3a06]",
        on ? "bg-[#ffc979]" : "bg-[#fff3d6]",
        className,
      )}
    >
      <SunIcon className="size-[48%]" />
    </span>
  );
}

export const stopTitle = (plans: TemplateActivity[]) =>
  mainPlan(plans)?.title ?? "Free day";

// The route bobs up and down between stops on desktop, as drawn in the design.
const DROP = [20, 4, 22, 0, 16];

/** One stop per day on a dotted route; choosing one shows that day below. */
export function Glance({
  days,
  selected,
  select,
}: {
  days: TemplateActivity[][];
  selected: number;
  select: (day: number) => void;
}) {
  return (
    <ol className="-mx-5 flex overflow-x-auto px-5 pb-2 md:mx-0 md:gap-5 md:px-0">
      {days.map((plans, i) => {
        const main = mainPlan(plans);
        const on = i === selected;
        const y0 = DROP[i % DROP.length] + 32,
          y1 = DROP[(i + 1) % DROP.length] + 32,
          bend = i % 2 ? -26 : 26;
        return (
          <li
            key={i}
            className="w-[156px] shrink-0 md:w-auto md:min-w-[170px] md:flex-1"
          >
            <button
              type="button"
              aria-pressed={on}
              onClick={() => select(i)}
              className="group w-full rounded-2xl pr-6 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:pr-0"
            >
              <span className="relative mb-3.5 block h-[52px] md:mb-3 md:h-[88px]">
                {i < days.length - 1 && (
                  <>
                    <svg
                      aria-hidden="true"
                      className="absolute top-5 left-[60px] h-3 w-[88px] md:hidden"
                      viewBox="0 0 88 12"
                      fill="none"
                    >
                      <path
                        d={`M3 6C26 ${i % 2 ? 0 : 12} 60 ${i % 2 ? 12 : 0} 86 6`}
                        stroke="#7bb0a3"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="1 8"
                      />
                    </svg>
                    <svg
                      aria-hidden="true"
                      className="absolute top-0 left-8 h-[88px] w-[calc(100%+20px)] max-md:hidden"
                      viewBox="0 0 100 88"
                      preserveAspectRatio="none"
                      fill="none"
                    >
                      <path
                        d={`M0 ${y0}C40 ${y0 + bend} 60 ${y1 + bend} 100 ${y1}`}
                        stroke="#7bb0a3"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="1 9"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  </>
                )}
                <span
                  className="absolute left-0 rounded-full ring-[6px] ring-background md:top-[var(--drop)]"
                  style={
                    {
                      "--drop": `${DROP[i % DROP.length]}px`,
                    } as React.CSSProperties
                  }
                >
                  {main ? (
                    <CategoryMark
                      category={main.category}
                      on={on}
                      className="size-[52px] md:size-16"
                    />
                  ) : (
                    <SunMark on={on} className="size-[52px] md:size-16" />
                  )}
                </span>
              </span>
              <span className="block text-[13px] leading-[18px] font-semibold text-primary md:text-sm md:leading-5">
                Day {i + 1}
              </span>
              <span
                className={cn(
                  "mt-1 block text-[15px] leading-[21px] [overflow-wrap:anywhere] md:mt-0.5 md:text-base md:leading-[23px]",
                  on
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {stopTitle(plans)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function PlanRow({
  template,
  plan,
  showPart,
  last,
  main,
}: {
  template: TripTemplate;
  plan: TemplateActivity;
  showPart: boolean;
  last: boolean;
  main: boolean;
}) {
  const costs = (template.content?.costs ?? []).filter(
    (cost) => cost.activity_ref === plan.ref,
  );
  const part = partOfDay(plan.start_time);
  const meta = [plan.place?.name, formatDuration(plan.duration_minutes)]
    .filter(Boolean)
    .join("  ·  ");
  return (
    <li className="flex gap-3.5 md:gap-5">
      <div
        className={cn(
          "w-[84px] shrink-0 max-md:hidden",
          main ? "pt-3.5" : "pt-1",
        )}
      >
        {showPart && (
          <p className="text-[15px] leading-[22px] font-semibold">{part}</p>
        )}
        <p className="text-[15px] leading-[22px] text-muted-foreground tabular-nums">
          {plan.start_time}
        </p>
      </div>
      <div className="flex w-11 shrink-0 flex-col items-center gap-1.5 md:w-14">
        <CategoryMark
          category={plan.category}
          on={main}
          className={main ? "size-11 md:size-14" : "size-8 md:size-9"}
        />
        {!last && (
          <span
            aria-hidden="true"
            className="w-[3px] flex-1 bg-[radial-gradient(circle,#7bb0a3_1.5px,transparent_1.6px)] bg-[length:3px_9px] bg-repeat-y"
          />
        )}
      </div>
      <div
        className={cn(
          "min-w-0 flex-1 space-y-[7px] md:space-y-1",
          last ? "" : "pb-10 md:pb-7",
          main ? "md:pt-[11px]" : "pt-px",
        )}
      >
        <p className="text-sm leading-5 md:hidden">
          <span className="font-semibold">{part}</span>
          <span className="text-muted-foreground tabular-nums">
            {"  "}
            {plan.start_time}
          </span>
        </p>
        <h3
          className={cn(
            "font-semibold [overflow-wrap:anywhere]",
            main
              ? "text-[22px] leading-7 tracking-[-0.025em] md:text-lg md:leading-[26px] md:tracking-[-0.01em]"
              : "text-[17px] leading-[26px] tracking-[-0.01em] md:text-lg",
          )}
        >
          {plan.title}
        </h3>
        {meta && (
          <p className="text-[15px] leading-[22px] whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
            {meta}
          </p>
        )}
        {costs.map((cost, k) => (
          <p
            key={k}
            className="text-[15px] leading-6 [overflow-wrap:anywhere] md:hidden"
          >
            <span className="font-semibold tabular-nums">
              {costEach(cost, template.group_size)} each
            </span>
            <span className="text-muted-foreground">
              {"  "}
              {cost.description}
            </span>
          </p>
        ))}
      </div>
      {costs.length > 0 && (
        <div
          className={cn(
            "shrink-0 space-y-1 text-right max-md:hidden",
            main ? "pt-[11px]" : "pt-px",
          )}
        >
          {costs.map((cost, k) => (
            <div key={k}>
              <p className="text-[17px] leading-[26px] font-semibold tabular-nums">
                {costEach(cost, template.group_size)} each
              </p>
              <p className="text-[15px] leading-[22px] text-muted-foreground">
                {cost.description}
              </p>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

function FreeDay({ solo }: { solo: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#fdf3dc] px-5 pt-[22px] pb-[118px] md:pt-8 md:pr-[300px] md:pb-[34px] md:pl-7">
      <svg
        aria-hidden="true"
        className="absolute right-0 bottom-0 h-[110px] w-[235px] md:h-[150px] md:w-[320px]"
        viewBox="0 0 320 150"
        fill="none"
      >
        <circle cx="196" cy="66" r="34" fill="#ffc979" />
        <path
          d="M20 150C90 112 150 96 210 104S290 84 320 72V150Z"
          fill="#c6dfd9"
        />
        <path d="M70 150C140 126 220 128 320 104V150Z" fill="#9dc6bf" />
        <path d="M130 150C200 138 260 142 320 130V150Z" fill="#6ea69f" />
      </svg>
      <div className="relative space-y-1.5">
        <h3 className="text-[21px] leading-7 font-semibold tracking-[-0.02em]">
          {solo ? "A day to yourself" : "A day to yourselves"}
        </h3>
        <p className="text-[15px] leading-[23px]">
          Nothing is planned. Fill it with your own ideas, or keep it open.
        </p>
      </div>
    </div>
  );
}

/** The chosen day's plans in time order, its main plan marked larger. */
export function DayView({
  template,
  days,
  selected,
  select,
}: {
  template: TripTemplate;
  days: TemplateActivity[][];
  selected: number;
  select: (day: number) => void;
}) {
  const plans = days[selected] ?? [];
  const main = mainPlan(plans);
  const next = days[selected + 1];
  return (
    <section
      aria-labelledby="template-day-heading"
      className="space-y-8 md:space-y-6"
    >
      <div className="space-y-1.5 md:space-y-0.5">
        <h2
          id="template-day-heading"
          tabIndex={-1}
          className="text-[28px] leading-[34px] font-semibold tracking-[-0.03em] text-primary outline-none md:text-2xl md:leading-8"
        >
          Day {selected + 1}
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Times are in {template.destination} time ({template.time_zone})
        </p>
      </div>
      {plans.length === 0 ? (
        <FreeDay solo={template.group_size === 1} />
      ) : (
        <ol className="space-y-1.5">
          {plans.map((plan, k) => (
            <PlanRow
              key={plan.ref}
              template={template}
              plan={plan}
              showPart={
                k === 0 ||
                partOfDay(plans[k - 1].start_time) !==
                  partOfDay(plan.start_time)
              }
              last={k === plans.length - 1}
              main={plan === main}
            />
          ))}
        </ol>
      )}
      {next && (
        <Button
          variant="link"
          className="h-11 px-0 text-base font-semibold whitespace-normal text-primary"
          onClick={() => select(selected + 1)}
        >
          Day {selected + 2}: {stopTitle(next)}
          <ArrowRightIcon aria-hidden="true" className="size-[18px]" />
        </Button>
      )}
    </section>
  );
}
