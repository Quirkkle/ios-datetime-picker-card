import { serializeTime } from '../../src/models/time';

describe('time', () => {
  describe('serializeTime', () => {
    it('zero-pads hour, minute and second', () => {
      expect(serializeTime({ hour: 1, minute: 2, second: 3 })).toBe('01:02:03');
    });

    it('leaves two-digit units alone', () => {
      expect(serializeTime({ hour: 23, minute: 59, second: 59 })).toBe('23:59:59');
    });

    it('handles midnight', () => {
      expect(serializeTime({ hour: 0, minute: 0, second: 0 })).toBe('00:00:00');
    });
  });
});
