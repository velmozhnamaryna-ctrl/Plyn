import { buildDiary, validateSymptomEntry } from '../symptoms';
import { parseLabValue, seriesByUnit, unitKey, validateIndicator, validateLabResult } from '../labs';
import { BLADDER_POINT, MAP_WIDTH, URETHRA_POINT, buildMarkers, isOnViewerLeft, placeLocation } from '../stoneMap';
import {
  latestMeasurement,
  linkCandidates,
  normalizeLocation,
  parseDimensions,
  parseMillimetres,
  validateMeasurement,
  validateStone,
} from '../stones';
import { recentRecords, validateExamination } from '../healthRecords';
import type { WellbeingLog } from '@/types/care';
import type { LabResult, Stone, StoneMeasurement, SymptomEntry } from '@/types/health';

const stone = (id: number, over: Partial<Stone> = {}): Stone => ({
  id,
  location: {},
  composition: { types: [], unknown: false },
  status: 'detected',
  updatedAt: id,
  ...over,
});

describe('stone input', () => {
  it('parses sizes in millimetres and rejects ambiguous text', () => {
    expect(parseMillimetres('6')).toBe(6);
    expect(parseMillimetres('6,5')).toBe(6.5);
    expect(parseMillimetres(' 12.25 ')).toBe(12.25);
    for (const bad of ['<5', '6 мм', '0', '-3', '151', 'abc', '6,5,1']) expect(parseMillimetres(bad)).toBeNull();
    expect(parseDimensions(['6', '', '4'])).toEqual({ value: [6, 4] });
    expect(parseDimensions(['', ''])).toEqual({ error: 'dimension-required' });
    expect(parseDimensions(['6', 'x'])).toEqual({ error: 'bad-dimension' });
  });

  it('drops location details that do not apply to the site', () => {
    expect(normalizeLocation({ site: 'bladder', side: 'left', zone: 'upper' })).toEqual({ site: 'bladder' });
    expect(normalizeLocation({ site: 'kidney', side: 'right', zone: 'upper' })).toEqual({ site: 'kidney', side: 'right' });
    expect(normalizeLocation({ site: 'ureter', side: 'left', zone: 'upper' })).toEqual({ site: 'ureter', side: 'left', zone: 'upper' });
    expect(normalizeLocation({ side: 'left' })).toEqual({ side: 'left', site: undefined });
  });

  it('validates dates and composition', () => {
    const base = { location: {}, composition: { types: [], unknown: false }, status: 'unknown' as const };
    expect(validateStone(base, '2026-03-10')).toEqual([]);
    expect(validateStone({ ...base, detectedOn: '2026-04-01' }, '2026-03-10')).toEqual(['future-detected-date']);
    expect(validateStone({ ...base, detectedOn: '31.02.2026' }, '2026-03-10')).toEqual(['bad-detected-date']);
    expect(validateStone({ ...base, composition: { types: ['urate'], unknown: true } }, '2026-03-10')).toEqual(['composition-conflict']);
  });

  it('requires an explicit link certainty together with the stone', () => {
    const m = { date: '2026-03-01', dimensionsMm: [5], location: {} };
    expect(validateMeasurement(m, '2026-03-10')).toEqual([]);
    expect(validateMeasurement({ ...m, stoneId: 1 }, '2026-03-10')).toEqual(['certainty-without-stone']);
    expect(validateMeasurement({ ...m, dimensionsMm: [] }, '2026-03-10')).toEqual(['no-dimensions']);
    expect(validateMeasurement({ ...m, date: '2026-04-01' }, '2026-03-10')).toEqual(['future-date']);
  });

  it('shows the last entered measurement without comparing sizes', () => {
    const list: StoneMeasurement[] = [
      { id: 1, date: '2026-01-01', dimensionsMm: [4], location: {}, stoneId: 7, linkCertainty: 'confirmed' },
      { id: 2, date: '2026-05-01', dimensionsMm: [9], location: {}, stoneId: 7, linkCertainty: 'probable' },
      { id: 3, date: '2026-06-01', dimensionsMm: [2], location: {} },
    ];
    expect(latestMeasurement(7, list)?.id).toBe(2);
    expect(latestMeasurement(8, list)).toBeUndefined();
  });

  it('only orders link candidates, never picks one', () => {
    const stones = [stone(1, { location: { side: 'right', site: 'kidney' } }), stone(2, { location: { side: 'left', site: 'kidney' } })];
    expect(linkCandidates({ location: { side: 'left', site: 'kidney' } }, stones).map((s) => s.id)).toEqual([2, 1]);
    expect(linkCandidates({ location: {} }, stones)).toHaveLength(2);
  });
});

