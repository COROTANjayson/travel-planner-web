import { UserIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import {
  SCENES,
  sceneArt,
} from "@/components/features/templates/template-scenes";
import type { TemplateCover, TripTemplate } from "@/lib/templates";

export const coverSky = (kind: TemplateCover) => SCENES[kind].sky;

/**
 * A cover drawing pinned to the bottom right of a `relative overflow-hidden`
 * parent. `scale` is the design's: 1 draws the 684 × 196 scene at full size.
 */
export function TemplateScene({
  kind,
  scale,
  className,
}: {
  kind: TemplateCover;
  scale: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={cn("pointer-events-none absolute right-0 bottom-0", className)}
      width={684 * scale}
      height={236 * scale}
      viewBox="440 -40 684 236"
      fill="none"
      // Static markup from template-scenes.ts; no user data.
      dangerouslySetInnerHTML={{ __html: sceneArt(kind) }}
    />
  );
}

export function AuthorPhoto({
  author,
  className,
}: {
  author: TripTemplate["author"];
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f7e3cf] text-[#945020] ring-2 ring-white",
        className,
      )}
    >
      {author.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- ImageKit already serves optimized images.
        <img
          src={author.avatar_url}
          alt=""
          className="size-full object-cover"
        />
      ) : (
        <UserIcon className="size-1/2" />
      )}
    </span>
  );
}

/** "By Mika" in a white pill, as on the cards. */
export function Byline({
  template,
  lead = "By ",
}: {
  template: TripTemplate;
  lead?: string;
}) {
  return (
    <p className="flex w-fit max-w-full items-center gap-2 rounded-full bg-white py-[5px] pr-3.5 pl-[5px] text-[0.8125rem] leading-[18px]">
      <AuthorPhoto author={template.author} className="size-7" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {template.is_mine ? (
          <span className="font-semibold">Saved by you</span>
        ) : (
          <>
            {lead}
            <span className="font-semibold">{authorName(template)}</span>
          </>
        )}
      </span>
    </p>
  );
}

export const authorName = (template: TripTemplate) =>
  template.author.display_name.trim() || "A traveler";
