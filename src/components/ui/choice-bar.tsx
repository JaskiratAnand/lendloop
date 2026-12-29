"use client";

import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";

/** Mutually exclusive choices on the green board, such as a filter. */
export function ChoiceBar<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<Value, string>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <SegmentedControl
      aria-label={label}
      value={value}
      onValueChange={(next) => next && onChange(next as Value)}
      className="-ml-3.5 flex flex-wrap gap-1 border-0 bg-transparent p-0"
    >
      {(Object.entries(options) as [Value, string][]).map(([option, text]) => (
        <SegmentedControlItem
          key={option}
          value={option}
          className="h-10 flex-none rounded-md px-3.5 text-[0.9375rem] font-bold text-board-text transition-colors duration-200 hover:text-white data-checked:bg-white data-checked:text-ink data-checked:shadow-none"
        >
          {text}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
