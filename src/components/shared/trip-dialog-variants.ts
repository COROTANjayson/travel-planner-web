export type TripDialogVariant = "reference" | "planning" | "expense";

// Class names are written out in full: Tailwind only generates classes it can
// find as literal strings in the source.
const nav =
  "relative m-0 min-h-[60px] overflow-hidden border-b-0 px-4 py-2 md:px-6 [scrollbar-gutter:stable] after:absolute after:inset-x-4 md:after:inset-x-6 after:bottom-0 after:h-px after:bg-border after:content-[''] **:data-[slot=button]:min-h-11 **:data-[slot=button]:rounded-none **:data-[slot=button]:border-0 **:data-[slot=button]:bg-transparent **:data-[slot=button]:p-0 **:data-[slot=button]:text-sm **:data-[slot=button]:font-bold **:data-[slot=button]:text-primary **:data-[slot=button]:shadow-none **:data-[slot=button]:hover:bg-transparent **:data-[slot=button]:hover:text-primary **:data-[slot=button]:focus-visible:ring-0";
const referenceHeader =
  "pt-[30px] pb-[18px] [&_h2+button]:mt-2.5 [&_h2]:mx-0 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:max-w-[20ch] [&_h2]:text-[30px] [&_h2]:leading-10 [&_h2]:font-bold [&_h2]:tracking-normal [&_h2]:text-balance";
const referenceFooter =
  "overflow-hidden bg-background px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6 [scrollbar-gutter:stable] **:data-[slot=button]:min-h-11 **:data-[slot=button]:px-3.5 **:data-[slot=button]:py-2";
const detailBody =
  "overflow-visible px-4 pt-0 pb-6 md:px-6 has-[>.activity-form]:pb-6 has-[>.ledger-form]:pb-6";

export const tripDialogVariants: Record<
  TripDialogVariant,
  { nav: string; header: string; body: string; reader: string; footer: string }
> = {
  reference: {
    nav,
    header: referenceHeader,
    body: detailBody,
    reader: "[scrollbar-gutter:stable]",
    footer: referenceFooter,
  },
  // Figma "Desktop / Add activity": ghost Back row, 22px day title, 20px gaps (16px mobile).
  planning: {
    nav: "border-b-0 px-3 py-2 [&_svg]:size-4",
    header:
      "pt-2 pb-0 [&>div]:space-y-0 [&_h2]:text-[22px] [&_h2]:leading-7 [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] max-md:[&_h2]:text-xl max-md:[&_h2]:tracking-normal",
    body: "flex flex-1 flex-col overflow-visible px-4 pt-5 pb-0 md:px-6 max-md:pt-4 has-[>.activity-form]:pb-0 has-[>.ledger-form]:pb-0",
    reader: "flex flex-col [scrollbar-gutter:stable]",
    footer: referenceFooter,
  },
  expense: {
    nav,
    header:
      "pt-6 pb-5 not-has-[p]:pb-4 has-[p]:[&_h2]:mb-1.5 [&_h2]:m-0 [&_h2]:max-w-none [&_h2]:text-2xl [&_h2]:leading-8 [&_h2]:font-bold [&_h2]:tracking-normal [&_h2]:text-balance",
    body: detailBody,
    reader: "[scrollbar-gutter:stable]",
    footer:
      "overflow-hidden border-0 bg-background px-4 pt-3 pb-5 md:px-6 md:pb-6 [scrollbar-gutter:stable] **:data-[slot=button]:min-h-12 **:data-[slot=button]:justify-start [&>[data-slot=button]]:justify-center! **:data-[slot=button]:px-4 **:data-[slot=button]:py-3 **:data-[slot=button]:text-sm **:data-[slot=button]:font-bold",
  },
};

// Use transform for motion so desktop centering (the translate property) stays intact.
export const tripDialogMotion =
  "starting:opacity-0 starting:[transform:translateY(100%)] md:starting:[transform:translateY(12px)_scale(0.98)] md:starting:[&[data-presentation=detail]]:[transform:translateX(100%)] transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)] md:data-starting-style:[transform:translateY(12px)_scale(0.98)] md:data-ending-style:[transform:translateY(12px)_scale(0.98)] md:[&[data-presentation=detail][data-starting-style]]:[transform:translateX(100%)] md:[&[data-presentation=detail][data-ending-style]]:[transform:translateX(100%)] motion-reduce:transform-none! motion-reduce:transition-opacity motion-reduce:[&.trip-dialog]:duration-[120ms]!";

export const tripDialogBackdropMotion =
  "starting:opacity-0 transition-opacity duration-[280ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:[&.dialog-backdrop]:duration-[120ms]!";

// Sticky fade above the pinned footer (reference and planning only).
export const readerFooterFade =
  "after:pointer-events-none after:sticky after:bottom-0 after:-mt-6 after:block after:h-6 after:bg-[linear-gradient(to_bottom,transparent,var(--background))] after:content-['']";

// Finance sub-views restyle the activity drawer header (pass as headerClassName).
export const financeTabsHeader =
  "pt-6 pb-4 [&_h2]:mt-0 [&_h2]:mb-1 [&_h2]:text-[26px] [&_h2]:leading-[34px]";
export const financeLoansHeader =
  "pt-5 pb-3 [&>div]:grid [&>div]:gap-1 [&>div>*]:m-0 [&_h2]:m-0 [&_h2]:text-[26px] [&_h2]:leading-[34px] [&_p]:leading-[22px]";

// Figma expense modals: a 480px centered dialog on desktop, a bottom sheet on mobile.
export const expenseModalProps = {
  focusTitleOnChange: true,
  mobilePresentation: "sheet",
  headerClassName:
    "border-b-0 pt-5 pr-4 pb-0 pl-4 md:pt-5 md:pr-4 md:pb-0 md:pl-6 [&>div]:space-y-1 [&>div]:pt-1 [&_h2]:text-[22px] [&_h2]:leading-7 [&_[data-slot=trip-dialog-description]]:leading-5",
  bodyClassName: "px-4 pt-4 pb-6 md:px-6 md:pt-5",
  className:
    "expense-flow-dialog bg-background max-md:rounded-t-[24px] md:max-w-[480px] md:rounded-[24px] [&_[data-slot='input']]:min-h-12 [&_[data-slot='input']]:rounded-[0.875rem] [&_[data-slot='select-trigger']]:[min-height:3rem] [&_[data-slot='select-trigger']]:[border-radius:0.875rem] [&_[data-slot='select-trigger']_>_svg]:[display:block]",
  backdropClassName: "bg-black/60",
  disablePointerDismissal: true,
} as const;

// Repayment drawer overrides on top of the expense variant.
export const repaymentSlots = {
  header:
    "not-has-[p]:pb-2 [&>div]:mx-auto [&>div]:max-w-lg [&_h2]:text-2xl [&_h2]:leading-[1.3] [&_h2]:font-semibold [&_h2]:tracking-[-0.025em] max-md:not-has-[p]:px-4 max-md:not-has-[p]:pt-4 max-md:not-has-[p]:pb-2 max-md:[&_h2]:text-[1.375rem]",
  body: "pt-3 max-md:px-4 max-md:pb-0 max-md:has-[>.activity-form]:pb-0 max-md:has-[>.ledger-form]:pb-0",
  nav: "max-md:px-4 max-md:after:inset-x-4",
};
