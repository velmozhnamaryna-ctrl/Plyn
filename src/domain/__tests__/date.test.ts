import { capitalize, formatLongDate } from '../date';

describe('formatLongDate', () => {
  it('formats weekday, day and genitive month in Ukrainian', () => {
    expect(formatLongDate(new Date(2026, 11, 17))).toBe('четвер, 17 грудня');
    expect(formatLongDate(new Date(2026, 0, 4))).toBe('неділя, 4 січня');
    expect(formatLongDate(new Date(2026, 4, 1))).toBe('п’ятниця, 1 травня');
  });

  it('capitalizes the first letter', () => {
    expect(capitalize('четвер, 17 грудня')).toBe('Четвер, 17 грудня');
    expect(capitalize('')).toBe('');
  });
});
