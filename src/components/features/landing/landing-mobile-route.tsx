"use client";

import { useEffect, useRef, useState } from "react";

type Stop =
  | "opening"
  | "itinerary"
  | "shared-costs"
  | "prep"
  | "people"
  | "questions"
  | "closing";
type Route = {
  width: number;
  height: number;
  paths: string[];
  pin?: [number, number];
  connector?: string;
};

// The local Figma plugin's route geometry, measured against the flowing mobile content.
export function LandingMobileRoute({ stop }: { stop: Stop }) {
  const ref = useRef<SVGSVGElement>(null);
  const [route, setRoute] = useState<Route>();
  const color =
    stop === "opening" || stop === "shared-costs" || stop === "closing"
      ? "#BFE3DC"
      : "#0E7277";

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const bounds = parent.getBoundingClientRect();
      const width = bounds.width,
        height = bounds.height;
      if (!width || !height) return;
      let paths: string[] = [];
      let pin: [number, number] | undefined;
      let connector: string | undefined;
      if (stop === "opening") {
        const card = parent
          .querySelector("#itinerary-preview")
          ?.getBoundingClientRect();
        const marker = parent
          .querySelector('img[src="/landing/pin.svg"]')
          ?.getBoundingClientRect();
        if (!card || !marker) return;
        const sx = card.left - bounds.left + card.width * 0.55,
          sy = card.top - bounds.top;
        const px = marker.left - bounds.left + marker.width / 2,
          py = marker.top - bounds.top + marker.height / 2;
        const gx = card.left - bounds.left + card.width * 0.4,
          gb = card.bottom - bounds.top,
          ox = width * 0.72;
        paths = [
          `M${sx} ${sy} C${sx} ${sy - 60} ${px - 20} ${py + 70} ${px} ${py}`,
          `M${gx} ${gb} C${gx} ${gb + (height - gb) * 0.6} ${ox} ${gb + (height - gb) * 0.4} ${ox} ${height}`,
        ];
        if (width >= 1024) {
          const x = card.left - bounds.left + card.width / 2;
          const y = card.bottom - bounds.top;
          const endX = width / 2;
          const gap = height - y;
          connector = `M${x} ${y} C${x} ${y + gap * 0.8} ${endX} ${height - gap * 0.1} ${endX} ${height}`;
        }
      } else if (stop === "questions") {
        paths = [
          `M${width * 0.7} 0 C${width * 0.7} ${height * 0.5} ${width / 2} ${height * 0.5} ${width / 2} ${height}`,
        ];
      } else if (stop === "closing") {
        pin = [width / 2, 30];
        paths = [
          `M${width / 2} 0 C${width / 2} 15 ${width / 2} 6 ${width / 2} 30`,
        ];
      } else {
        const collage = parent
          .querySelector("[data-mobile-collage]")
          ?.getBoundingClientRect();
        if (!collage) return;
        const left = stop === "shared-costs" || stop === "people";
        const start = width * (stop === "itinerary" ? 0.72 : left ? 0.3 : 0.7);
        const px = width * (left ? 0.28 : 0.72),
          py = collage.top - bounds.top - 36;
        const out = width * (left ? 0.7 : 0.3);
        pin = [px, py];
        paths = [
          `M${start} 0 C${start} ${py * 0.6} ${px} ${py * 0.4} ${px} ${py} S${out} ${height * 0.85} ${out} ${height}`,
        ];
      }
      setRoute({ width, height, paths, pin, connector });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    const content = parent.querySelector(
      "[data-mobile-collage],#itinerary-preview",
    );
    if (content) observer.observe(content);
    measure();
    return () => observer.disconnect();
  }, [stop]);

  return (
    <>
      {stop === "opening" && (
        <svg
          aria-hidden="true"
          data-motion-route
          data-opening-connector
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          viewBox={route ? `0 0 ${route.width} ${route.height}` : undefined}
          fill="none"
        >
          {route?.connector && (
            <path
              d={route.connector}
              stroke={color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="2 9"
            />
          )}
        </svg>
      )}
      <svg
        ref={ref}
        aria-hidden="true"
        data-mobile-route={stop}
        className="pointer-events-none absolute inset-0 h-full w-full lg:hidden"
        viewBox={route ? `0 0 ${route.width} ${route.height}` : undefined}
        fill="none"
      >
        {route?.paths.map((d, index) => (
          <path
            key={index}
            d={d}
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2 9"
          />
        ))}
        {route?.pin && (
          <g transform={`translate(${route.pin[0]} ${route.pin[1]})`}>
            <circle r="17" stroke={color} strokeWidth="1.6" />
            <circle r="8" fill={color} />
          </g>
        )}
      </svg>
    </>
  );
}
