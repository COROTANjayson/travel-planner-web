import { cn } from "@/lib/utils";
import type { TripPhase } from "@/lib/trips";

// Hills run back to front. `sunFrom` is how far below its resting place the sun starts.
const scenes = {
  far: {
    hills: ["#d3dde7", "#b7c7d5", "#93a9bb", "#6b8498"],
    sun: { y: 124, from: "36px", fill: "#fff8ea" },
    line: "#4d6679",
    pin: "#ffffff",
    pinDot: "#4d6679",
  },
  near: {
    hills: ["#f2d6ba", "#e6b896", "#cf9078", "#a9645a"],
    sun: { y: 98, from: "62px", fill: "#ffc979" },
    line: "#6b3a35",
    pin: "#d9694f",
    pinDot: "#ffffff",
  },
  ongoing: {
    hills: ["#c6dfd9", "#9dc6bf", "#6ea69f", "#28686a"],
    sun: { y: 52, from: "108px", fill: "#fff0d7" },
    line: "#123c40",
    pin: "#d9694f",
    pinDot: "#ffffff",
  },
  past: {
    hills: ["#d0c9de", "#b1a7c6", "#8b80a6", "#5a5077"],
    sun: null,
    line: "#3f3658",
    pin: "#5a5077",
    pinDot: null,
  },
};
const hillPaths = [
  "M470 196C560 150 620 96 700 96S820 140 880 128S1000 62 1060 62Q1096 62 1124 74V196Z",
  "M520 196C620 176 680 134 770 136S900 168 970 150S1080 112 1124 112V196Z",
  "M440 196C580 190 680 164 790 170S960 190 1124 152V196Z",
  "M620 196C760 182 900 204 1124 180V196Z",
];
const stars = [
  [760, 40, 2.3],
  [800, 72, 1.6],
  [930, 36, 2.3],
  [966, 66, 1.6],
  [700, 60, 2.3],
  [1088, 30, 1.6],
];
const route =
  "M664 170C710 150 742 182 790 168S838 126 890 138S936 146 962 116S1004 76 1034 70";

// Trips whose scene has finished playing since the page was loaded.
const played = new Set<number>();

/**
 * Decorative landscape. Still by default; `playFor` animates it once per trip per
 * visit, and only one playing scene may be on a page (its mask has a fixed id).
 */
export function TripScene({
  phase,
  playFor,
  viewBox = "440 0 684 196",
  className,
}: {
  phase: TripPhase;
  playFor?: number;
  viewBox?: string;
  className?: string;
}) {
  const scene = scenes[phase];
  const play = playFor !== undefined && !played.has(playFor);
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      fill="none"
      className={cn("trip-scene pointer-events-none", className)}
    >
      {play && (
        <mask
          id="trip-route-reveal"
          maskUnits="userSpaceOnUse"
          x="440"
          y="0"
          width="684"
          height="196"
        >
          <path
            d={route}
            pathLength="1"
            stroke="#fff"
            strokeWidth="8"
            strokeDasharray="1 1"
            className="motion-safe:animate-scene-route"
          />
        </mask>
      )}
      {scene.sun ? (
        <circle
          cx="846"
          cy={scene.sun.y}
          r="34"
          fill={scene.sun.fill}
          className={cn(play && "motion-safe:animate-scene-sun")}
          style={{ "--sun-from": scene.sun.from } as React.CSSProperties}
        />
      ) : (
        <g className={cn(play && "motion-safe:animate-scene-moon")}>
          <path
            d="M858 24a30 30 0 1 0 22 50A34 34 0 0 1 858 24Z"
            fill="#fffaf0"
          />
          {stars.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill="#fff" />
          ))}
        </g>
      )}
      {hillPaths.map((path, index) => (
        <path
          key={path}
          d={path}
          fill={scene.hills[index]}
          className={cn(play && "motion-safe:animate-scene-hill")}
          style={{
            animationDelay: `${index * 60}ms`,
          }}
        />
      ))}
      <g mask={play ? "url(#trip-route-reveal)" : undefined}>
        <path
          d={route}
          stroke={scene.line}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray={phase === "past" ? undefined : "1 8"}
        />
      </g>
      <circle
        cx="660"
        cy="172"
        r="6"
        fill="#fff"
        stroke={scene.line}
        strokeWidth="3"
        className={cn(play && "motion-safe:animate-scene-start")}
      />
      {/* The pin lands last, so the scene counts as played from here. */}
      <g
        className={cn(play && "motion-safe:animate-scene-pin")}
        onAnimationEnd={play ? () => played.add(playFor) : undefined}
      >
        <path
          d="M1040 70C1029 55 1023 48 1023 39a17 17 0 0 1 34 0C1057 48 1051 55 1040 70Z"
          fill={scene.pin}
          stroke={phase === "far" ? scene.line : undefined}
          strokeWidth="2.4"
        />
        {scene.pinDot ? (
          <circle cx="1040" cy="39" r="6" fill={scene.pinDot} />
        ) : (
          <path
            d="M1033 39l5 5 9-10"
            pathLength="1"
            stroke="#fff"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeDasharray="1 1"
            className={cn(play && "motion-safe:animate-scene-check")}
          />
        )}
      </g>
    </svg>
  );
}
