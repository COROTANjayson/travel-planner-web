import {
  LandingPortrait,
  previewShadow,
} from "@/components/features/landing/landing-previews";

export function MobilePaymentsPreview() {
  return (
    <>
      <figure
        aria-label="Example activity expenses"
        data-motion-card="0"
        className={`relative mx-auto h-[264px] w-[340px] max-w-full origin-top-left rotate-[0.75deg] rounded-xl bg-card p-4 text-foreground ${previewShadow}`}
      >
        <h3 className="text-base leading-6 font-bold max-[359px]:text-sm max-[359px]:tracking-[-0.02em]">
          Big Lagoon kayak tour · Expenses
        </h3>
        <div
          aria-hidden="true"
          className="relative mt-3 grid h-14 grid-cols-2 gap-4 rounded-xl bg-(--trip-sea) px-4 py-3.5"
        >
          {[0, 1].map((i) => (
            <div key={i}>
              <div className={`${i ? "w-14" : "w-16"} h-2 rounded bg-white`} />
              <div
                className={`${i ? "w-[92px]" : "w-[108px]"} mt-2 h-3 max-w-full rounded bg-white`}
              />
            </div>
          ))}
        </div>
        <a
          href="#rental-payments-mobile"
          aria-label="See the example kayak rental payment breakdown"
          className="relative mt-4 flex min-h-[60px] items-center justify-between gap-2 rounded-xl border-2 border-(--aqua) px-3 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <div>
            <p className="text-[15px] leading-[22px] font-bold">Kayak rental</p>
            <p className="text-xs leading-[18px] text-muted-foreground">
              From Prep · 4 people
            </p>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            className="pointer-events-none absolute left-[calc(50%-4px)] size-12 max-[359px]:hidden"
          >
            <circle
              cx="24"
              cy="24"
              r="21"
              fill="none"
              stroke="#0e7277"
              strokeOpacity=".25"
              strokeWidth="2"
            />
            <circle cx="24" cy="24" r="12" fill="#0e7277" fillOpacity=".18" />
            <circle cx="24" cy="24" r="5" fill="#0e7277" />
          </svg>
          <div className="text-right">
            <p className="text-[15px] leading-[22px] font-bold">₱800.00</p>
            <p className="text-xs leading-[18px] text-muted-foreground">
              Not paid yet
            </p>
          </div>
        </a>
        <div
          aria-hidden="true"
          className="mt-3 grid h-[52px] grid-cols-2 items-center gap-4 rounded-xl border border-[#d8e1e3] px-3.5"
        >
          <div>
            <div className="h-2.5 w-[110px] max-w-full rounded bg-[#d8e1e3]" />
            <div className="mt-2 h-2 w-[72px] rounded bg-[#d8e1e3]" />
          </div>
          <div className="flex flex-col items-end">
            <div className="h-2.5 w-16 rounded bg-[#d8e1e3]" />
            <div className="mt-2 h-2 w-20 rounded bg-[#d8e1e3]" />
          </div>
        </div>
      </figure>
      <div className="relative mt-12">
        <svg
          aria-hidden="true"
          viewBox="0 0 350 134"
          data-motion-route
          preserveAspectRatio="none"
          className="pointer-events-none absolute -top-[134px] left-0 h-[134px] w-full"
          fill="none"
        >
          <path
            d="M195 0 C195 44 101 78 101 124"
            stroke="#bfe3dc"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="2 9"
          />
          <path
            d="m94 117 7 9 7-9"
            stroke="#bfe3dc"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div
          id="rental-payments-mobile"
          tabIndex={-1}
          className="scroll-mt-24 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--aqua)"
        >
          <div
            className={`relative mx-auto h-16 w-[340px] max-w-full origin-top-left rotate-[1.5deg] rounded-t-xl bg-card px-4 pt-3 text-foreground ${previewShadow}`}
          >
            <h3 className="text-base leading-[22px] font-bold">
              Kayak rental · ₱3,200
            </h3>
            <p className="mt-0.5 text-[13px] leading-[18px] font-semibold text-primary">
              Split 4 ways · ₱800 each
            </p>
            <svg
              aria-hidden="true"
              viewBox="0 0 340 10"
              preserveAspectRatio="none"
              className="absolute top-[63px] left-0 h-2.5 w-full"
            >
              <path
                d={`M0 0 ${Array.from({ length: 34 }, (_, i) => `L${i * 10 + 5} 9 L${i * 10 + 10} 0`).join(" ")} Z`}
                fill="white"
              />
            </svg>
          </div>
          <ul
            aria-label="Example kayak rental shares and payments"
            className="mx-auto mt-[30px] grid w-[340px] max-w-full grid-cols-2 items-start gap-x-3 gap-y-3.5 max-[359px]:grid-cols-1"
          >
            {[
              [
                "ana",
                "Ana Reyes",
                "₱800",
                "Paid in full",
                "bg-[#e6f4ec] text-[#316747]",
                "rotate-3",
              ],
              [
                "mika",
                "Mika Santos",
                "₱400",
                "₱400 left",
                "bg-[#fff0e2] text-[#945020]",
                "-rotate-[2.5deg]",
              ],
              [
                "paolo",
                "Paolo Cruz",
                "₱0",
                "₱800 left",
                "bg-[#f0ebfa] text-[#65438b]",
                "-rotate-2",
              ],
              [
                "lia",
                "Lia Gomez",
                "₱0",
                "₱800 left",
                "bg-(--trip-sea) text-primary",
                "rotate-[2.5deg]",
              ],
            ].map(([face, name, paid, status, tone, rotation], index) => (
              <li
                key={face}
                data-motion-card={index}
                className={`flex min-w-0 origin-top-left flex-col gap-2 rounded-xl bg-card p-3 text-foreground ${rotation} ${previewShadow}`}
              >
                <div className="flex items-center gap-2">
                  <LandingPortrait name={face} className="size-8" />
                  <p className="text-sm leading-5 font-bold">{name}</p>
                </div>
                <p className="text-xs leading-[18px] text-muted-foreground">
                  Share ₱800 · paid {paid}
                </p>
                <p
                  className={`w-fit rounded-full px-2.5 py-1 text-xs leading-4 font-bold ${tone}`}
                >
                  {status}
                </p>
              </li>
            ))}
          </ul>
          <p
            className={`relative mt-[18px] mr-[5px] ml-auto flex w-fit max-w-full origin-top-left rotate-3 items-center gap-2 rounded-full bg-white py-2.5 pr-4 pl-3 text-sm leading-5 font-bold text-primary ${previewShadow}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-[18px] shrink-0"
              fill="none"
            >
              <path
                d="M3 7h15a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H3V7Zm0 0 12-4v4m2 7h.01"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            ₱1,200 paid to the business
          </p>
        </div>
      </div>
    </>
  );
}
