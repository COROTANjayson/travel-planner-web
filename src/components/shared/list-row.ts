// The one list-row pattern (docs/ui-ux.md "Buttons, spacing and lists").
// Phones: rows sit flat on the surface with dividers. From sm: one bordered
// 16px list. Desktop lists cap their width so actions stay near the content.
export const listClass =
  "divide-y divide-border sm:overflow-hidden sm:rounded-xl sm:border sm:bg-card";
export const listRowClass = "flex min-h-14 items-center gap-3 py-3 sm:px-4";

// One row's two text sizes: 15px for the name and amount, 13px for the rest.
export const listTitleClass = "text-[15px] leading-5 font-medium";
export const listAmountClass =
  "text-[15px] leading-5 font-semibold tabular-nums";
export const listMetaClass = "text-[13px] leading-5 text-muted-foreground";
