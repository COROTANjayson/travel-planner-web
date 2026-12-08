import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  ArrowRightIcon,
  CheckIcon,
  MapPinIcon,
  UsersIcon,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { LandingMobileRoute } from "@/components/features/landing/landing-mobile-route";
import { MobilePaymentsPreview } from "@/components/features/landing/landing-mobile-payments";
import {
  ActivityPreview,
  ChapterAsset,
  ExpensesPreview,
  PaymentsPreview,
  PeoplePreview,
  PrepPreview,
  RentalGlimpse,
  previewShadow,
} from "@/components/features/landing/landing-previews";

type Chapter = "itinerary" | "shared-costs" | "prep" | "people";
const chapters = {
  itinerary: {
    heading: ["The day starts", "at Big Lagoon."],
    body: "Open the kayak tour to see when to meet, what to bring and which expenses belong to the activity.",
    link: "See the rental split",
    href: "#shared-costs",
    height: 656,
    copy: [880, 178],
    contour: ["443a1", -62.9, 42],
    route: "1c551",
    mobileContour: ["65e4b", -38.5, 387.5],
    background: "bg-background",
  },
  "shared-costs": {
    heading: ["Four paddlers.", "One rental bill."],
    body: "The kayak tour carries its own costs: ₱4,000 across two expenses. Tap the rental to see each person’s share and what’s left to pay.",
    link: "See the prep list",
    href: "#prep",
    height: 1232,
    copy: [80, 451],
    contour: ["78638", 585.1, 531.8],
    route: "db14e",
    mobileContour: ["a7b06", 38.5, 782.7],
    background: "bg-(--ocean)",
  },
  prep: {
    heading: ["Who’s taking", "care of what?"],
    body: "Give one person a task, or ask everyone to get ready. The trip’s Prep list shows who has finished and what still needs attention.",
    link: "Meet the travelers",
    href: "#people",
    height: 646,
    copy: [880, 158],
    contour: ["1653c", -62.9, 36.9],
    route: "0919f",
    mobileContour: ["96430", -38.5, 382.8],
    background: "bg-(--trip-sand)",
  },
  people: {
    heading: ["One itinerary.", "Different roles."],
    body: "Invite someone to help edit the trip or give them a view of the plan. You can also keep an itinerary just for yourself.",
    link: "Plan your own trip",
    href: "/trips/new",
    height: 765,
    copy: [80, 233],
    contour: ["b66a7", 697.1, 96.5],
    route: "ec316",
    mobileContour: ["4773b", 66.7, 436.2],
    background: "bg-background",
  },
} as const;

// The desktop collage scales as one composition; mobile uses normal document flow.
const desktopStage: CSSProperties = {
  width: 1440,
  zoom: "calc(100cqw / 1440px)",
};
const focusLink =
  "rounded outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current";

function ChapterCopy({
  chapter,
  mobile,
}: {
  chapter: Chapter;
  mobile: boolean;
}) {
  const data = chapters[chapter];
  const dark = chapter === "shared-costs";
  return (
    <div
      className={`flex flex-col items-start gap-6 ${mobile ? "" : "absolute w-[480px]"}`}
      style={mobile ? undefined : { left: data.copy[0], top: data.copy[1] }}
    >
      <h2
        className={`font-bold tracking-[-0.035em] ${dark ? "text-white" : "text-foreground"} ${mobile ? "text-[36px] leading-[39px]" : "text-[56px] leading-[60px]"}`}
      >
        {data.heading[0]}
        <br />
        {data.heading[1]}
      </h2>
      <p
        className={`${dark ? "text-(--ocean-text)" : "text-muted-foreground"} ${mobile ? "text-base leading-[26px]" : "text-lg leading-[30px]"}`}
      >
        {data.body}
      </p>
      <Link
        href={data.href}
        className={`group/landing-link relative inline-flex items-center gap-2 text-base ${mobile ? "min-h-11 leading-[44px]" : "leading-6"} font-bold ${focusLink} ${dark ? "text-(--aqua)" : "text-primary"}`}
      >
        {data.link}
        <ArrowRightIcon
          aria-hidden="true"
          weight="bold"
          className="size-5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:[@media(hover:hover)_and_(pointer:fine)]:group-hover/landing-link:translate-x-1"
        />
      </Link>
    </div>
  );
}

