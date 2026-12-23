import type { ReactNode } from "react";
import { ListChecksIcon } from "@phosphor-icons/react";
import { CategoryMark } from "@/components/features/templates/template-day";
import { costEach, costEachLabel } from "@/lib/money";
import type { TemplatePrep, TripTemplate } from "@/lib/templates";

/** A title and divided rows: a white card on desktop, full width on phones. */
function InfoCard({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="md:rounded-[20px] md:border md:border-border md:bg-card md:px-8 md:pt-7 md:pb-3"
    >
      <div className="space-y-1.5 pb-6 md:space-y-0.5 md:pb-[18px]">
        <h2
          id={id}
          className="text-[23px] leading-[30px] font-semibold tracking-[-0.02em] md:text-[26px] md:leading-[34px]"
        >
          {title}
        </h2>
        <p className="text-[15px] leading-[22px] text-muted-foreground">
          {lead}
        </p>
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function InfoRow({
  mark,
  title,
  sub,
  end,
}: {
  mark?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 border-t border-border py-[22px] md:gap-3.5 md:py-3.5">
      {mark}
      <div className="min-w-0 flex-1 space-y-1 md:space-y-0">
        <p className="text-[17px] leading-[25px] font-semibold [overflow-wrap:anywhere]">
          {title}
        </p>
        {sub && (
          <p className="text-[15px] leading-[22px] text-muted-foreground">
            {sub}
          </p>
        )}
      </div>
      {end}
    </li>
  );
}

const byDay = (offset: number) =>
  offset >= 0
    ? `By Day ${offset + 1}`
    : `${-offset} ${offset === -1 ? "day" : "days"} before`;

/** When a prep task is due: its own date, else the day of the plan it is for. */
export function prepWhen(task: TemplatePrep, template: TripTemplate) {
  if (task.day_offset !== null) return byDay(task.day_offset);
  const plan = template.content?.activities.find(
    (activity) => activity.ref === task.activity_ref,
  );
  return plan ? byDay(plan.day - 1) : "Any time";
}

export function CostPanel({ template }: { template: TripTemplate }) {
  const content = template.content;
  if (!content?.costs.length) return null;
  const activity = (ref: number | null) =>
    content.activities.find((plan) => plan.ref === ref);
  const prep = (ref: number | null) =>
    content.prep.find((task) => task.ref === ref);
  return (
    <InfoCard
      id="template-costs"
      title="Cost breakdown"
      lead="Shared costs, per person."
    >
      {content.costs.map((cost, i) => {
        const plan = activity(cost.activity_ref);
        const task = prep(cost.prep_ref);
        return (
          <InfoRow
            key={i}
            mark={
              plan ? (
                <CategoryMark category={plan.category} className="size-10" />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
                >
                  <ListChecksIcon className="size-5" />
                </span>
              )
            }
            title={cost.description}
            sub={
              plan
                ? `Day ${plan.day}`
                : task
                  ? prepWhen(task, template)
                  : undefined
            }
            end={
              <span className="shrink-0 text-right text-[17px] leading-[25px] font-semibold tabular-nums">
                {costEach(cost, template.group_size)}
              </span>
            }
          />
        );
      })}
      <InfoRow
        title="Total per person"
        end={
          <span className="text-right text-2xl leading-[34px] font-semibold tracking-[-0.02em] text-primary tabular-nums [overflow-wrap:anywhere] md:text-[26px]">
            {costEachLabel(template.cost_each)}
          </span>
        }
      />
    </InfoCard>
  );
}

export function PrepPanel({ template }: { template: TripTemplate }) {
  const prep = template.content?.prep ?? [];
  if (!prep.length) return null;
  return (
    <InfoCard
      id="template-prep"
      title="Before you go"
      lead={`${prep.length} ${prep.length === 1 ? "thing" : "things"} to do before the trip.`}
    >
      {prep.map((task) => {
        const who = task.kind === "everyone" ? "Everyone" : "One person";
        const when = prepWhen(task, template);
        return (
          <InfoRow
            key={task.ref}
            mark={
              <span
                aria-hidden="true"
                className="size-6 shrink-0 rounded-[7px] border-2 border-[#6f8277] bg-white"
              />
            }
            title={task.title}
            sub={
              <>
                {who}
                <span className="md:hidden">
                  {"  ·  "}
                  {when}
                </span>
              </>
            }
            end={
              <span className="shrink-0 text-right text-base leading-6 font-medium max-md:hidden">
                {when}
              </span>
            }
          />
        );
      })}
    </InfoCard>
  );
}
