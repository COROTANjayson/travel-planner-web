import { ArrowDownLeftIcon, ArrowUpRightIcon } from "@phosphor-icons/react";

/** Totals on the trip Expenses page: one set of cells per currency, never combined. */
export function SummaryPanel({
  label,
  groups,
}: {
  label: string;
  groups: {
    currency: string;
    /** `tone` colours an amount you act on; its label still says what it is. */
    cells: [name: string, value: string, tone?: "owe" | "owed"][];
  }[];
}) {
  return (
    // Cells take a whole line rather than break a very large amount.
    <section
      aria-label={label}
      className="grid gap-4 rounded-[16px] border bg-card p-4 md:px-6 md:py-5"
    >
      {groups.map(({ currency, cells }) => (
        <div key={currency} className="grid gap-2">
          {groups.length > 1 && (
            <p className="text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
              {currency}
            </p>
          )}
          <dl className="flex flex-wrap gap-x-4 gap-y-3">
            {cells.map(([name, value, tone]) => (
              <div
                key={name}
                className="max-w-full flex-[1_1_calc(50%-0.5rem)] md:flex-[1_1_0]"
              >
                <dt className="flex items-center gap-1 text-[13px] leading-5 text-muted-foreground">
                  {tone === "owe" && (
                    <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
                  )}
                  {tone === "owed" && (
                    <ArrowDownLeftIcon
                      aria-hidden="true"
                      className="size-3.5"
                    />
                  )}
                  {name}
                </dt>
                <dd
                  className={`mt-0.5 text-lg leading-6 font-semibold tabular-nums [overflow-wrap:break-word] md:text-[22px] md:leading-[30px] ${
                    // Nothing to act on: a zero amount recedes so the real figures stand out.
                    /^[^1-9]*$/.test(value)
                      ? "text-muted-foreground"
                      : tone === "owe"
                        ? "text-destructive"
                        : tone === "owed"
                          ? "text-primary"
                          : ""
                  }`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
