import { daysInMonth, isSameDate, serializeDate, dayDistance } from '../../src/models/date';

describe('date', () => {
  describe('daysInMonth', () => {
    it('handles 31/30/28-day months', () => {
      expect(daysInMonth(2024, 1)).toBe(31);
      expect(daysInMonth(2024, 4)).toBe(30);
      expect(daysInMonth(2023, 2)).toBe(28);
    });

    it('handles leap years', () => {
      expect(daysInMonth(2024, 2)).toBe(29);
      expect(daysInMonth(2000, 2)).toBe(29); // divisible by 400
      expect(daysInMonth(1900, 2)).toBe(28); // divisible by 100, not 400
    });
  });

  describe('serializeDate', () => {
    it('zero-pads month and day', () => {
      expect(serializeDate({ year: 2026, month: 1, day: 5 })).toBe('2026-01-05');
    });

    it('leaves two-digit units alone', () => {
      expect(serializeDate({ year: 2026, month: 12, day: 31 })).toBe('2026-12-31');
    });
  });

  describe('isSameDate', () => {
    it('compares year, month and day', () => {
      expect(isSameDate({ year: 2026, month: 1, day: 5 }, { year: 2026, month: 1, day: 5 })).toBe(
        true
      );
      expect(isSameDate({ year: 2026, month: 1, day: 5 }, { year: 2026, month: 1, day: 6 })).toBe(
        false
      );
    });
  });

  describe('dayDistance', () => {
    it('is zero for the same date', () => {
      expect(dayDistance({ year: 2026, month: 8, day: 10 }, { year: 2026, month: 8, day: 10 })).toBe(
        0
      );
    });

    it('counts days across a month boundary', () => {
      expect(dayDistance({ year: 2026, month: 8, day: 30 }, { year: 2026, month: 9, day: 2 })).toBe(
        3
      );
    });

    it('is symmetric', () => {
      const a = { year: 2026, month: 1, day: 1 };
      const b = { year: 2026, month: 3, day: 1 };

      expect(dayDistance(a, b)).toBe(dayDistance(b, a));
    });
  });
});
