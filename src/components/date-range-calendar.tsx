"use client";

import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type DateRange = { startDate: string; endDate: string };

/** Picks the first and last day. Booked days are crossed out. */
export function DateRangeCalendar({
  value,
  onChange,
  onStart,
  today,
  lastDay,
  maxDays,
  booked,
}: {
  value: DateRange | null;
  onChange: (range: DateRange | null) => void;
  /** The first day, while the last one is still being picked. */
  onStart: (firstDay: string | null) => void;
  today: string;
  lastDay: string;
  maxDays: number;
  booked: { from: string; to: string }[];
}) {
  return (
    <Calendar
      mode="range"
      value={value && [value.startDate, value.endDate]}
      onValueChange={(next) => {
        const [startDate, endDate] = Array.isArray(next) ? next : [];
        onChange(startDate && endDate ? { startDate, endDate } : null);
      }}
      onAnchorChange={onStart}
      today={today}
      min={today}
      max={lastDay}
      maxDays={maxDays}
      unavailable={booked}
      fixedWeeks
      className="grid w-full border-0 p-0"
    >
      <div>
        <CalendarPrevious className="border-0 bg-transparent hover:bg-panel">
          <ChevronLeft aria-hidden />
        </CalendarPrevious>
        <CalendarHeading className="text-base font-bold" />
        <CalendarNext className="border-0 bg-transparent hover:bg-panel">
          <ChevronRight aria-hidden />
        </CalendarNext>
      </div>
      <CalendarGrid>
        <CalendarWeekdays>
          {(index) => <CalendarWeekday index={index} className="w-auto" />}
        </CalendarWeekdays>
        <CalendarWeeks>
          {(cell) => (
            <CalendarDay
              value={cell.date}
              className="w-auto data-range-middle:bg-tool-soft data-range-middle:shadow-none"
            />
          )}
        </CalendarWeeks>
      </CalendarGrid>
    </Calendar>
  );
}
