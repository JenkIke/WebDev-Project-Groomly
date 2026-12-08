/*
 * File: components/appointments/week-layout.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Pure helpers for the week calendar: converting between
 * minutes-of-day and pixels, snapping to 15-minute slots, building local
 * Date objects for a slot, and laying overlapping appointments side by side.
 */
import { SLOT_MINUTES } from "@/lib/booking";


export const HOUR_PX = 48;
export const PX_PER_MINUTE = HOUR_PX / 60;
export const DAY_MINUTES = 24 * 60;

/** The calendar starts at 6 am and ends at midnight */
export const FIRST_HOUR = 6;
export const FIRST_MINUTE = FIRST_HOUR * 60;
/** Height of the whole grid (6 AM to midnight) in pixels. */
export const GRID_HEIGHT_PX = (24 - FIRST_HOUR) * HOUR_PX;

/** Pixels from the top of the grid for a time of day in minutes. */
export function minuteToPx(minutes: number): number {
  return (minutes - FIRST_MINUTE) * PX_PER_MINUTE;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Rounds minutes to the nearest slot (15 minutes). */
export function snapMinutes(minutes: number): number {
  return Math.round(minutes / SLOT_MINUTES) * SLOT_MINUTES;
}


export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * The local Date for a day of the shown week plus minutes after midnight.
 * Built from wall-clock parts so daylight-saving days still line up.
 */
export function slotDate(weekStart: Date, dayIndex: number, minutes: number): Date {
  return new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + dayIndex, 0, minutes);
}

export type Placed = { lane: number; lanes: number };

/**
 * Places a day's appointments in side-by-side lanes so overlapping ones
 * don't cover each other (like Google Calendar). Each group of overlapping
 * appointments shares the same number of lanes.
 */
export function layoutLanes(items: { id: string; start: number; end: number }[]): Map<string, Placed> {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed = new Map<string, Placed>();
  let group: string[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;

  const closeGroup = () => {
    for (const id of group) placed.get(id)!.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (group.length > 0 && item.start >= groupEnd) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = item.end;
    placed.set(item.id, { lane, lanes: 1 });
    group.push(item.id);
    groupEnd = group.length === 1 ? item.end : Math.max(groupEnd, item.end);
  }
  closeGroup();
  return placed;
}
