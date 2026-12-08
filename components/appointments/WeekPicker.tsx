/*
 * File: components/appointments/WeekPicker.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: The month title in the /appointments toolbar. Clicking it
 * opens a small month calendar (with month and year dropdowns) so staff can
 * jump straight to any week, e.g. to book a month or more ahead, instead of
 * pressing "next week" over and over. The shown week is highlighted; picking
 * a day calls onPick with it. Closes on Escape or a click outside.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, addYears } from "date-fns";
import { ChevronDown } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

type WeekPickerProps = {
  title: string;
  weekStart: Date;
  today: Date;
  onPick: (day: Date) => void;
};

export function WeekPicker({ title, weekStart, today, onPick }: WeekPickerProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Pick a month or date"
        className="-mx-1.5 flex items-center gap-1 rounded-md px-1.5 text-lg leading-tight font-bold outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <h1>{title}</h1>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a week"
          className="absolute top-full left-0 z-40 mt-2 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          <Calendar
            mode="single"
            // Opens on the shown month; month and year dropdowns allow big jumps.
            defaultMonth={weekStart}
            captionLayout="dropdown"
            startMonth={addYears(today, -2)}
            endMonth={addYears(today, 2)}
            selected={undefined}
            onSelect={(day) => {
              if (!day) return;
              onPick(day);
              setOpen(false);
            }}
            modifiers={{ shownWeek: { from: weekStart, to: addDays(weekStart, 6) } }}
            modifiersClassNames={{ shownWeek: "bg-primary/10 rounded-none first:rounded-l-md last:rounded-r-md" }}
          />
          <button
            type="button"
            onClick={() => {
              onPick(today);
              setOpen(false);
            }}
            className="w-full rounded-md py-1.5 text-sm font-medium text-primary hover:bg-accent"
          >
            Go to today
          </button>
        </div>
      )}
    </div>
  );
}
