/**
 * Says why typing or pasting stopped once a field reaches its maxLength.
 * Counts UTF-16 units, the same unit the browser's maxLength uses.
 */
export function LengthHint({
  value,
  max,
  label,
}: {
  value: string;
  max: number;
  label: string;
}) {
  // Rendered only at the limit so it never adds spacing; an inserted alert is announced.
  if (value.length < max) return null;
  return (
    <p role="alert" className="text-sm text-muted-foreground">
      {label} can be up to {max.toLocaleString("en-US")} characters.
    </p>
  );
}
