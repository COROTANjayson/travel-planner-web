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

// The API's currencies without minor units (internal/expenses/model.go); the
// rest have two. Not Intl: browsers give IDR none, where the API keeps two.
const wholeUnits = ["JPY", "VND", "KRW"];

export function templateMoney(currency: string, minor: bigint | string) {
  const decimals = wholeUnits.includes(currency) ? 0 : 2;
  return formatMoney(String(minor), { code: currency, decimals });
}

function shareMinor(cost: TemplateCostAmount, groupSize: number) {
  const amount = BigInt(cost.amount_minor);
  return cost.amount_basis === "per_person" || groupSize <= 1
    ? amount
    : amount / BigInt(groupSize);
}

/** One person's share of a template cost, e.g. "JPY 18,000". */
export function costEach(cost: TemplateCostAmount, groupSize: number) {
  return templateMoney(cost.currency, shareMinor(cost, groupSize));
}

/** The API's cost_each, e.g. "JPY 41,320 + PHP 500.00"; empty when there are no costs. */
export const costEachLabel = (
  costEach: { currency: string; amount_minor: string }[],
) => costEach.map((c) => templateMoney(c.currency, c.amount_minor)).join(" + ");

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
