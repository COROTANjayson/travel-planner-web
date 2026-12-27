import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react";
import {
  Byline,
  TemplateScene,
  coverSky,
} from "@/components/features/templates/template-cover";
import { costEachLabel } from "@/lib/money";
import { templateCover, type TripTemplate } from "@/lib/templates";
import { cn } from "@/lib/utils";

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
export const Dot = () => (
  <span aria-hidden="true" className="mx-1.5">
    ·
  </span>
);
const cardLink =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function TemplateFacts({
  template,
  withCost = false,
  planned = false,
  className,
}: {
  template: TripTemplate;
  withCost?: boolean;
  /** "planned for 3 people", as on the detail cover. */
  planned?: boolean;
  className?: string;
}) {
  const each = costEachLabel(template.cost_each);
  return (
    <p className={cn("[overflow-wrap:anywhere]", className)}>
      <span className="font-semibold">{days(template.day_count)}</span> in{" "}
      {template.destination}
      <Dot />
      {planned ? (
        <>
          planned for{" "}
          <span className="font-semibold">{people(template.group_size)}</span>
        </>
      ) : (
        people(template.group_size)
      )}
      {withCost && each && (
        <>
          <Dot />
          about{" "}
          <span className="font-semibold whitespace-nowrap">
            {each}&nbsp;each
          </span>
        </>
      )}
    </p>
  );
}

/** One template in the browse grid and under New trip. The whole card opens it. */
export function TemplateCard({ template }: { template: TripTemplate }) {
  const kind = templateCover(template);
  const each = costEachLabel(template.cost_each);
  return (
    <Link
      href={`/templates/${template.id}`}
      className={cn(
        "relative flex h-[412px] flex-col gap-3 overflow-hidden rounded-3xl px-4 pt-5 pb-4 text-foreground md:px-6 md:gap-2",
        cardLink,
      )}
      style={{ background: coverSky(kind) }}
    >
      <TemplateScene kind={kind} scale={0.78} />
      <div className="relative flex flex-col gap-3 md:gap-2">
        <Byline template={template} />
        <h2 className="line-clamp-2 text-[22px] leading-7 font-semibold tracking-[-0.025em] [overflow-wrap:anywhere]">
          {template.name}
        </h2>
        <TemplateFacts template={template} className="text-sm leading-[21px]" />
        {template.description && (
          <p className="line-clamp-3 text-[15px] leading-[22px] [overflow-wrap:anywhere]">
            {template.description}
          </p>
        )}
        {each && (
          <p className="text-sm leading-[21px] [overflow-wrap:anywhere]">
            About <span className="font-semibold">{each} each</span>
          </p>
        )}
      </div>
    </Link>
  );
}

/** The newest template, large, at the top of Discover. */
export function FeaturedTemplate({ template }: { template: TripTemplate }) {
  const kind = templateCover(template);
  return (
    <Link
      href={`/templates/${template.id}`}
      className={cn(
        "group relative block overflow-hidden rounded-3xl px-4 pt-7 pb-[180px] text-foreground md:px-10 md:py-9",
        cardLink,
      )}
      style={{ background: coverSky(kind) }}
    >
      <TemplateScene kind={kind} scale={0.8} className="md:hidden" />
      <TemplateScene kind={kind} scale={1.25} className="max-md:hidden" />
      <div className="relative flex max-w-[500px] flex-col gap-4 md:gap-3.5">
        <Byline template={template} lead="Just shared by " />
        <h2 className="max-w-[250px] text-[27px] leading-[33px] font-semibold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] md:max-w-[340px] md:text-[38px] md:leading-[46px]">
          {template.name}
        </h2>
        {template.description && (
          <p className="line-clamp-4 text-[15px] leading-[23px] [overflow-wrap:anywhere] md:text-[17px] md:leading-[26px]">
            {template.description}
          </p>
        )}
        <TemplateFacts
          template={template}
          withCost
          className="text-sm leading-[22px] md:text-[15px]"
        />
        <span className="mt-4 hidden h-12 w-fit items-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground group-hover:bg-primary/90 md:inline-flex">
          See the trip
          <ArrowRightIcon aria-hidden="true" className="size-[18px]" />
        </span>
      </div>
    </Link>
  );
}
