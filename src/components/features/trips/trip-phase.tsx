import { Temporal } from "@js-temporal/polyfill";
import { cn } from "@/lib/utils";
import { tripPhase, type Trip, type TripPhase } from "@/lib/trips";

export const tripTones = {
  far: {
    card: "bg-[#e6ecf2]",
    badge: "bg-white text-[#3d5566]",
    meta: "text-[#4a5f6e]",
  },
  near: {
    card: "bg-[#f9ead6]",
    badge: "bg-[#b24a33] text-white",
    meta: "text-[#6a5344]",
  },
  ongoing: {
    card: "bg-[var(--trip-sea)]",
    badge: "bg-[var(--ocean)] text-white",
    meta: "text-[#3f5a53]",
  },
  past: {
    card: "bg-[#e4e0ec]",
    badge: "bg-white text-[#51475f]",
    meta: "text-[#5b5369]",
  },
};

/** "Asia/Tokyo" reads as "Tokyo time"; zones without a city stay as they are. */
export const zoneLabel = (zone: string) =>
  zone.includes("/") && !zone.startsWith("Etc/")
    ? `${zone.split("/").at(-1)!.replaceAll("_", " ")} time`
    : zone;

export const currentPhase = (trip: Trip) =>
  tripPhase(
    trip.start_date,
    trip.end_date,
    Temporal.Now.plainDateISO(trip.time_zone).toString(),
  );

export function TripBadge({
  phase,
  label,
  className,
}: {
  phase: TripPhase;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-[0.4375rem] rounded-full px-3 py-1 text-xs leading-5 font-semibold whitespace-nowrap",
        tripTones[phase].badge,
        className,
      )}
    >
      {phase === "ongoing" && (
        <span
          aria-hidden="true"
          className="size-[0.4375rem] rounded-full bg-[var(--aqua)]"
        />
      )}
      {label}
    </span>
  );
}
