import type { ReactNode } from "react";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { TripDialog } from "@/components/shared/trip-dialog";

type Cell = [name: string, value: string, tone?: "owe" | "owed", note?: string];

// Nothing to act on: a zero amount recedes so the real figures stand out.
const quiet = (value: string) =>
  /^[^1-9]*$/.test(value) ? "text-(--ocean-text)" : "";

function Label({ cell: [name, , tone] }: { cell: Cell }) {
  return (
    <dt className="flex items-center gap-1 text-[13px] leading-5 text-(--ocean-text)">
      {tone === "owe" && (
        <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
      )}
      {tone === "owed" && (
        <ArrowDownLeftIcon aria-hidden="true" className="size-3.5" />
      )}
      {name}
    </dt>
  );
}

/** Totals on the trip Expenses page: one set of cells per currency, never combined. */
export function SummaryPanel({
  label,
  groups,
  children,
}: {
  label: string;
  groups: {
    currency: string;
    /**
     * The first cell is the headline figure. `tone` marks an amount you act on
     * with an arrow; `note` is one line of breakdown under the amount.
     */
    cells: Cell[];
  }[];
  /** The Group/Personal switch: bottom right beside View breakdown on phones, top right from md up. */
  children: ReactNode;
}) {
  // Phones show the headline alone; the rest opens in a sheet. From md up it is all inline.
  return (
    <section
      aria-label={label}
      className="relative grid gap-4 rounded-[20px] bg-(--ocean) p-4 text-white md:gap-6 md:p-6"
    >
      <div className="absolute right-4 bottom-2.5 md:top-5 md:right-5 md:bottom-auto">
        {children}
      </div>
      <div className="grid gap-5 md:gap-6">
        {groups.map(({ currency, cells: [head, ...rest] }) => (
          <div key={currency} className="grid gap-3.5 md:gap-5">
            {groups.length > 1 && (
              <p className="-mb-2 text-xs font-bold tracking-[0.08em] text-(--ocean-text) uppercase">
                {currency}
              </p>
            )}
            <dl>
              <Label cell={head} />
              <dd
                className={`mt-1 text-[32px] leading-10 font-semibold tracking-[-0.02em] tabular-nums [overflow-wrap:break-word] md:text-[40px] md:leading-12 ${quiet(head[1])}`}
              >
                {head[1]}
                {head[3] && (
                  <span
                    className={`mt-1 block text-[13px] leading-5 font-normal tracking-normal text-(--ocean-text) max-md:hidden`}
                  >
                    {head[3]}
                  </span>
                )}
              </dd>
            </dl>
            {/* One quiet row on phones, wrapping if the amounts are very large; divided columns from md up. */}
            {rest.length > 0 && (
              <dl
                className={`flex flex-wrap gap-x-5 gap-y-2 md:grid md:auto-cols-fr md:grid-flow-col md:gap-6 md:border-t md:border-white/12 md:pt-4 max-md:hidden`}
              >
                {rest.map((cell) => (
                  <div key={cell[0]} className="max-w-full">
                    <Label cell={cell} />
                    <dd
                      className={`text-[15px] leading-5 font-medium tabular-nums [overflow-wrap:break-word] md:mt-0.5 md:text-xl md:leading-7 md:font-semibold ${quiet(cell[1])}`}
                    >
                      {cell[1]}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        ))}
      </div>
      {groups.some(({ cells }) => cells.length > 1 || cells[0]?.[3]) && (
        <TripDialog
          title={label}
          mobilePresentation="sheet"
          className="md:max-w-[400px]"
          headerClassName="border-b-0 px-5 pt-5 pb-1"
          bodyClassName="px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          trigger={
            <button
              type="button"
              className="-my-2 flex min-h-11 cursor-pointer items-center gap-1.5 justify-self-start rounded-md text-[13px] leading-5 font-medium text-(--ocean-text) outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 md:hidden"
            >
              View breakdown
              <CaretRightIcon aria-hidden="true" className="size-3.5" />
            </button>
          }
        >
          <div className="grid gap-6">
            {groups.map(({ currency, cells: [head, ...rest] }) => (
              <dl key={currency} className="grid gap-4">
                {groups.length > 1 && (
                  <p className="text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
                    {currency}
                  </p>
                )}
                <div>
                  <dt className="text-[13px] leading-5 text-muted-foreground">
                    {head[0]}
                  </dt>
                  <dd className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em] tabular-nums [overflow-wrap:break-word]">
                    {head[1]}
                    {head[3] && (
                      <span className="mt-1 block text-[13px] leading-5 font-normal tracking-normal text-muted-foreground">
                        {head[3]}
                      </span>
                    )}
                  </dd>
                </div>
                {rest.length > 0 && (
                  <div className="divide-y border-t">
                    {rest.map(([name, value]) => (
                      <div
                        key={name}
                        className="flex items-baseline justify-between gap-4 py-3 [overflow-wrap:anywhere]"
                      >
                        <dt className="text-sm leading-5 text-muted-foreground">
                          {name}
                        </dt>
                        <dd className="text-[15px] leading-5 font-semibold tabular-nums">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </div>
                )}
              </dl>
            ))}
          </div>
        </TripDialog>
      )}
    </section>
  );
}