describe('schematic map', () => {
  it('draws the patient’s right side on the viewer’s left (front view)', () => {
    const right = placeLocation({ side: 'right', site: 'kidney', zone: 'upper-calyx' });
    const left = placeLocation({ side: 'left', site: 'kidney', zone: 'upper-calyx' });
    if (right.kind !== 'placed' || left.kind !== 'placed') throw new Error('expected placed');
    expect(right.organ).toBe('right-kidney');
    expect(isOnViewerLeft(right.point)).toBe(true);
    expect(isOnViewerLeft(left.point)).toBe(false);
    expect(left.point.x).toBe(MAP_WIDTH - right.point.x);
  });

  it('keeps anatomical order from top to bottom', () => {
    const y = (loc: Parameters<typeof placeLocation>[0]) => {
      const p = placeLocation(loc);
      if (p.kind !== 'placed') throw new Error('expected placed');
      return p.point.y;
    };
    const kidneyUpper = y({ side: 'left', site: 'kidney', zone: 'upper-calyx' });
    const kidneyLower = y({ side: 'left', site: 'kidney', zone: 'lower-calyx' });
    const ureterUpper = y({ side: 'left', site: 'ureter', zone: 'upper' });
    const ureterLower = y({ side: 'left', site: 'ureter', zone: 'lower' });
    const uvj = y({ side: 'left', site: 'ureter', zone: 'ureterovesical-junction' });
    expect(kidneyUpper).toBeLessThan(kidneyLower);
    expect(kidneyLower).toBeLessThan(ureterUpper);
    expect(ureterUpper).toBeLessThan(ureterLower);
    expect(ureterLower).toBeLessThan(uvj);
    expect(uvj).toBeLessThan(BLADDER_POINT.y);
    expect(BLADDER_POINT.y).toBeLessThan(URETHRA_POINT.y);
  });

  it('is only as precise as the record', () => {
    expect(placeLocation({ side: 'left', site: 'kidney' })).toMatchObject({ kind: 'placed', precision: 'organ' });
    expect(placeLocation({ side: 'left', site: 'kidney', zone: 'upper' })).toMatchObject({ precision: 'organ' });
    expect(placeLocation({ site: 'kidney' })).toEqual({ kind: 'unplaced', reason: 'no-side' });
    expect(placeLocation({ side: 'left' })).toEqual({ kind: 'unplaced', reason: 'no-site' });
    expect(placeLocation({ site: 'other' })).toEqual({ kind: 'unplaced', reason: 'other-site' });
    expect(placeLocation({ site: 'bladder', side: 'left' })).toMatchObject({ organ: 'bladder', point: BLADDER_POINT });
  });

  it('numbers markers and spreads the ones sharing a point', () => {
    const loc = { side: 'left' as const, site: 'kidney' as const, zone: 'pelvis' as const };
    const markers = buildMarkers([stone(1, { location: loc }), stone(2, { location: loc }), stone(3, { location: {} })]);
    expect(markers.map((m) => m.number)).toEqual([1, 2, 3]);
    expect(markers[0]?.point).not.toEqual(markers[1]?.point);
    expect(markers[2]?.point).toBeUndefined();
  });
});

