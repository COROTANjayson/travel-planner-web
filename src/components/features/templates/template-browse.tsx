"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FeaturedTemplate,
  TemplateCard,
} from "@/components/features/templates/template-card";
import {
  TemplateScene,
  coverSky,
} from "@/components/features/templates/template-cover";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import {
  templateLengths,
  templatesKey,
  useTemplatesApi,
  type TemplateFilter,
  type TemplateLength,
} from "@/lib/templates";
import { cn } from "@/lib/utils";

function readFilter(params: URLSearchParams): TemplateFilter {
  const days = params.get("days") ?? "";
  return {
    scope: params.get("scope") === "mine" ? "mine" : "discover",
    q: params.get("q") ?? "",
    days: templateLengths.some(([value]) => value === days)
      ? (days as TemplateLength)
      : "",
  };
}

const chip =
  "inline-flex h-11 shrink-0 items-center rounded-full px-[18px] text-sm leading-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Browse: Discover (everyone's shared templates) and Saved by me, with search and length filters in the URL. */
export function TemplateBrowse() {
  const api = useTemplatesApi();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filter = readFilter(params);
  const [search, setSearch] = useState(filter.q);
  const [lastQ, setLastQ] = useState(filter.q);
  if (lastQ !== filter.q) {
    // Back and forward change q in the URL; keep the field in step.
    setLastQ(filter.q);
    setSearch(filter.q);
  }
  // shortcut: shows the first 100 matches; add paging once there are more.
  const templates = useQuery({
    queryKey: [...templatesKey, filter],
    queryFn: ({ signal }) => api.list(filter, signal),
    retry: false,
  });

  const go = (next: Partial<TemplateFilter>) => {
    const merged = { ...filter, ...next };
    const query = new URLSearchParams();
    if (merged.scope === "mine") query.set("scope", "mine");
    if (merged.q.trim()) query.set("q", merged.q.trim());
    if (merged.days) query.set("days", merged.days);
    router.replace(query.size ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    go({ q: search });
  };
  const filtered = Boolean(filter.q.trim() || filter.days);
  const list = templates.data ?? [];
  const [featured, ...rest] =
    filter.scope === "discover" && !filtered ? list : [undefined, ...list];

  return (
    <section
      className="templates-page mx-auto w-full max-w-[1108px] space-y-6"
      aria-labelledby="templates-heading"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:pt-4">
        <div className="space-y-2.5 md:space-y-1.5">
          <h1
            id="templates-heading"
            className="text-[32px] leading-10 font-semibold tracking-[-0.03em] md:text-[40px] md:leading-[50px]"
          >
            Where to next?
          </h1>
          <p className="text-base leading-6 text-muted-foreground md:text-[17px] md:leading-[26px]">
            Borrow a trip another traveler planned, then make it yours.
          </p>
        </div>
        <div
          className="flex gap-1 rounded-full bg-secondary p-1"
          role="group"
          aria-label="Which templates"
        >
          {(
            [
              ["discover", "Discover"],
              ["mine", "Saved by me"],
            ] as const
          ).map(([scope, label]) => (
            <button
              key={scope}
              type="button"
              aria-pressed={filter.scope === scope}
              onClick={() => go({ scope })}
              className={cn(
                "h-11 flex-1 rounded-full px-[22px] text-[15px] leading-[22px] font-semibold text-[#3f5a53] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:flex-none",
                filter.scope === scope && "bg-white text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-4">
        <form role="search" onSubmit={submit} className="min-w-0 md:flex-1">
          <SearchField
            aria-label="Search templates by place or name"
            placeholder="Search a place, like Kyoto"
            value={search}
            maxLength={200}
            onChange={(event) => setSearch(event.target.value)}
            className="[&_input]:h-[52px] [&_input]:border-[#6f8277] [&_input]:bg-white [&_input]:pl-12 [&_input]:text-base [&_svg]:left-[18px] [&_svg]:size-5"
          />
        </form>
        <div
          className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
          role="group"
          aria-label="Trip length"
        >
          {templateLengths.map(([days, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={filter.days === days}
              onClick={() => go({ days })}
              className={cn(
                chip,
                filter.days === days
                  ? "bg-[var(--ocean)] text-white"
                  : "border border-[#c9dbd0] bg-white text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {templates.isPending ? (
        <TripLoading />
      ) : templates.isError ? (
        <TripError
          error={templates.error}
          retry={() => void templates.refetch()}
          pending={templates.isFetching}
        />
      ) : list.length === 0 ? (
        <Empty
          filtered={filtered}
          mine={filter.scope === "mine"}
          clear={() => {
            setSearch("");
            go({ q: "", days: "" });
          }}
        />
      ) : (
        <>
          {featured && <FeaturedTemplate template={featured} />}
          <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {rest.map(
              (template) =>
                template && (
                  <li key={template.id}>
                    <TemplateCard template={template} />
                  </li>
                ),
            )}
          </ul>
        </>
      )}
    </section>
  );
}

function Empty({
  filtered,
  mine,
  clear,
}: {
  filtered: boolean;
  mine: boolean;
  clear: () => void;
}) {
  const [title, say] = filtered
    ? ["No trips match", "Try another place or a different trip length."]
    : mine
      ? [
          "No templates yet",
          "Open a trip you planned and choose Save as template. Its days, activities and prep tasks are kept so you can reuse them.",
        ]
      : [
          "Nothing shared yet",
          "When travelers share a trip, it shows up here. You can start from one of your own in the meantime.",
        ];
  return (
    <div
      className="relative w-full max-w-[560px] space-y-2 overflow-hidden rounded-3xl px-8 pt-8 pb-[170px]"
      style={{ background: coverSky("coast") }}
    >
      <TemplateScene kind="coast" scale={0.8} />
      <div className="relative space-y-2">
        <h2 className="text-2xl leading-8 font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <p className="text-base leading-6">{say}</p>
        <div className="pt-1">
          {filtered ? (
            <Button
              variant="outline"
              className="h-12 bg-white px-[26px] text-base font-semibold"
              onClick={clear}
            >
              Clear filters
            </Button>
          ) : mine ? (
            <Button
              variant="outline"
              className="h-12 bg-white px-[26px] text-base font-semibold"
              render={<Link href="/trips" />}
              nativeButton={false}
            >
              Go to your trips
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
