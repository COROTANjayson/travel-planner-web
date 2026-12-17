export const maxMinor = 9223372036854775807n;
// Typed amounts and cost totals stay under one trillion whole units.
const maxWhole = 10n ** 12n;

export function parseMoney(text: string, decimals: number): string {
  const value = text.trim();
  // Only well-formed thousands groups, so "1,50" is rejected rather than read as 150.
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?$/.test(value))
    throw new Error("Enter an amount using digits and a decimal point.");
  const [whole, fraction = ""] = value.replaceAll(",", "").split(".");
  if (fraction.length > decimals)
    throw new Error(`This currency allows ${decimals} decimal places.`);
  const minor =
    BigInt(whole) * 10n ** BigInt(decimals) +
    BigInt(fraction.padEnd(decimals, "0") || "0");
  if (BigInt(whole) >= maxWhole || minor > maxMinor)
    throw new Error("This amount is too large.");
  return minor.toString();
}

export function moneyInput(minor: string, decimals: number): string {
  const value = BigInt(minor);
  const sign = value < 0n ? "-" : "";
  const digits = (value < 0n ? -value : value)
    .toString()
    .padStart(decimals + 1, "0");
  return decimals
    ? `${sign}${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`
    : `${sign}${digits}`;
}

export function formatMoney(
  minor: string,
  currency: { code: string; decimals: number },
): string {
  const [whole, fraction] = moneyInput(minor, currency.decimals).split(".");
  const negative = whole.startsWith("-");
  const grouped = new Intl.NumberFormat("en", {
    maximumFractionDigits: 0,
  }).format(BigInt(whole.replace("-", "")));
  return `${currency.code} ${negative ? "-" : ""}${grouped}${fraction === undefined ? "" : `.${fraction}`}`;
}

type TemplateCostAmount = {
  amount_minor: string;
  currency: string;
  amount_basis: "group" | "per_person";
};

function templateMoney(currency: string, minor: bigint | string) {
  // shortcut: decimals come from Intl, not the API's currency list; fine for the supported ISO codes.
  const decimals =
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2;
  return formatMoney(String(minor), { code: currency, decimals });
}

function shareMinor(cost: TemplateCostAmount, groupSize: number) {
  const amount = BigInt(cost.amount_minor);
  return cost.amount_basis === "per_person" || groupSize <= 1
    ? amount
    : amount / BigInt(groupSize);
}

/** A template's cost hint, e.g. "PHP 4,000.00 for 2 people (about PHP 2,000.00 each)". */
export function costEstimate(
  cost: TemplateCostAmount,
  groupSize: number,
): string {
  const money = (minor: bigint | string) => templateMoney(cost.currency, minor);
  if (cost.amount_basis === "per_person")
    return `${money(cost.amount_minor)} per person`;
  if (groupSize <= 1) return money(cost.amount_minor);
  return `${money(cost.amount_minor)} for ${groupSize} people (about ${money(shareMinor(cost, groupSize))} each)`;
}

/** One person's share of a template cost, e.g. "JPY 18,000". */
export function costEach(cost: TemplateCostAmount, groupSize: number) {
  return templateMoney(cost.currency, shareMinor(cost, groupSize));
}

/** One person's share of all costs, per currency: "JPY 41,320 + PHP 500.00". */
export function costEachTotal(costs: TemplateCostAmount[], groupSize: number) {
  const totals = new Map<string, bigint>();
  for (const cost of costs)
    totals.set(
      cost.currency,
      (totals.get(cost.currency) ?? 0n) + shareMinor(cost, groupSize),
    );
  return [...totals]
    .map(([currency, minor]) => templateMoney(currency, minor))
    .join(" + ");
}

export function equalShares(amount: string, ids: number[]) {
  if (!ids.length || new Set(ids).size !== ids.length)
    throw new Error("Choose travelers for the split.");
  const total = BigInt(amount),
    count = BigInt(ids.length);
  if (total <= 0n || total > maxMinor)
    throw new Error("Enter a positive expense amount.");
  return [...ids]
    .sort((a, b) => a - b)
    .map((user_id, index) => ({
      user_id,
      amount_minor: (
        total / count +
        (BigInt(index) < total % count ? 1n : 0n)
      ).toString(),
    }));
}

export function expenseMoney(
  minor: string,
  currency: { code: string; decimals: number },
) {
  const text = formatMoney(minor, currency);
  const trimmed =
    currency.decimals && BigInt(minor) % 10n ** BigInt(currency.decimals) === 0n
      ? text.slice(0, -currency.decimals - 1)
      : text;
  return currency.code === "PHP" ? trimmed.replace(/^PHP /, "₱") : trimmed;
}

/** Formats amounts in any of `currencies`; an unknown code falls back to 2 decimals. */
export const moneyIn =
  (currencies: { code: string; decimals: number }[]) =>
  (amount: string | bigint, code: string) =>
    expenseMoney(
      String(amount),
      currencies.find((c) => c.code === code) ?? { code, decimals: 2 },
    );

/** Amount field text for a saved cost; per-person costs show one share. */
export function costAmountInput(
  cost: { amount_minor: string; shares: unknown[] },
  perPerson: boolean,
  decimals: number,
) {
  const minor = BigInt(cost.amount_minor);
  return moneyInput(
    (perPerson ? minor / BigInt(cost.shares.length) : minor).toString(),
    decimals,
  );
}

/** Whole-cost total from the typed amount; per-person amounts scale by headcount. */
export function costTotal(
  minor: string,
  perPerson: boolean,
  people: number,
  decimals: number,
) {
  const total = perPerson ? BigInt(minor) * BigInt(people) : BigInt(minor);
  // Keeps every saved total payable in one typed amount.
  if (total >= maxWhole * 10n ** BigInt(decimals))
    throw new Error("This total is too large.");
  return total.toString();
}

/** True when the planned cover text is not a positive amount within the total. */
export function plannedCoverInvalid(
  text: string,
  total: string,
  decimals: number,
) {
  if (!text.trim()) throw new Error("Enter a reservation amount.");
  const planned = BigInt(parseMoney(text, decimals));
  return planned <= 0n || planned > BigInt(total);
}