function Sticker({
  children,
  tone = "mint",
  icon: Icon,
  rotation = 0,
}: {
  children: ReactNode;
  tone?: "mint" | "peach" | "lavender" | "sea";
  icon?: Icon;
  rotation?: number;
}) {
  const colors = {
    mint: "bg-[#e6f4ec] text-[#316747]",
    peach: "bg-[#fff0e2] text-[#945020]",
    lavender: "bg-[#f0ebfa] text-[#65438b]",
    sea: "bg-(--trip-sea) text-foreground",
  };
  return (
    <span
      className={`inline-flex max-w-full items-center gap-2 rounded-full py-2.5 pr-4 text-sm leading-5 font-bold ${Icon ? "pl-3" : "pl-4"} ${colors[tone]} ${previewShadow}`}
      style={{
        transform: `rotate(${rotation}deg)`,
        transformOrigin: "top left",
      }}
    >
      {Icon && (
        <Icon aria-hidden="true" weight="bold" className="size-[18px]" />
      )}
      <span>{children}</span>
    </span>
  );
}

function DesktopScene({ chapter }: { chapter: Chapter }) {
  const data = chapters[chapter];
  const [file, left, top] = data.contour;
  return (
    <div
      className="relative hidden lg:block"
      style={{ ...desktopStage, height: data.height }}
    >
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute" style={{ left, top }}>
          <ChapterAsset
            file={file}
            width={800.611}
            height={518.6}
            className="max-w-none"
          />
        </div>
        <ChapterAsset
          file={data.route}
          motion
          width={1440}
          height={data.height}
          className="absolute inset-0 max-w-none"
        />
      </div>
      <ChapterCopy chapter={chapter} mobile={false} />
      {chapter === "itinerary" && (
        <>
          <figure
            aria-label="Example activity details"
            data-motion-card="0"
            className="absolute top-44 left-44 w-[560px] origin-top-left rotate-2"
          >
            <ActivityPreview mobile={false} />
          </figure>
          <div className="absolute top-[154px] left-[575px]">
            <Sticker icon={MapPinIcon} rotation={-4}>
              Meet at the pier · 8:45
            </Sticker>
          </div>
          <div className="absolute top-[392px] left-[536px] origin-top-left -rotate-3">
            <RentalGlimpse mobile={false} />
          </div>
        </>
      )}
      {chapter === "shared-costs" && (
        <>
          <figure
            aria-label="Example activity expenses"
            data-motion-card="0"
            className="absolute top-44 left-[800px] w-[528px] origin-top-left rotate-[1.5deg]"
          >
            <ExpensesPreview mobile={false} />
          </figure>
          <figure
            aria-label="Example rental payment breakdown"
            data-motion-card="1"
            className="absolute top-[580px] left-[656px] w-[560px] origin-top-left -rotate-[1.5deg]"
          >
            <PaymentsPreview mobile={false} />
          </figure>
          <div className="pointer-events-none absolute top-[436.2px] left-[696.8px]">
            <svg
              aria-hidden="true"
              data-motion-route
              data-rental-arrow
              width="98.4236"
              height="136.195"
              viewBox="0 0 98.4236 136.195"
              fill="none"
              stroke="#BFE3DC"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <path
                d="M97.1735 1.25016 C27.1735 11.25016 -24.8265 73.75 15.1735 133.75"
                strokeDasharray="2 9"
              />
              <path d="M3.17348 121.75 L15.1735 133.75 L19.1735 117.75" />
            </svg>
          </div>
          <div className="absolute top-[676px] left-[1208px]">
            <Sticker icon={CheckIcon} rotation={3}>
              Ana · paid ₱800
            </Sticker>
          </div>
          <div className="absolute top-[732px] left-[1248px]">
            <Sticker tone="peach" rotation={-2}>
              Mika · ₱400 left
            </Sticker>
          </div>
          <div className="absolute top-[788px] left-[1220px]">
            <Sticker tone="lavender" rotation={2}>
              Paolo · ₱800 left
            </Sticker>
          </div>
          <div className="absolute top-[844px] left-[1252px]">
            <Sticker tone="sea" rotation={-3}>
              Lia · ₱800 left
            </Sticker>
          </div>
        </>
      )}
      {chapter === "prep" && (
        <>
          <figure
            aria-label="Example trip preparation"
            data-motion-card="0"
            className="absolute top-44 left-44 w-[560px] origin-top-left -rotate-2"
          >
            <PrepPreview mobile={false} />
          </figure>
          <div className="absolute top-[152px] left-[640px]">
            <Sticker icon={CheckIcon} rotation={4}>
              2 of 8 done
            </Sticker>
          </div>
          <div className="absolute top-[398px] left-36">
            <Sticker tone="peach" icon={UsersIcon} rotation={-3}>
              One person
            </Sticker>
          </div>
          <div className="absolute top-[410px] left-[312px]">
            <Sticker tone="lavender" icon={UsersIcon} rotation={3}>
              Everyone
            </Sticker>
          </div>
        </>
      )}
      {chapter === "people" && (
        <>
          <figure
            aria-label="Example trip roles"
            data-motion-card="0"
            className="absolute top-44 left-[768px] w-[560px] origin-top-left rotate-[1.5deg]"
          >
            <PeoplePreview mobile={false} />
          </figure>
          <div className="absolute top-[248px] left-[684px]">
            <Sticker rotation={4}>Owner</Sticker>
          </div>
          <div className="absolute top-[316px] left-[672px]">
            <Sticker tone="peach" rotation={-3}>
              Editor
            </Sticker>
          </div>
          <div className="absolute top-[452px] left-[680px]">
            <Sticker tone="lavender" rotation={3}>
              Viewer
            </Sticker>
          </div>
        </>
      )}
      <div
        className={`pointer-events-none absolute top-[148px] ${chapter === "itinerary" || chapter === "prep" ? "left-[132px]" : "left-[1332px]"}`}
      >
        <ChapterAsset
          file={chapter === "shared-costs" ? "8aad9" : "8c1fa"}
          width={40}
        />
      </div>
    </div>
  );
}

