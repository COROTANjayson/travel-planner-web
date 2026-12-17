"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  BookmarkSimpleIcon,
  CalendarDotsIcon,
  MapPinIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { templatesKey, useTemplatesApi } from "@/lib/templates";

export default function TemplatesPage() {
  const api = useTemplatesApi();
  // shortcut: shows the newest 100 templates; add paging once someone has more.
  const templates = useQuery({
    queryKey: templatesKey,
    queryFn: ({ signal }) => api.list(signal),
    retry: false,
  });

  return (
    <section className="space-y-6" aria-labelledby="templates-heading">
      <div className="space-y-2">
        <h1
          id="templates-heading"
          className="page-title text-[clamp(2rem,3.2vw,3rem)] font-[650] leading-[1.2] tracking-[-0.03em] text-balance md:[&]:[font-size:2.25rem]"
        >
          Templates
        </h1>
        <p className="text-sm text-muted-foreground">
          Plans you saved from your trips. Start a new trip from one on any
          dates.
        </p>
      </div>
      {templates.isPending ? (
        <TripLoading />
      ) : templates.isError ? (
        <TripError
          error={templates.error}
          retry={() => void templates.refetch()}
          pending={templates.isFetching}
        />
      ) : templates.data.length === 0 ? (
        <div className="surface space-y-3 rounded-xl border border-border bg-card p-6">
          <BookmarkSimpleIcon
            aria-hidden="true"
            className="size-6 text-muted-foreground"
          />
          <h2 className="text-lg font-semibold">No templates yet</h2>
          <p className="text-sm text-muted-foreground">
            Open a trip you planned and choose Save as template. Its days,
            activities and prep tasks are kept so you can reuse them.
          </p>
          <Button
            variant="outline"
            className="min-h-11"
            render={<Link href="/trips" />}
            nativeButton={false}
          >
            Go to your trips
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {templates.data.map((template) => (
            <li key={template.id}>
              <Link
                href={`/templates/${template.id}`}
                className="surface block h-full space-y-3 rounded-xl border border-border bg-card p-5 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <h2 className="text-lg leading-7 font-semibold [overflow-wrap:anywhere]">
                  {template.name}
                </h2>
                {template.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {template.description}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MapPinIcon
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    <span className="[overflow-wrap:anywhere]">
                      {template.destination}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CalendarDotsIcon aria-hidden="true" className="size-4" />
                    {template.day_count}{" "}
                    {template.day_count === 1 ? "day" : "days"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <UsersIcon aria-hidden="true" className="size-4" />
                    Planned for {template.group_size}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
