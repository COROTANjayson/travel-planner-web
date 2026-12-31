"use client";

import {
  WheelPicker,
  WheelPickerWrapper,
  type WheelPickerOption,
} from "@ncdai/react-wheel-picker";
import { Button } from "@/components/ui/button";

type Column = "hour" | "minute" | "period";
const pad = (n: number) => String(n).padStart(2, "0");
const mod = (n: number, m: number) => ((n % m) + m) % m;

// Moves one column of a 24h "HH:MM" by `step` without carrying into the others.
export function shift(
  hours: number,
  minutes: number,
  column: Column,
  step: number,
) {
  if (column === "hour") hours = mod(hours + step, 12) + (hours >= 12 ? 12 : 0);
  if (column === "minute") minutes = mod(minutes + step * 5, 60);
  if (column === "period") hours = mod(hours + 12 * step, 24);
  return `${pad(hours)}:${pad(minutes)}`;
}

const hoursOptions: WheelPickerOption<number>[] = Array.from(
  { length: 12 },
  (_, index) => ({ value: index + 1, label: String(index + 1) }),
);
const minuteOptions: WheelPickerOption<number>[] = Array.from(
  { length: 12 },
  (_, index) => ({ value: index * 5, label: pad(index * 5) }),
);
const periodOptions: WheelPickerOption<"AM" | "PM">[] = [
  { value: "AM", label: "AM" },
  { value: "PM", label: "PM" },
];

const pickerClasses = {
  optionItem: "text-lg font-semibold text-muted-foreground",
  highlightWrapper:
    "rounded-lg bg-muted text-[22px] font-semibold text-foreground focus-within:ring-2 focus-within:ring-ring",
  highlightItem: "text-[22px] font-semibold text-foreground",
};

/** Inline time picker with momentum scrolling and row snapping. */
export function TimeWheel({
  value,
  onChange,
  onDone,
}: {
  value: string;
  onChange: (time: string) => void;
  onDone: () => void;
}) {
  const [hours, minutes] = /^\d{2}:\d{2}$/.test(value)
    ? value.split(":").map(Number)
    : [9, 0];
  const period = hours >= 12 ? "PM" : "AM";
  const hour = mod(hours - 1, 12) + 1;
  const minute = (Math.round(minutes / 5) * 5) % 60;

  const setHour = (nextHour: number) => {
    const next24 = (nextHour % 12) + (period === "PM" ? 12 : 0);
    onChange(`${pad(next24)}:${pad(minute)}`);
  };
  const setMinute = (nextMinute: number) =>
    onChange(`${pad(hours)}:${pad(nextMinute)}`);
  const setPeriod = (nextPeriod: "AM" | "PM") => {
    const next24 = (hour % 12) + (nextPeriod === "PM" ? 12 : 0);
    onChange(`${pad(next24)}:${pad(minute)}`);
  };

  return (
    <div
      role="group"
      aria-label="Time"
      // Wider than a narrow time field, so "00" and "AM" are never cut off.
      className="min-w-64 rounded-xl border border-border bg-card p-3"
    >
      <WheelPickerWrapper className="gap-6">
        <WheelPicker
          value={hour}
          onValueChange={setHour}
          options={hoursOptions}
          infinite
          visibleCount={20}
          optionItemHeight={36}
          classNames={pickerClasses}
        />
        <WheelPicker
          value={minute}
          onValueChange={setMinute}
          options={minuteOptions}
          infinite
          visibleCount={20}
          optionItemHeight={36}
          classNames={pickerClasses}
        />
        <WheelPicker
          value={period}
          onValueChange={setPeriod}
          options={periodOptions}
          infinite
          visibleCount={20}
          optionItemHeight={36}
          classNames={pickerClasses}
        />
      </WheelPickerWrapper>
      <div className="mt-2 flex justify-end">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={onDone}
        >
          Done
        </Button>
      </div>
    </div>
  );
}
