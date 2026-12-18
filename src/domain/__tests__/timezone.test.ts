/**
 * @jest-environment node
 *
 * Time zone and DST behaviour. Jest cannot switch the zone of its own
 * process, so each check runs `localDate.ts` in a child Node process with
 * the given TZ.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const moduleUrl = pathToFileURL(join(__dirname, '..', 'localDate.ts')).href;

function inZone(tz: string, expression: string): unknown {
  const code = `import * as d from ${JSON.stringify(moduleUrl)}; process.stdout.write(JSON.stringify(${expression}));`;
  const output = execFileSync(
    process.execPath,
    ['--no-warnings', '--experimental-strip-types', '--input-type=module', '-e', code],
    { env: { ...process.env, TZ: tz }, encoding: 'utf8' },
  );
  return JSON.parse(output);
}

describe('time zones and DST', () => {
  it('assigns an instant to the wall-clock date of the current zone', () => {
    const instant = Date.UTC(2026, 11, 17, 22, 30);
    expect(inZone('Europe/Kyiv', `[d.toLocalDate(new Date(${instant})), d.toLocalTime(new Date(${instant}))]`)).toEqual([
      '2026-12-18',
      '00:30',
    ]);
    expect(inZone('Europe/London', `d.toLocalDate(new Date(${instant}))`)).toBe('2026-12-17');
    expect(inZone('America/New_York', `d.toLocalTime(new Date(${instant}))`)).toBe('17:30');
  });

  it('handles the spring-forward day (23 hours) in Kyiv', () => {
    expect(
      inZone(
        'Europe/Kyiv',
        `[
          d.utcOffsetMinutes(d.toInstant('2026-03-28', '12:00')),
          d.utcOffsetMinutes(d.toInstant('2026-03-30', '12:00')),
          d.toLocalTime(d.toInstant('2026-03-29', '03:30')),
          d.toLocalDate(d.toInstant('2026-03-29', '03:30')),
          (d.toInstant('2026-03-30').getTime() - d.toInstant('2026-03-29').getTime()) / 3600000,
          d.dateRange('2026-03-28', '2026-03-30').length,
          d.addDays('2026-03-29', 1)
        ]`,
      ),
    ).toEqual([120, 180, '04:30', '2026-03-29', 23, 3, '2026-03-30']);
  });

  it('handles the fall-back day (25 hours) in Kyiv', () => {
    expect(
      inZone(
        'Europe/Kyiv',
        `[
          (d.toInstant('2026-10-26').getTime() - d.toInstant('2026-10-25').getTime()) / 3600000,
          d.toLocalDate(new Date(d.toInstant('2026-10-25').getTime() + 24.5 * 3600000)),
          d.toLocalTime(new Date(d.toInstant('2026-10-25').getTime() + 24.5 * 3600000)),
          d.addDays('2026-10-25', 1)
        ]`,
      ),
    ).toEqual([25, '2026-10-25', '23:30', '2026-10-26']);
  });

  it('day math does not depend on the zone', () => {
    for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/Kyiv', 'America/Sao_Paulo']) {
      expect(inZone(tz, `[d.addDays('2026-12-31', 1), d.weekdayOf('2026-12-17'), d.daysBetween('2026-03-01', '2026-11-01')]`)).toEqual([
        '2027-01-01',
        4,
        245,
      ]);
    }
  });
});