describe('laboratory values', () => {
  it('keeps the raw value and extracts only plain numbers', () => {
    expect(parseLabValue('5,4')).toEqual({ raw: '5,4', number: 5.4 });
    expect(parseLabValue(' 120 ')).toEqual({ raw: '120', number: 120 });
    for (const text of ['<5', '>100', '5–7', 'сліди', 'негативно', '1+']) expect(parseLabValue(text)).toEqual({ raw: text });
    expect(parseLabValue('')).toBeNull();
  });

  it('never merges different units into one series', () => {
    const r = (id: number, date: string, raw: string, unit?: string): LabResult => ({
      id,
      indicatorId: 1,
      date,
      value: parseLabValue(raw) ?? { raw },
      unit,
    });
    const series = seriesByUnit([
      r(1, '2026-01-01', '300', 'мкмоль/л'),
      r(2, '2026-02-01', '5', 'мг/дл'),
      r(3, '2026-03-01', '320', ' МКМОЛЬ/Л '),
      r(4, '2026-04-01', '<5', 'мг/дл'),
      r(5, '2026-05-01', '7'),
      r(6, '2026-06-01', '0.3', 'ммоль/л'),
    ]);
    expect(series.map((s) => [s.unit, s.points.map((p) => p.value)])).toEqual([
      ['мкмоль/л', [300, 320]],
      ['мг/дл', [5]],
      ['', [7]],
      ['ммоль/л', [0.3]],
    ]);
    expect(unitKey('mmol/L')).not.toBe(unitKey('ммоль/л'));
  });

  it('validates results and indicators', () => {
    expect(validateLabResult({ date: '2026-03-01', valueText: '5' }, '2026-03-10')).toEqual([]);
    expect(validateLabResult({ date: '2026-04-01', valueText: '' }, '2026-03-10')).toEqual(['future-date', 'value-required']);
    const existing = [{ id: 1, name: 'Кальцій', category: 'blood' as const, specimen: 'blood' as const }];
    expect(validateIndicator({ name: ' кальцій ', category: 'blood', specimen: 'blood' }, existing)).toEqual(['duplicate']);
    expect(validateIndicator({ name: 'Кальцій', category: 'urine-24h', specimen: 'urine-24h' }, existing)).toEqual([]);
    expect(validateIndicator({ name: ' ', category: 'other' }, existing)).toEqual(['name-required']);
  });
});

describe('symptom diary', () => {
  const entry = (id: number, date: string, time: string): SymptomEntry => ({
    id,
    date,
    time,
    loggedAt: id,
    utcOffsetMin: 0,
    locations: [],
    symptoms: [],
  });
  const wb = (id: number, date: string, time: string, symptomEntryId?: number): WellbeingLog => ({
    id,
    date,
    time,
    loggedAt: id,
    level: 'okay',
    source: symptomEntryId ? 'diary' : 'quick',
    symptomEntryId,
  });

  it('merges diary and quick wellbeing marks without duplicates, newest first', () => {
    const items = buildDiary(
      [entry(1, '2026-03-01', '10:00'), entry(2, '2026-03-02', '09:00')],
      [wb(10, '2026-03-01', '10:00', 1), wb(11, '2026-03-01', '20:00'), wb(12, '2026-03-03', '08:00')],
    );
    expect(items.map((i) => i.key)).toEqual(['w12', 's2', 'w11', 's1']);
    const first = items.find((i) => i.key === 's1');
    expect(first?.kind === 'symptom' && first.wellbeing?.id).toBe(10);
  });

  it('validates time and pain range', () => {
    const base = { date: '2026-03-01', time: '10:00', locations: [], symptoms: [] };
    const now = { date: '2026-03-01', time: '12:00' };
    expect(validateSymptomEntry(base, now)).toEqual([]);
    expect(validateSymptomEntry({ ...base, pain: 0 }, now)).toEqual([]);
    expect(validateSymptomEntry({ ...base, pain: 11 }, now)).toEqual(['bad-pain']);
    expect(validateSymptomEntry({ ...base, time: '13:00' }, now)).toEqual(['future']);
  });
});

describe('records overview', () => {
  it('shows one newest record per section', () => {
    const list = recentRecords({
      stones: [stone(1, { detectedOn: '2026-01-01' })],
      examinations: [
        { id: 1, kind: 'ultrasound', date: '2026-02-01', stoneIds: [] },
        { id: 2, kind: 'ct', date: '2026-03-01', stoneIds: [] },
      ],
      labResults: [],
      symptoms: [],
      procedures: [],
    });
    expect(list.map((r) => r.kind)).toEqual(['examination', 'stone']);
    expect(list[0]?.kind === 'examination' && list[0].examination.id).toBe(2);
    expect(validateExamination({ kind: 'other', date: '2026-04-01', stoneIds: [] }, '2026-03-10')).toEqual(['future-date']);
  });
});
