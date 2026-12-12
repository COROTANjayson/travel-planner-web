export function CountHeading({
  children,
  count,
}: {
  children: string;
  count: number;
}) {
  return (
    <h3 className="flex items-center gap-2 leading-[22px] font-semibold">
      {children}
      <span className="rounded-full bg-secondary px-2 text-xs leading-5 font-semibold text-primary">
        {count}
      </span>
    </h3>
  );
}
