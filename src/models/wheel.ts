import { COMPACT_DATE_RANGE_DAYS, DEFAULT_YEAR_RANGE } from '../const';
import { HourMode, MonthPosition } from '../types';
import { DateValue, dayDistance, daysInMonth, pad2 } from './date';

export { pad2 };

/**
 * Describes a single wheel column: what it displays, what each row means, and
 * whether it wraps around.
 */
export interface WheelSpec {
  /** Display strings, already zero-padded. */
  items: string[];
  /** The underlying value each index maps to (24h hour / minute / second). */
  values: number[];
  loop: boolean;
}

function range(limit: number, step: number): number[] {
  const safeStep = Math.max(1, Math.floor(step) || 1);
  const values: number[] = [];

  for (let value = 0; value < limit; value += safeStep) {
    values.push(value);
  }

  return values;
}

/**
 * Hours. In 24h mode the column holds 0..23; in 12h mode it holds the low 12
 * hours displayed as 12, 01 .. 11, with AM/PM supplied by its own column.
 */
export function hourSpec(hourMode: HourMode, step: number): WheelSpec {
  const is12 = hourMode === 12;
  const values = range(is12 ? 12 : 24, step);

  return {
    values,
    items: values.map((value) => (is12 ? pad2(value % 12 || 12) : pad2(value))),
    loop: true,
  };
}

export function minuteSpec(step: number): WheelSpec {
  const values = range(60, step);

  return { values, items: values.map(pad2), loop: true };
}

export function secondSpec(step: number): WheelSpec {
  return minuteSpec(step);
}

export const MERIDIEM_SPEC: WheelSpec = {
  items: ['AM', 'PM'],
  values: [0, 1],
  loop: false,
};

/** Index of the item closest to `target` by `distance`, or 0 if `items` is empty. */
function nearestBy<T>(items: T[], target: T, distance: (a: T, b: T) => number): number {
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  items.forEach((candidate, index) => {
    const candidateDistance = distance(candidate, target);

    if (candidateDistance < bestDistance) {
      bestDistance = candidateDistance;
      bestIndex = index;
    }
  });

  return bestIndex;
}

/**
 * Index of the closest available value. Used when the entity holds a value that
 * is off the configured grid (e.g. minute 3 with `minute_step: 5`) — the wheel
 * displays the nearest row without ever writing the correction back.
 */
export function nearestIndex(values: number[], value: number): number {
  return nearestBy(values, value, (a, b) => Math.abs(a - b));
}

/** Combines a 12h hour column index with an AM/PM index into a 24h hour. */
export function to24Hour(hour12: number, isPm: boolean): number {
  return (hour12 % 12) + (isPm ? 12 : 0);
}

export function isPmHour(hour24: number): boolean {
  return hour24 >= 12;
}

/** 1-based range, e.g. `range1(12, 1)` -> `[1, 2, ..., 12]`. */
function range1(limit: number, step: number): number[] {
  return range(limit, step).map((value) => value + 1);
}

/** Months. Values are 1-12, matching `input_datetime`'s `month` attribute. */
export function monthSpec(language: string, step: number): WheelSpec {
  const values = range1(12, step);
  const formatter = new Intl.DateTimeFormat(language, { month: 'long' });

  return {
    values,
    items: values.map((month) => formatter.format(new Date(2000, month - 1, 1))),
    loop: true,
  };
}

/** Years centred on `referenceYear`. Bounded rather than looping. */
export function yearSpec(referenceYear: number, yearRange: number = DEFAULT_YEAR_RANGE): WheelSpec {
  const values = Array.from({ length: yearRange * 2 + 1 }, (_, i) => referenceYear - yearRange + i);

  return { values, items: values.map(String), loop: false };
}

/** Days of `month`/`year`. Loops, and shrinks to the real day count for that month. */
export function daySpec(step: number, year: number, month: number): WheelSpec {
  const values = range1(daysInMonth(year, month), step);

  return { values, items: values.map(pad2), loop: true };
}

/**
 * A single merged date column: relative labels for the days immediately
 * around today, weekday + month + day for everything else. Never shows a
 * year, matching the classic iOS "compact" date+time picker.
 */
export interface CompactDateSpec {
  items: string[];
  /** Parallel to `items` — the calendar date each row represents. */
  dates: DateValue[];
  loop: false;
}

export function compactDateSpec(
  language: string,
  rangeDays: number = COMPACT_DATE_RANGE_DAYS,
  now: Date = new Date()
): CompactDateSpec {
  const today: DateValue = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  const relativeFormatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const weekdayFormatter = new Intl.DateTimeFormat(language, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const dates: DateValue[] = [];
  const items: string[] = [];

  for (let offset = -rangeDays; offset <= rangeDays; offset++) {
    const date = new Date(today.year, today.month - 1, today.day + offset);
    const value: DateValue = { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };

    dates.push(value);
    items.push(
      offset >= -1 && offset <= 1
        ? relativeFormatter.format(offset, 'day')
        : weekdayFormatter.format(date)
    );
  }

  return { items, dates, loop: false };
}

/** Index of the calendar date in `dates` closest to `value`. */
export function nearestDateIndex(dates: DateValue[], value: DateValue): number {
  return nearestBy(dates, value, dayDistance);
}

/** Rendering order of the date columns, month slotted in around a base Day, Year order. */
export function dateColumnOrder(position: MonthPosition): Array<'day' | 'month' | 'year'> {
  switch (position) {
    case MonthPosition.LEFT:
      return ['month', 'day', 'year'];
    case MonthPosition.RIGHT:
      return ['day', 'year', 'month'];
    case MonthPosition.MIDDLE:
    default:
      return ['day', 'month', 'year'];
  }
}
