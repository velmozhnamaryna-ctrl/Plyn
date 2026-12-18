import { formatNumber, toInputValue } from '../format';
import { nextStep, previousStep, stepNumber } from '../onboarding';
import {
  estimatedBirthYear,
  LIMITS,
  normalizeText,
  parseOptionalMonthYear,
  parseOptionalNumber,
  parseOptionalYear,
} from '../validation';

const now = new Date(2026, 11, 17);

describe('parseOptionalNumber', () => {
  it('treats empty input as not specified', () => {
    expect(parseOptionalNumber('  ', LIMITS.heightCm)).toEqual({ ok: true, value: undefined });
  });
  it('accepts decimal comma and dot', () => {
    expect(parseOptionalNumber('61,5', LIMITS.weightKg)).toEqual({ ok: true, value: 61.5 });
    expect(parseOptionalNumber('61.5', LIMITS.weightKg)).toEqual({ ok: true, value: 61.5 });
  });
  it('rejects garbage, fractions where integers are needed and typos', () => {
    expect(parseOptionalNumber('abc', LIMITS.heightCm)).toEqual({ ok: false, error: 'not-a-number' });
    expect(parseOptionalNumber('-5', LIMITS.heightCm)).toEqual({ ok: false, error: 'not-a-number' });
    expect(parseOptionalNumber('2,5', { ...LIMITS.age, integer: true })).toEqual({ ok: false, error: 'not-an-integer' });
    expect(parseOptionalNumber('1700', LIMITS.heightCm)).toEqual({ ok: false, error: 'out-of-range' });
  });
});

describe('years and dates', () => {
  it('validates years', () => {
    expect(parseOptionalYear('2019', { now })).toEqual({ ok: true, value: 2019 });
    expect(parseOptionalYear('2030', { now })).toEqual({ ok: false, error: 'future' });
    expect(parseOptionalYear('1800', { now })).toEqual({ ok: false, error: 'out-of-range' });
    expect(parseOptionalYear('1990', { now, notBefore: 1995 })).toEqual({ ok: false, error: 'before-birth' });
  });
  it('validates РРРР and ММ.РРРР', () => {
    expect(parseOptionalMonthYear('2024', now)).toEqual({ ok: true, value: '2024' });
    expect(parseOptionalMonthYear('3.2024', now)).toEqual({ ok: true, value: '03.2024' });
    expect(parseOptionalMonthYear('03/2024', now)).toEqual({ ok: true, value: '03.2024' });
    expect(parseOptionalMonthYear('13.2024', now)).toEqual({ ok: false, error: 'bad-date-format' });
    expect(parseOptionalMonthYear('12.2026', now)).toEqual({ ok: true, value: '12.2026' });
    expect(parseOptionalMonthYear('01.2027', now)).toEqual({ ok: false, error: 'future' });
    expect(parseOptionalMonthYear('березень', now)).toEqual({ ok: false, error: 'bad-date-format' });
  });
  it('estimates the birth year from age', () => {
    expect(estimatedBirthYear({ kind: 'birthYear', value: 1990 }, now)).toBe(1990);
    expect(estimatedBirthYear({ kind: 'age', value: 30 }, now)).toBe(1995);
    expect(estimatedBirthYear(undefined, now)).toBeUndefined();
  });
});

describe('text and numbers', () => {
  it('normalizes text', () => {
    expect(normalizeText('  ')).toBeUndefined();
    expect(normalizeText(' так ')).toBe('так');
    expect(normalizeText('abcdef', 3)).toBe('abc');
  });
  it('formats numbers Ukrainian style', () => {
    expect(formatNumber(2500)).toBe('2\u202F500');
    expect(formatNumber(61.5)).toBe('61,5');
    expect(toInputValue(61.5)).toBe('61,5');
    expect(toInputValue(undefined)).toBe('');
  });
});

describe('onboarding steps', () => {
  it('has six steps in order', () => {
    expect(stepNumber('welcome')).toBe(1);
    expect(stepNumber('done')).toBe(6);
    expect(nextStep('reason')).toBe('composition');
    expect(previousStep('composition')).toBe('reason');
    expect(previousStep('welcome')).toBeUndefined();
    expect(nextStep('done')).toBeUndefined();
  });
});
