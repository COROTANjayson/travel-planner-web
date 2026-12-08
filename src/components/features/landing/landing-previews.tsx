/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import {
  CalendarDotsIcon,
  CaretDownIcon,
  CaretRightIcon,
  ClockIcon,
  DotsThreeIcon,
  MapPinIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react/ssr";
import { Card } from "@/components/ui/card";
import { LandingDesktopRoute } from "@/components/features/landing/landing-desktop-route";

export const previewShadow = "shadow-[0_16px_40px_rgba(10,41,43,0.28)]";

export function LandingPortrait({
  name,
  className = "size-10",
}: {
  name: string;
  className?: string;
}) {
  const tone =
    name === "ana"
      ? "bg-[#e6f4ec]"
      : name === "mika"
        ? "bg-[#fff0e2]"
        : name === "lia"
          ? "bg-(--trip-sea)"
          : "bg-[#f0ebfa]";
  return (
    <span
      aria-hidden="true"
      className={`relative shrink-0 overflow-hidden rounded-full border-2 border-white ${tone} ${className}`}
    >
      <img
        src={`/landing/${name}.svg`}
        alt=""
        width="32"
        height="32"
        className="absolute -top-0.5 -left-0.5 w-[calc(100%+4px)] max-w-none"
      />
    </span>
  );
}

export function ChapterAsset({
  file,
  width,
  height = width,
  className = "",
  motion = false,
}: {
  file: string;
  width: number;
  height?: number;
  className?: string;
  motion?: boolean;
}) {
  if (motion)
    return (
      <LandingDesktopRoute
        file={file}
        width={width}
        height={height}
        className={`shrink-0 ${className}`}
      />
    );
  return (
    <img
      src={`/landing/chapters/${file}.svg`}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
}

function PreviewCard({
  title,
  mobile,
  children,
}: {
  title: string;
  mobile: boolean;
  children: ReactNode;
}) {
  return (
    <Card
      className={`gap-4 border-0 text-foreground ${previewShadow} ${mobile ? "p-4" : "p-6"}`}
    >
      <h3
        className={`font-bold ${mobile ? "text-lg leading-6" : "text-xl leading-7"}`}
      >
        {title}
      </h3>
      {children}
    </Card>
  );
}

export function ActivityPreview({ mobile }: { mobile: boolean }) {
  return (
    <PreviewCard title="Big Lagoon kayak tour" mobile={mobile}>
      <div className="flex flex-col gap-1.5 pt-1 text-sm leading-5">
        {(
          [
            [CalendarDotsIcon, "Fri, Nov 13 · 9:00 – 11:30 AM", false],
            [ClockIcon, "Asia/Manila", true],
            [MapPinIcon, "Big Lagoon, Miniloc Island", false],
          ] as const
        ).map(([Icon, text, muted]) => (
          <p
            key={text}
            className={`flex items-center gap-2.5 ${muted ? "text-muted-foreground" : "text-card-foreground"}`}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>{text}</span>
          </p>
        ))}
      </div>
      <div>
        <div className="flex min-h-11 items-center justify-between gap-2">
          <p className="text-[13px] leading-[21px] font-semibold text-muted-foreground">
            Notes
          </p>
          <span className="flex size-11 items-center justify-center">
            <PencilSimpleIcon aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="mt-1 text-base leading-6 text-card-foreground">
          Meet the boatman at the pier by 8:45.
        </p>
      </div>
    </PreviewCard>
  );
}

export function RentalGlimpse({ mobile }: { mobile: boolean }) {
  return (
    <div
      className={`rounded-xl bg-card p-4 text-sm leading-5 text-foreground ${previewShadow} ${mobile ? "w-[208px] max-w-full" : "w-[232px]"}`}
    >
      <p className="font-bold">Kayak rental</p>
      <p className="mt-1 font-semibold text-primary">
        ₱3,200 total · ₱800 each
      </p>
    </div>
  );
}

export function ExpensesPreview({ mobile }: { mobile: boolean }) {
  const rentalTarget = mobile
    ? "#rental-payments-mobile"
    : "#rental-payments-desktop";
  const row = `grid grid-cols-[minmax(0,1fr)_auto_44px] items-center gap-3 ${mobile ? "px-[14px] py-3" : "p-4"}`;
  return (
    <PreviewCard title="Big Lagoon kayak tour · Expenses" mobile={mobile}>
      <div className="grid grid-cols-2 gap-4 rounded-xl bg-secondary p-4">
        {[
          ["Estimated total", "₱4,000.00"],
          ["Your share", "₱1,000.00"],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-sm leading-5 text-muted-foreground">{label}</p>
            <p className="mt-1 text-[22px] leading-[30px] font-semibold text-card-foreground tabular-nums max-[359px]:text-xl">
              {value}
            </p>
          </div>
        ))}
      </div>
      <div className="flex min-h-12 items-center justify-between gap-2 text-card-foreground">
        <p
          className={`font-semibold ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
        >
          2 expenses
        </p>
        <span className="flex items-center gap-2 px-4 text-sm leading-5 font-medium text-primary">
          <PlusIcon aria-hidden="true" className="size-4" />
          Add expense
        </span>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card text-card-foreground">
        {[
          [
            "Kayak rental",
            "From Prep · 4 people · Total ₱3,200.00",
            "₱800.00",
            "Not paid yet",
          ],
          [
            "Lagoon entrance fee",
            "4 people · Total ₱800.00",
            "₱200.00",
            "Own share paid",
          ],
        ].map(([name, description, amount, status], i) => {
          const content = (
            <>
              <div className="min-w-0">
                <p
                  className={`font-semibold ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
                >
                  {name}
                </p>
                <p
                  className={`mt-0.5 text-muted-foreground ${mobile ? "text-xs leading-4" : "text-[13px] leading-5"}`}
                >
                  {description}
                </p>
              </div>
              <div className="text-right font-semibold">
                <p
                  className={`whitespace-nowrap ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
                >
                  {amount}
                </p>
                <p className="mt-0.5 whitespace-nowrap text-[13px] leading-[21px] text-muted-foreground">
                  {status}
                </p>
              </div>
              <span className="flex size-11 items-center justify-center">
                <DotsThreeIcon aria-hidden="true" className="size-5" />
              </span>
            </>
          );
          return i === 0 ? (
            <a
              key={name}
              href={rentalTarget}
              aria-label="See the example kayak rental payment breakdown"
              className={`${row} relative hover:bg-secondary/50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
            >
              {content}
            </a>
          ) : (
            <div key={name} className={`${row} border-t`}>
              {content}
            </div>
          );
        })}
        <div className={`${row} border-t`}>
          <div className="col-span-3">
            <p
              className={`font-semibold ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
            >
              Borrow list
            </p>
            <p
              className={`mt-0.5 text-muted-foreground ${mobile ? "text-xs leading-4" : "text-[13px] leading-5"}`}
            >
              1 loan · ₱500.00 lent
            </p>
          </div>
        </div>
      </div>
    </PreviewCard>
  );
}

export function PaymentsPreview({ mobile }: { mobile: boolean }) {
  const columns = mobile
    ? "grid-cols-[minmax(0,1fr)_repeat(3,58px)] px-[14px] @max-[285px]/payments:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]"
    : "grid-cols-[minmax(0,1fr)_repeat(3,72px)] px-4";
  return (
    <div
      id={`rental-payments-${mobile ? "mobile" : "desktop"}`}
      tabIndex={-1}
      className="scroll-mt-24 rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <PreviewCard title="Kayak rental · ₱3,200" mobile={mobile}>
        <div className="@container/payments">
          <table
            aria-label="Example kayak rental shares and payments"
            className="block w-full overflow-hidden rounded-xl border bg-card text-card-foreground"
          >
            <thead className="block">
              <tr
                className={`grid items-center gap-2 text-xs leading-5 font-medium text-muted-foreground ${columns} ${mobile ? "py-2.5" : "py-3"}`}
              >
                <th scope="col" className="text-left font-medium">
                  Member
                </th>
                {["Share", "Paid", "Left"].map((label) => (
                  <th
                    scope="col"
                    key={label}
                    className="text-right font-medium"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="block">
              {[
                ["Ana Reyes", "₱800", "₱800", "₱0"],
                ["Mika Santos", "₱800", "₱400", "₱400"],
                ["Paolo Cruz", "₱800", "₱0", "₱800"],
                ["Lia Gomez", "₱800", "₱0", "₱800"],
              ].map(([name, ...values]) => (
                <tr
                  key={name}
                  className={`grid items-center gap-2 border-t ${columns} ${mobile ? "py-2.5" : "py-3"}`}
                >
                  <th
                    scope="row"
                    className="min-w-0 text-left text-base leading-6 font-medium"
                  >
                    {name}
                  </th>
                  {values.map((value, i) => (
                    <td
                      key={i}
                      className="text-right text-sm leading-5 tabular-nums"
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border bg-card text-card-foreground ${mobile ? "px-[14px] py-3" : "p-4"}`}
        >
          <div className="min-w-0">
            <p
              className={`font-semibold ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
            >
              Paid to the business
            </p>
            <p
              className={`mt-0.5 text-muted-foreground ${mobile ? "text-xs leading-4" : "text-[13px] leading-5"}`}
            >
              Remaining ₱2,000.00
            </p>
          </div>
          <p
            className={`shrink-0 font-semibold tabular-nums ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
          >
            ₱1,200.00
          </p>
        </div>
      </PreviewCard>
    </div>
  );
}

