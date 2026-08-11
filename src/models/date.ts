/** A calendar date. `month` is 1-12, matching `input_datetime`'s `month` attribute. */
export interface DateValue {
  year: number;
  month: number;
  day: number;
}

/** Day 0 of the following month is the last day of this one. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/**
 * The `input_datetime.set_datetime` `date` payload, always zero-padded
 * `YYYY-MM-DD`.
 */
export function serializeDate({ year, month, day }: DateValue): string {
  return [String(year).padStart(4, '0'), pad2(month), pad2(day)].join('-');
}

export function isSameDate(a: DateValue, b: DateValue): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** Days between two dates, ignoring time-of-day and calendar irregularities. */
export function dayDistance(a: DateValue, b: DateValue): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const aTime = new Date(a.year, a.month - 1, a.day).getTime();
  const bTime = new Date(b.year, b.month - 1, b.day).getTime();

  return Math.round(Math.abs(aTime - bTime) / msPerDay);
}
