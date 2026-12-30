"use client";

import { monthsBetween } from "@convex/lib/dates";
import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from "@ui-sdk/react/calendar";
import { MonthScroller } from "./month-scroller";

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
  const months = monthsBetween(today, lastDay);
  return (
    <Calendar
      mode="range"
      value={value && [value.startDate, value.endDate]}
      onValueChange={(next) => {
        const [startDate, endDate] = Array.isArray(next) ? next : [];
        onChange(startDate && endDate ? { startDate, endDate } : null);
      }}
      onAnchorChange={onStart}
      month={months[0]}
      months={months.length}
      today={today}
      min={today}
      max={lastDay}
      maxDays={maxDays}
      unavailable={booked}
      fixedWeeks
      showOutsideDays={false}
      className="block border-0 p-0"
    >
      <MonthScroller months={months}>
        {months.map((month, index) => (
          <div key={month}>
            <CalendarGrid offset={index}>
              <CalendarWeekdays>
                {(day) => <CalendarWeekday index={day} className="w-auto" />}
              </CalendarWeekdays>
              <CalendarWeeks>
                {(cell) => <CalendarDay value={cell.date} className="w-auto" />}
              </CalendarWeeks>
            </CalendarGrid>
          </div>
        ))}
      </MonthScroller>
    </Calendar>
  );
}
