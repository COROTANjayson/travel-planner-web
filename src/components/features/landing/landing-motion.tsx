"use client";

import { useEffect, useRef, type ReactNode } from "react";

// An element the reader can already see has painted whole, so starting an
// entrance on it now would blink the finished page back to its first frame.
const onScreen = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.top < innerHeight && box.bottom > 0;
};

export function LandingMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    if (!root || preference.matches) return;
    const animations = new Set<Animation>();
    const paintedRoutes = new WeakSet<Element>();

    const play = (
      element: Element,
      frames: Keyframe[],
      options: KeyframeAnimationOptions,
    ) => animations.add(element.animate(frames, options));

    // Quiet supporting beat for the preview cards a reader scrolls down to. The
    // hero's own cards are on screen at first paint and are left as they painted.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.08) continue;
          observer.unobserve(entry.target);
          const element = entry.target as HTMLElement;
          if (element.matches("[data-motion-route],[data-mobile-route]")) {
            // A timed draw remains legible after a quick swipe. Inheriting the
            // dash offset from the SVG also survives responsive path redraws.
            const clipPath = paintedRoutes.has(element)
              ? "none"
              : "inset(0 0 100% 0)";
            play(
              element,
              [
                { clipPath, strokeDashoffset: "0" },
                {
                  clipPath: paintedRoutes.has(element)
                    ? "none"
                    : "inset(0 0 0% 0)",
                  strokeDashoffset: "-66",
                },
              ],
              { duration: 6000, easing: "linear", fill: "backwards" },
            );
            continue;
          }
          const transform = getComputedStyle(element).transform;
          // Keep the itinerary anchor stationary: the mobile route measures its bounds.
          const from =
            element.id === "itinerary-preview"
              ? transform
              : `translateY(14px) ${transform === "none" ? "" : transform}`;
          play(
            element,
            [
              { opacity: 0.35, transform: from },
              { opacity: 1, transform },
            ],
            {
              duration: 320,
              delay: Number(element.getAttribute("data-motion-card")) * 70,
              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
              fill: "backwards",
            },
          );
        }
      },
      { threshold: 0.08 },
    );
    root.querySelectorAll("[data-motion-card]").forEach((element) => {
      if (!onScreen(element)) observer.observe(element);
    });
    root
      .querySelectorAll("[data-motion-route],[data-mobile-route]")
      .forEach((element) => {
        if (onScreen(element)) paintedRoutes.add(element);
        observer.observe(element);
      });

    const stop = () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
    const updatePreference = () => {
      if (preference.matches) stop();
    };
    preference.addEventListener("change", updatePreference);
    return () => {
      stop();
      preference.removeEventListener("change", updatePreference);
    };
  }, []);

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
