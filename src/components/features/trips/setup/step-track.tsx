import Link from "next/link";
import { CheckIcon, MapPinIcon } from "@phosphor-icons/react";
import { trackLabels } from "@/lib/trip-setup";
import { cn } from "@/lib/utils";

/**
 * The route above every create-trip page: done steps are ticked, the current
 * one is a pin, the rest are rings on a dashed line. A skipped step keeps its ring.
 */
export function StepTrack({
  at,
  done = [],
  hrefs = [],
}: {
  /** The current stop: 0 is Trip; one past the last is the review. */
  at: number;
  /** Which stops have something saved. A stop behind `at` without it was skipped. */
  done?: boolean[];
  hrefs?: (string | undefined)[];
}) {
  return (
    <nav aria-label="Trip setup" className="md:px-10">
      <div className="relative [container-type:inline-size]">
        <ol className="flex justify-between">
          {trackLabels.map((label, index) => {
            const here = index === at;
            const ticked = index < at && done[index] !== false;
            const stop = (
              <>
                {/* Both marks are always here so they can fade; the pin is drawn once, below. */}
                <span className="grid size-7 place-items-center *:col-start-1 *:row-start-1 *:transition-opacity *:duration-200">
                  <span
                    className={cn(
                      "size-3 rounded-full border-2 border-input bg-card",
                      (here || ticked) && "opacity-0",
                    )}
                  />
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full bg-primary text-primary-foreground",
                      !ticked && "opacity-0",
                    )}
                  >
                    <CheckIcon
                      aria-hidden="true"
                      weight="bold"
                      className="size-3.5"
                    />
                  </span>
                </span>
                <span
                  className={cn(
                    "max-w-full truncate text-[13px]",
                    here
                      ? "leading-[21px] font-semibold text-primary"
                      : cn(
                          "leading-5",
                          ticked ? "text-foreground" : "text-muted-foreground",
                        ),
                  )}
                >
                  {label}
                </span>
                {ticked && <span className="sr-only">, done</span>}
              </>
            );
            const stopClass = "flex w-16 flex-col items-center gap-2";
            return (
              <li key={label} className="relative">
                {index > 0 && (
                  // From the stop before to this one: 6px clear of each 28px mark.
                  <span
                    aria-hidden="true"
                    className="absolute top-[13px] right-[calc(50%+20px)] w-[calc((100cqw-4rem)/4-40px)] border-t-2 border-dashed border-input"
                  >
                    <span
                      className={cn(
                        "absolute inset-x-0 -top-0.5 h-0.5 origin-left bg-primary transition-transform duration-300 ease-out",
                        !(here || ticked) && "scale-x-0",
                      )}
                    />
                  </span>
                )}
                {hrefs[index] && !here ? (
                  <Link
                    href={hrefs[index]}
                    className={cn(
                      stopClass,
                      "rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    )}
                  >
                    {stop}
                  </Link>
                ) : (
                  <span
                    aria-current={here ? "step" : undefined}
                    className={stopClass}
                  >
                    {stop}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {/* One pin that travels between stops; past the last one it fades out. */}
        <MapPinIcon
          aria-hidden="true"
          style={{
            transform: `translateX(calc((100cqw - 4rem) / 4 * ${Math.min(at, trackLabels.length - 1)}))`,
          }}
          className={cn(
            "pointer-events-none absolute top-0 left-[18px] size-7 text-primary transition-[transform,opacity] duration-300 ease-out",
            at >= trackLabels.length && "opacity-0",
          )}
        />
      </div>
    </nav>
  );
}
