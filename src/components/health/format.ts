import { formatUserDate } from '@/domain/localDate';
import { formatNumber } from '@/domain/format';
import { uk } from '@/i18n/uk';
import type { LabResult, SymptomEntry, Stone, StoneLocation, StoneMeasurement } from '@/types/health';

const h = uk.myHealth;

/** «12.03.2026» or «не вказано». */
export const dateText = (date: string | undefined) => (date ? formatUserDate(date) : h.notSpecified);

/**
 * Title of a stone: the user's name for it or «Камінь N» by its id. Ids are
 * never reused (AUTOINCREMENT), so a title stays the same after other stones
 * are deleted and old notes keep pointing to the right stone.
 */
export function stoneTitle(stone: Stone, _stones?: readonly Stone[]): string {
  return stone.label ?? h.stones.numbered(stone.id);
}

/** «Ліва нирка, нижня група чашечок» — only what was entered. */
export function locationText(location: StoneLocation): string {
  const parts: string[] = [];
  if (location.site) {
    const site = location.site === 'other' ? h.sites.other : h.sitesLower[location.site];
    const sided = location.site === 'kidney' || location.site === 'ureter' ? location.site : undefined;
    parts.push(location.side && sided ? `${h.sideOf[sided][location.side]} ${site}` : site);
  } else if (location.side) {
    parts.push(h.sideLong[location.side]);
  }
  if (location.zone) parts.push(h.zones[location.zone].toLowerCase());
  if (location.note) parts.push(location.note);
  if (parts.length === 0) return h.notSpecified;
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** «6 × 4,5 мм» as entered, never rounded or compared. */
export const dimensionsText = (dims: readonly number[]) => h.stones.measurement.sizes(dims.map(formatNumber).join(' × '));

export function measurementText(m: StoneMeasurement): string {
  const method = m.method ? `, ${h.methods[m.method]}` : '';
  return `${dimensionsText(m.dimensionsMm)} · ${formatUserDate(m.date)}${method}`;
}

export const labValueText = (r: LabResult) => h.labs.resultRow(r.value.raw, r.unit ?? '');

export const painText = (entry: SymptomEntry) =>
  entry.pain === undefined ? h.symptoms.painNotSpecified : entry.pain === 0 ? h.symptoms.painNone : h.symptoms.pain(entry.pain);