function MobileScene({ chapter }: { chapter: Chapter }) {
  const [file, left, top] = chapters[chapter].mobileContour;
  return (
    <div className="relative mx-auto max-w-[600px] px-5 pt-16 pb-[72px] lg:hidden">
      <div className="relative">
        <ChapterCopy chapter={chapter} mobile />
      </div>
      <div
        data-mobile-collage
        className="relative mx-auto mt-[72px] max-w-[350px]"
      >
        <div
          className="pointer-events-none absolute"
          aria-hidden="true"
          style={{ left: `calc(50% - 195px + ${left}px)`, top: top - 380 }}
        >
          <ChapterAsset
            file={file}
            width={361.304}
            height={244.002}
            className="max-w-none"
          />
        </div>
        {chapter === "itinerary" && (
          <>
            <figure
              aria-label="Example activity details"
              data-motion-card="0"
              className="mx-auto w-[340px] max-w-full origin-top-left rotate-1"
            >
              <ActivityPreview mobile />
            </figure>
            <div className="mt-2 ml-auto w-fit origin-top-left -rotate-3">
              <RentalGlimpse mobile />
            </div>
            <div className="relative -mt-0.5">
              <Sticker icon={MapPinIcon} rotation={-2}>
                Meet at the pier · 8:45
              </Sticker>
            </div>
          </>
        )}
        {chapter === "shared-costs" && (
          <div className="pb-7">
            <MobilePaymentsPreview />
          </div>
        )}
        {chapter === "prep" && (
          <>
            <figure
              aria-label="Example trip preparation"
              data-motion-card="0"
              className="mx-auto w-[340px] max-w-full origin-top-left -rotate-1"
            >
              <PrepPreview mobile />
            </figure>
            <div className="mt-5 flex max-w-[320px] flex-wrap items-start gap-2">
              <Sticker icon={CheckIcon} rotation={2}>
                2 of 8 done
              </Sticker>
              <Sticker tone="peach" icon={UsersIcon} rotation={-1.5}>
                One person
              </Sticker>
              <Sticker tone="lavender" icon={UsersIcon} rotation={1.5}>
                Everyone
              </Sticker>
            </div>
          </>
        )}
        {chapter === "people" && (
          <>
            <figure
              aria-label="Example trip roles"
              data-motion-card="0"
              className="mx-auto w-[340px] max-w-full origin-top-left rotate-[0.75deg]"
            >
              <PeoplePreview mobile />
            </figure>
            <div className="mt-5 flex flex-wrap items-start gap-2">
              <Sticker rotation={2}>Owner</Sticker>
              <Sticker tone="peach" rotation={-1.5}>
                Editor
              </Sticker>
              <Sticker tone="lavender" rotation={1.5}>
                Viewer
              </Sticker>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const questions = [
  ["Can I plan a solo trip?", "Yes. Invite people when you need them."],
  ["Who can edit?", "Owners and editors can change the itinerary."],
  [
    "Does the app move money?",
    "It records costs and payments. Transfers happen separately.",
  ],
  ["Do I need an account?", "Sign in to save a trip and invite companions."],
];

function Questions({ mobile }: { mobile: boolean }) {
  return (
    <div
      className={
        mobile
          ? "relative mx-auto max-w-[600px] px-5 py-16 lg:hidden"
          : "relative hidden lg:block"
      }
      style={mobile ? undefined : { ...desktopStage, height: 535 }}
    >
      {!mobile && (
        <ChapterAsset
          file="07ca1"
          motion
          width={1440}
          height={535}
          className="pointer-events-none absolute inset-0 max-w-none"
        />
      )}
      <h2
        className={`font-bold tracking-[-0.035em] ${mobile ? "text-[36px] leading-[39px]" : "absolute top-32 left-20 text-[56px] leading-[60px]"}`}
      >
        Before you go
      </h2>
      <div
        className={
          mobile
            ? "mt-12 grid"
            : "absolute top-[136px] left-[560px] grid w-[800px] grid-cols-2 auto-rows-[152px] gap-x-10"
        }
      >
        {questions.map(([question, answer]) => (
          <div
            key={question}
            className={`border-t border-[#d8e1e3] pt-8 ${mobile ? "min-h-[136px] last:min-h-0" : ""}`}
          >
            <h3 className="text-lg leading-[26px] font-bold">{question}</h3>
            <p className="mt-2 text-base leading-[26px] text-muted-foreground">
              {answer}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Closing({ mobile }: { mobile: boolean }) {
  return (
    <div
      className={
        mobile
          ? "relative mx-auto max-w-[600px] px-5 py-16 lg:hidden"
          : "relative hidden lg:block"
      }
      style={mobile ? undefined : { ...desktopStage, height: 596 }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {mobile ? (
          <div className="absolute top-[47px] left-[calc(50%-254px)]">
            <ChapterAsset
              file="50c2f"
              width={482.107}
              height={319.701}
              className="max-w-none"
            />
          </div>
        ) : (
          <>
            <div className="absolute -top-[153px] left-[130.75px]">
              <ChapterAsset
                file="821c9"
                width={1193.6}
                height={862.203}
                className="max-w-none"
              />
            </div>
            <ChapterAsset
              file="f6afc"
              motion
              width={1440}
              height={596}
              className="absolute inset-0 max-w-none"
            />
            <ChapterAsset
              file="8aad9"
              width={40}
              className="absolute top-[52px] left-[700px]"
            />
          </>
        )}
      </div>
      <div
        className={
          mobile
            ? "relative text-center"
            : "absolute top-32 left-80 w-[800px] text-center"
        }
      >
        <h2
          className={`font-bold tracking-[-0.035em] text-white ${mobile ? "text-[clamp(2.25rem,11.28205cqw,2.75rem)] leading-[1.09091]" : "text-[80px] leading-[86px]"}`}
        >
          Make the next
          <br />
          trip yours.
        </h2>
        <p
          className={`mt-6 text-(--ocean-text) ${mobile ? "text-[17px] leading-7" : "text-xl leading-8"}`}
        >
          Sign in to save a trip and invite companions.
        </p>
        <Button
          render={<Link href="/trips/new" />}
          nativeButton={false}
          className={`mt-14 h-14 bg-(--aqua) text-base font-bold text-(--ocean) hover:bg-(--trip-sea) focus-visible:ring-white ${mobile ? "w-full" : "w-[184px]"}`}
        >
          Plan a trip
        </Button>
      </div>
    </div>
  );
}

export function LandingChapters() {
  return (
    <div className="text-foreground [--background:#f7f9f9] [--foreground:#203238]">
      {(Object.keys(chapters) as Chapter[]).map((chapter) => (
        <section
          key={chapter}
          id={chapter}
          aria-label={chapters[chapter].heading.join(" ")}
          className={`relative scroll-mt-0 overflow-hidden ${chapters[chapter].background}`}
        >
          <LandingMobileRoute stop={chapter} />
          <DesktopScene chapter={chapter} />
          <MobileScene chapter={chapter} />
        </section>
      ))}
      <section
        id="questions"
        aria-label="Before you go"
        className="relative overflow-hidden bg-background"
      >
        <LandingMobileRoute stop="questions" />
        <Questions mobile={false} />
        <Questions mobile />
      </section>
      <section
        aria-label="Start planning your trip"
        className="relative overflow-hidden bg-(--ocean)"
      >
        <LandingMobileRoute stop="closing" />
        <Closing mobile={false} />
        <Closing mobile />
      </section>
    </div>
  );
}
