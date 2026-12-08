/* Decorative SVGs exported from the approved Figma opening layers. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import {
  ArrowRightIcon,
  CalendarBlankIcon,
  CaretRightIcon,
  CompassIcon,
  ListChecksIcon,
  MapPinIcon,
  WalletIcon,
} from "@phosphor-icons/react/ssr";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CategoryBadge } from "@/components/features/itinerary/category-badge";
import { LandingLogin } from "@/components/features/landing/landing-login";
import { LandingMobileRoute } from "@/components/features/landing/landing-mobile-route";
import { LandingDesktopRoute } from "@/components/features/landing/landing-desktop-route";

const caveat = localFont({
  src: "../../../app/fonts/Caveat.ttf",
  weight: "400 700",
  display: "swap",
});
const floating =
  "rounded-xl bg-card text-foreground shadow-[0_16px_40px_rgba(10,41,43,0.28)]";

export function LandingOpening({ children }: { children?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-(--ocean) text-white [--foreground:#203238]">
      <div className="relative mx-auto max-w-[1440px] overflow-clip [container-type:inline-size]">
        <a
          href="#main"
          className="fixed top-2 left-2 z-50 -translate-y-24 rounded-xl bg-card p-3 text-foreground opacity-0 focus:translate-y-0 focus:opacity-100"
        >
          Skip to content
        </a>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <img
            src="/landing/island-desktop.svg"
            alt=""
            width="987.704"
            height="702.102"
            className="absolute top-[3.68cqw] left-[36.38%] hidden w-[68.59cqw] max-w-none lg:block"
          />
          <img
            src="/landing/sweeps-desktop.svg"
            alt=""
            width="780.556"
            height="887.264"
            className="absolute top-[9.86cqw] left-[47.18%] hidden w-[54.205cqw] max-w-none lg:block"
          />
          <img
            src="/landing/island-mobile.svg"
            alt=""
            width="437.707"
            height="290.201"
            className="absolute top-[400.4px] left-[17.62%] max-w-none lg:hidden"
          />
          <img
            src="/landing/sweeps-mobile.svg"
            alt=""
            width="226.495"
            height="567.448"
            className="absolute top-[470.4px] left-[47.06%] max-w-none lg:hidden"
          />
        </div>
        <header className="relative z-10 flex h-16 items-center justify-between gap-4 px-5 lg:h-[6.11111cqw] lg:px-[5.55556cqw]">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 rounded text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:gap-[0.83333cqw] lg:text-[1.25cqw]"
            aria-label="Travel Planner home"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--aqua) lg:size-[2.22222cqw] lg:rounded-[0.55556cqw]">
              <CompassIcon
                aria-hidden="true"
                weight="bold"
                className="size-5 text-(--ocean) lg:size-[1.38889cqw]"
              />
            </span>
            Travel Planner
          </Link>
          <nav
            aria-label="Main navigation"
            className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-[2.77778cqw] text-[1.04167cqw] font-semibold text-(--ocean-text) lg:flex [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:rounded [&_a:hover]:text-white [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-white"
          >
            <a href="#itinerary">Itinerary</a>
            <a href="#shared-costs">Shared costs</a>
            <a href="#prep">Prep</a>
            <a href="#people">People</a>
          </nav>
          <LandingLogin />
        </header>
        <main id="main" tabIndex={-1} className="relative outline-none">
          <div className="relative">
            <LandingMobileRoute stop="opening" />
            <section
              aria-labelledby="landing-heading"
              className="relative px-5 pt-10 lg:h-[47.77778cqw] lg:px-0 lg:pt-0"
            >
              <LandingDesktopRoute
                file="opening"
                width={1440}
                height={1600}
                className="pointer-events-none absolute top-0 left-0 hidden h-auto max-w-none lg:block lg:w-[100cqw]"
              />
              <div className="relative flex flex-col items-start gap-6 lg:absolute lg:top-[11.73611cqw] lg:left-[5.55556cqw] lg:w-[38.88889cqw] lg:gap-[1.66667cqw]">
                <h1
                  id="landing-heading"
                  className="relative h-[110px] w-[350px] max-w-full text-[clamp(2rem,10.25641cqw,2.5rem)] leading-[1.075] font-bold tracking-[-0.035em] lg:h-[13.75cqw] lg:w-[50cqw] lg:max-w-none lg:text-[6.11111cqw] lg:leading-[1.07955]"
                >
                  <span className="block">Group trips,</span>
                  <span className="block text-(--aqua)">
                    minus the{" "}
                    <span className="absolute top-[45px] left-[55.14286%] inline-block origin-top-left -rotate-4 lg:top-[6.94444cqw] lg:left-[58.88889%] lg:-rotate-6">
                      drama.
                      <picture className="pointer-events-none absolute top-[43%] -left-[3%] w-[106%] motion-safe:animate-strike">
                        <source
                          media="(min-width: 1024px)"
                          srcSet="/landing/scribble-desktop.svg"
                        />
                        <img
                          alt=""
                          src="/landing/scribble-mobile.svg"
                          width="131"
                          height="14.0004"
                          className="w-full max-w-none"
                        />
                      </picture>
                    </span>
                  </span>
                </h1>
                <p
                  className={`${caveat.className} absolute top-[90px] right-[max(0px,calc(100%-324px))] origin-top-left -rotate-3 text-2xl leading-7 font-bold whitespace-nowrap text-(--trip-sand) lg:top-[-0.51042cqw] lg:right-auto lg:left-[36.11111cqw] lg:-rotate-4 lg:text-[2.22222cqw] lg:leading-[2.5cqw]`}
                >
                  no more “who paid?”
                </p>
                <p className="text-[17px] leading-7 text-(--ocean-text) lg:text-[1.38889cqw] lg:leading-[2.22222cqw]">
                  One plan, one split, one checklist.
                  <br />
                  Everyone’s in on it.
                </p>
                <div className="flex w-full flex-col items-start gap-1 lg:mt-[2.22222cqw] lg:w-auto lg:flex-row lg:items-center lg:gap-[2.22222cqw]">
                  <Button
                    render={<Link href="/trips/new" />}
                    nativeButton={false}
                    className="h-14 w-full bg-(--aqua) text-base font-bold text-(--ocean) hover:bg-(--trip-sea) focus-visible:ring-white lg:h-[3.88889cqw] lg:min-h-11 lg:w-[12.77778cqw] lg:text-[1.11111cqw]"
                  >
                    Plan a trip
                  </Button>
                  <a
                    href="#itinerary"
                    className="group/landing-link relative inline-flex min-h-11 items-center gap-2 rounded text-base leading-[44px] font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:min-h-0 lg:gap-[0.55556cqw] lg:text-[1.11111cqw] lg:leading-[1.66667cqw]"
                  >
                    See how it works{" "}
                    <ArrowRightIcon
                      aria-hidden="true"
                      weight="bold"
                      className="size-5 lg:size-[1.38889cqw] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:[@media(hover:hover)_and_(pointer:fine)]:group-hover/landing-link:translate-x-1"
                    />
                  </a>
                </div>
              </div>
              <img
                aria-hidden="true"
                src="/landing/note-arrow.svg"
                width="80.0758"
                height="49.4396"
                alt=""
                className="pointer-events-none absolute top-[14.84653cqw] left-[45.84444%] hidden w-[5.56082cqw] max-w-none lg:block"
              />
              <div className="relative mt-14 lg:static lg:mt-0">
                <div
                  data-motion-card="0"
                  className={`${floating} relative w-fit p-4 lg:absolute lg:top-[20.13889cqw] lg:left-[74.44444%] lg:rounded-[1.11111cqw] lg:p-[1.11111cqw]`}
                >
                  <p className="text-[15px] leading-6 font-bold lg:text-[1.11111cqw] lg:leading-[1.66667cqw]">
                    El Nido, together
                  </p>
                  <p className="mt-1 text-[13px] leading-5 text-muted-foreground lg:mt-[0.27778cqw] lg:text-[0.90278cqw] lg:leading-[1.38889cqw]">
                    Example trip · Fri 13 – Sun 15
                  </p>
                </div>
                <div
                  id="people-preview"
                  data-motion-card="1"
                  className={`${floating} mt-3 w-fit scroll-mt-6 rounded-full p-2 lg:absolute lg:top-[6.66667cqw] lg:left-[78.33333%] lg:mt-0 lg:w-[16.11111cqw] lg:rounded-[1.11111cqw] lg:p-[1.11111cqw]`}
                >
                  <div
                    className="flex -space-x-1.5"
                    aria-label="Four travel companions"
                  >
                    {(
                      [
                        ["ana", "bg-[#e6f4ec]"],
                        ["mika", "bg-[#fff0e2]"],
                        ["paolo", "bg-[#f0ebfa]"],
                        ["lia", "bg-(--trip-sea)"],
                      ] as const
                    ).map(([name, background]) => (
                      <span
                        key={name}
                        className={`relative size-8 overflow-hidden rounded-full border-2 border-white ${background} lg:size-[2.22222cqw]`}
                      >
                        <img
                          src={`/landing/${name}.svg`}
                          alt=""
                          width="32"
                          height="32"
                          className="absolute -top-0.5 -left-0.5 max-w-none lg:w-[2.22222cqw]"
                        />
                      </span>
                    ))}
                  </div>
                  <p className="mt-[0.83333cqw] hidden text-[0.97222cqw] leading-[1.38889cqw] font-semibold lg:block">
                    Your people. One plan.
                  </p>
                </div>
                <img
                  aria-hidden="true"
                  src="/landing/pin.svg"
                  alt=""
                  width="40"
                  height="40"
                  className="absolute top-9 left-[calc(76.92308cqw-40px)] lg:top-[21.52778cqw] lg:left-[70.83333%] lg:w-[2.77778cqw]"
                />
                <aside
                  id="itinerary-preview"
                  data-motion-card="2"
                  aria-label="Example trip itinerary"
                  className={`${floating} relative mx-3 mt-[60px] scroll-mt-6 p-4 lg:absolute lg:top-[29.86111cqw] lg:left-[47.22222%] lg:m-0 lg:w-[30cqw] lg:rounded-[1.11111cqw] lg:p-[1.66667cqw]`}
                >
                  <h2 className="text-lg leading-6 font-bold lg:text-[1.38889cqw] lg:leading-[1.94444cqw]">
                    Friday, November 13
                  </h2>
                  <Card className="mt-4 gap-4 px-3 py-4 lg:mt-[1.11111cqw] lg:gap-[1.11111cqw] lg:rounded-[1.11111cqw] lg:px-[0.83333cqw] lg:py-[1.11111cqw]">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <CategoryBadge
                          category="Activity"
                          className="lg:gap-[0.41667cqw] lg:px-[0.69444cqw] lg:py-[0.13889cqw] lg:text-[0.83333cqw] lg:leading-[1.38889cqw] lg:[&_svg]:size-[0.97222cqw]"
                        />
                        <span className="flex shrink-0 items-center gap-6 pt-1 lg:gap-[1.66667cqw] lg:pt-[0.27778cqw]">
                          <span className="text-xs leading-4 text-muted-foreground lg:text-[0.83333cqw] lg:leading-[1.11111cqw]">
                            2h 30m
                          </span>
                          <CaretRightIcon
                            aria-hidden="true"
                            className="size-4 text-primary lg:size-[1.11111cqw]"
                          />
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg leading-[26px] font-semibold lg:mt-[0.55556cqw] lg:text-[1.38889cqw] lg:leading-[1.94444cqw]">
                        Big Lagoon kayak tour
                      </h3>
                    </div>
                    <p className="flex items-start gap-2 text-sm leading-5 text-muted-foreground lg:gap-[0.55556cqw] lg:text-[0.97222cqw] lg:leading-[1.38889cqw]">
                      <MapPinIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 lg:size-[1.11111cqw]"
                      />
                      Big Lagoon, Miniloc Island
                    </p>
                    <p className="flex items-center gap-2 text-sm leading-5 text-primary lg:gap-[0.55556cqw] lg:text-[0.97222cqw] lg:leading-[1.38889cqw]">
                      <ListChecksIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 lg:size-[1.11111cqw]"
                      />
                      1 prep task for you
                    </p>
                  </Card>
                </aside>
                <div
                  data-motion-card="3"
                  className={`${floating} hidden lg:absolute lg:top-[38.88889cqw] lg:left-[78.33333%] lg:block lg:w-[16.11111cqw] lg:rounded-[1.11111cqw] lg:p-[1.11111cqw] lg:text-[0.97222cqw] lg:leading-[1.38889cqw]`}
                >
                  <p className="font-bold">Kayak rental</p>
                  <p className="mt-[0.27778cqw] font-semibold text-primary">
                    ₱3,200 total · ₱800 each
                  </p>
                </div>
              </div>
            </section>
            <section
              id="product-overview"
              aria-label="How Travel Planner works"
              className="relative mx-5 mt-10 grid scroll-mt-6 gap-4 border-t border-(--ocean-raised) pt-[23px] pb-16 lg:mx-[5.55556cqw] lg:mt-[6.11111cqw] lg:grid-cols-3 lg:gap-[2.77778cqw] lg:pt-[calc(2.77778cqw-1px)] lg:pb-[6.66667cqw]"
            >
              {(
                [
                  [
                    CalendarBlankIcon,
                    "Day-by-day itineraries",
                    "Every activity on the day it happens.",
                    "itinerary-overview",
                  ],
                  [
                    WalletIcon,
                    "Shared costs & payments",
                    "Costs live on the activity they pay for.",
                    "costs-overview",
                  ],
                  [
                    ListChecksIcon,
                    "Prep for everyone",
                    "Tasks for one person, or the whole group.",
                    "prep-overview",
                  ],
                ] as const
              ).map(([Icon, title, description, id]) => (
                <div
                  id={id}
                  key={id}
                  className="flex items-start gap-4 lg:gap-[1.11111cqw]"
                >
                  <Icon
                    aria-hidden="true"
                    weight="bold"
                    className="size-6 shrink-0 text-(--aqua) lg:size-[1.66667cqw]"
                  />
                  <div className="min-w-0">
                    <h2 className="text-[17px] leading-6 font-bold lg:text-[1.18056cqw] lg:leading-[1.66667cqw]">
                      {title}
                    </h2>
                    <p className="mt-1 text-[15px] leading-6 text-(--ocean-text) lg:mt-[0.27778cqw] lg:text-[1.04167cqw] lg:leading-[1.66667cqw]">
                      {description}
                    </p>
                  </div>
                </div>
              ))}
            </section>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