export function PrepPreview({ mobile }: { mobile: boolean }) {
  return (
    <PreviewCard title="Getting ready for the trip" mobile={mobile}>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p
            className={`leading-7 font-semibold text-card-foreground ${mobile ? "text-xl" : "text-[22px] tracking-[-0.01em]"}`}
          >
            Prep
          </p>
          <div className="mt-1.5 flex items-center gap-3">
            <p className="shrink-0 text-sm leading-5 text-muted-foreground">
              2 of 8 done
            </p>
            <div
              role="progressbar"
              aria-label="Prep tasks complete"
              aria-valuenow={2}
              aria-valuemin={0}
              aria-valuemax={8}
              className={`h-1 overflow-hidden rounded-full bg-muted ${mobile ? "w-[120px] max-w-full" : "w-40"}`}
            >
              <div className="h-full w-1/4 bg-primary" />
            </div>
          </div>
        </div>
        {!mobile && (
          <span className="flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm leading-5 font-medium text-primary-foreground">
            <PlusIcon aria-hidden="true" className="size-4" />
            Add task
          </span>
        )}
      </div>
      <p
        className={`flex min-h-11 items-center gap-2 font-semibold text-muted-foreground ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
      >
        <CaretRightIcon aria-hidden="true" className="size-4" />
        Done · 2
      </p>
      <p className="text-base leading-6 font-semibold">Book the van transfer</p>
    </PreviewCard>
  );
}

export function PeoplePreview({ mobile }: { mobile: boolean }) {
  return (
    <PreviewCard title="Your travel companions" mobile={mobile}>
      <ul
        aria-label="Example travel companions and roles"
        className="overflow-hidden rounded-xl border bg-card text-card-foreground"
      >
        {[
          ["ana", "Ana Reyes", "ana@example.com", "Owner"],
          ["mika", "Mika Santos", "mika@example.com", "Editor"],
          [
            "maria",
            "Maria Concepcion Villanueva-Santos",
            "maria.villanueva.santos@example.com",
            "Member",
          ],
          ["lia", "lia.gomez@example.com", "", "Viewer"],
        ].map(([face, name, email, role], i) => (
          <li
            key={name}
            className={`flex min-h-16 items-center gap-3 py-3 pr-3 ${mobile ? "pl-[14px]" : "pl-4"} ${i ? "border-t" : ""}`}
          >
            <LandingPortrait name={face} />
            <div className="min-w-0 flex-1">
              <p
                title={name}
                className={`truncate font-semibold ${mobile ? "text-[15px] leading-5" : "text-base leading-[22px]"}`}
              >
                {name}
                {i === 0 && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    (you)
                  </span>
                )}
              </p>
              {email && (
                <p
                  title={email}
                  className={`mt-0.5 truncate text-muted-foreground ${mobile ? "text-xs leading-4" : "text-[13px] leading-5"}`}
                >
                  {email}
                </p>
              )}
            </div>
            <span
              className={`shrink-0 text-sm leading-5 ${role === "Owner" ? "text-muted-foreground" : "flex h-9 items-center gap-1 rounded-full bg-secondary px-3 font-medium text-secondary-foreground"}`}
            >
              {role}
              {role !== "Owner" && (
                <CaretDownIcon aria-hidden="true" className="size-3.5" />
              )}
            </span>
          </li>
        ))}
      </ul>
    </PreviewCard>
  );
}
