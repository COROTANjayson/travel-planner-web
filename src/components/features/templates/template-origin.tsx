"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { templateKey, useTemplatesApi } from "@/lib/templates";

/** "Based on" link to the template a trip came from. Only its author can open it, so others see nothing. */
export function TemplateOrigin({ id }: { id: number }) {
  const api = useTemplatesApi();
  const template = useQuery({
    queryKey: templateKey(id),
    queryFn: ({ signal }) => api.get(id, signal),
    retry: false,
  });
  if (!template.data) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
      <BookmarkSimpleIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        Based on{" "}
        <Link
          href={`/templates/${id}`}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {template.data.name}
        </Link>{" "}
        {!!template.data.content?.costs.length && "· see its estimated costs"}
      </span>
    </p>
  );
}
