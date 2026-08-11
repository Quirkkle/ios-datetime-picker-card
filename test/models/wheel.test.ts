import {
  compactDateSpec,
  dateColumnOrder,
  daySpec,
  hourSpec,
  isPmHour,
  MERIDIEM_SPEC,
  minuteSpec,
  monthSpec,
  nearestDateIndex,
  nearestIndex,
  pad2,
  to24Hour,
  yearSpec,
} from '../../src/models/wheel';
import { MonthPosition } from '../../src/types';

describe('wheel', () => {
  describe('pad2', () => {
    it('pads single digits', () => {
      expect(pad2(0)).toBe('00');
      expect(pad2(9)).toBe('09');
      expect(pad2(10)).toBe('10');
      expect(pad2(59)).toBe('59');
    });
  });

  describe('hourSpec', () => {
    it('lists 24 hours in 24h mode', () => {
      const spec = hourSpec(24, 1);

      expect(spec.items).toHaveLength(24);
      expect(spec.items[0]).toBe('00');
      expect(spec.items[9]).toBe('09');
      expect(spec.items[23]).toBe('23');
      expect(spec.values[23]).toBe(23);
      expect(spec.loop).toBe(true);
    });

    it('lists the low 12 hours on a 12h clock face', () => {
      const spec = hourSpec(12, 1);

      expect(spec.items).toHaveLength(12);
      // Midnight/noon display as 12, not 00.
      expect(spec.items[0]).toBe('12');
      expect(spec.items[1]).toBe('01');
      expect(spec.items[11]).toBe('11');
      expect(spec.values).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    });

    it('honours the step', () => {
      expect(hourSpec(24, 2).items).toHaveLength(12);
      expect(hourSpec(24, 2).values).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]);
    });

    it('treats a missing or zero step as 1', () => {
      expect(hourSpec(24, 0).items).toHaveLength(24);
    });
  });

  describe('minuteSpec', () => {
    it('lists every minute at step 1', () => {
      const spec = minuteSpec(1);

      expect(spec.items).toHaveLength(60);
      expect(spec.items[0]).toBe('00');
      expect(spec.items[59]).toBe('59');
    });

    it('lists 12 rows at step 5', () => {
      const spec = minuteSpec(5);

      expect(spec.items).toEqual(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55']);
    });
  });

  describe('nearestIndex', () => {
    const step5 = minuteSpec(5).values;

    it('finds an exact value', () => {
      expect(nearestIndex(step5, 30)).toBe(6);
    });

    it('rounds an off-grid value to the closest row', () => {
      expect(nearestIndex(step5, 3)).toBe(1); // 05
      expect(nearestIndex(step5, 2)).toBe(0); // 00
      expect(nearestIndex(step5, 58)).toBe(11); // 55, not a wrap to 00
    });

    it('is safe on an empty column', () => {
      expect(nearestIndex([], 10)).toBe(0);
    });
  });

  describe('meridiem', () => {
    it('is a bounded two-row column', () => {
      expect(MERIDIEM_SPEC.items).toEqual(['AM', 'PM']);
      expect(MERIDIEM_SPEC.loop).toBe(false);
    });

    it('splits the day at noon', () => {
      expect(isPmHour(0)).toBe(false);
      expect(isPmHour(11)).toBe(false);
      expect(isPmHour(12)).toBe(true);
      expect(isPmHour(23)).toBe(true);
    });

    it('recombines a clock-face hour with a period', () => {
      expect(to24Hour(0, false)).toBe(0); // 12 AM
      expect(to24Hour(0, true)).toBe(12); // 12 PM
      expect(to24Hour(1, false)).toBe(1);
      expect(to24Hour(11, true)).toBe(23);
    });

    it('round-trips every hour of the day', () => {
      for (let hour = 0; hour < 24; hour++) {
        expect(to24Hour(hour % 12, isPmHour(hour))).toBe(hour);
      }
    });
  });

  describe('monthSpec', () => {
    it('lists 12 localized month names', () => {
      const spec = monthSpec('en', 1);

      expect(spec.values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(spec.items[0]).toBe('January');
      expect(spec.items[11]).toBe('December');
      expect(spec.loop).toBe(true);
    });

    it('localizes into another language', () => {
      const spec = monthSpec('fr', 1);

      expect(spec.items[0]).toBe('janvier');
    });
  });

  describe('yearSpec', () => {
    it('is centred on the reference year and bounded', () => {
      const spec = yearSpec(2000, 5);

      expect(spec.values).toEqual([1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005]);
      expect(spec.items[0]).toBe('1995');
      expect(spec.loop).toBe(false);
    });
  });

  describe('daySpec', () => {
    it('lists every day of a 31-day month', () => {
      const spec = daySpec(1, 2024, 1); // January

      expect(spec.items).toHaveLength(31);
      expect(spec.items[0]).toBe('01');
      expect(spec.items[30]).toBe('31');
      expect(spec.loop).toBe(true);
    });

    it('shrinks to 28 days for February in a non-leap year', () => {
      expect(daySpec(1, 2023, 2).items).toHaveLength(28);
    });

    it('shows 29 days for February in a leap year', () => {
      expect(daySpec(1, 2024, 2).items).toHaveLength(29);
    });

    it('honours the step', () => {
      expect(daySpec(5, 2024, 1).values).toEqual([1, 6, 11, 16, 21, 26, 31]);
    });
  });

  describe('compactDateSpec', () => {
    const now = new Date(2026, 7, 10); // Mon Aug 10 2026

    it('labels today, yesterday and tomorrow relatively', () => {
      const spec = compactDateSpec('en', 3, now);
      const todayIndex = spec.dates.findIndex(
        (d) => d.year === 2026 && d.month === 8 && d.day === 10
      );

      expect(spec.items[todayIndex]).toBe('today');
      expect(spec.items[todayIndex - 1]).toBe('yesterday');
      expect(spec.items[todayIndex + 1]).toBe('tomorrow');
      expect(spec.loop).toBe(false);
    });

    it('formats farther-out dates as weekday + month + day', () => {
      const spec = compactDateSpec('en', 3, now);

      expect(spec.items[0]).toBe('Fri, Aug 7');
    });

    it('spans rangeDays on either side of now', () => {
      const spec = compactDateSpec('en', 3, now);

      expect(spec.dates).toHaveLength(7);
      expect(spec.dates[0]).toEqual({ year: 2026, month: 8, day: 7 });
      expect(spec.dates[6]).toEqual({ year: 2026, month: 8, day: 13 });
    });
  });

  describe('nearestDateIndex', () => {
    const dates = compactDateSpec('en', 3, new Date(2026, 7, 10)).dates;

    it('finds an exact date', () => {
      expect(nearestDateIndex(dates, { year: 2026, month: 8, day: 10 })).toBe(3);
    });

    it('is safe on an empty list', () => {
      expect(nearestDateIndex([], { year: 2026, month: 8, day: 10 })).toBe(0);
    });
  });

  describe('dateColumnOrder', () => {
    it('inserts month between day and year by default (middle)', () => {
      expect(dateColumnOrder(MonthPosition.MIDDLE)).toEqual(['day', 'month', 'year']);
    });

    it('puts month first (left)', () => {
      expect(dateColumnOrder(MonthPosition.LEFT)).toEqual(['month', 'day', 'year']);
    });

    it('puts month last (right)', () => {
      expect(dateColumnOrder(MonthPosition.RIGHT)).toEqual(['day', 'year', 'month']);
    });
  });
});
