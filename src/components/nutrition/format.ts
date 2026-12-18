import { hasData } from '@/domain/foodSearch';
import { roundCalculated } from '@/domain/foodPortion';
import { uk } from '@/i18n/uk';
import { INDICATORS, type Food, type FoodSource, type NutrientObservation } from '@/types/food';

const n = uk.nutrition;

/** A number as the source gave it, with a decimal comma (no rounding, no added digits). */
export const reportedNumber = (value: number) => String(value).replace('.', ',');

/** A calculated number, rounded so it does not look more precise than it is. */
export const calculatedNumber = (value: number) => reportedNumber(roundCalculated(value));

/** «8 мг на 100 г», «не виявлено», «приблизно 5 мг на 100 г». */
export function observationValueText(o: NutrientObservation): string {
  const unit = n.units[o.unit];
  const basis = n.bases[o.basis];
  switch (o.qualifier) {
    case 'not_detected':
      return n.qualifiers.notDetected;
    case 'below_limit':
      return n.qualifiers.belowLimit;
    case 'approximate':
      return o.value === null ? n.qualifiers.approximate : `${n.qualifiers.approximate} ${reportedNumber(o.value)} ${unit} ${basis}`;
    case 'reported':
      return o.value === null ? n.food.noData : `${reportedNumber(o.value)} ${unit} ${basis}`;
  }
}

export const reviewText = (status: string) => n.reviewStatuses[status] ?? n.reviewOther;

/** Short name of a source: «Salgado, 2023» for citations, the name otherwise. */
export function sourceLabel(source: FoodSource | undefined, fallbackId: string): string {
  if (!source) return fallbackId;
  const citation = /^([^\s,]+)[^(]*\((\d{4})\)/.exec(source.name);
  return citation ? `${citation[1]}, ${citation[2]}` : source.name;
}

/** «Є дані: Кальцій, Натрій» or «немає даних». */
export function dataSummary(food: Food): string {
  const present = INDICATORS.filter((i) => hasData(food, i)).map((i) => n.indicators[i]);
  return present.length > 0 ? n.catalog.hasData(present.join(', ')) : n.catalog.noDataShort;
}

export const foodSubtitle = (food: Food) => `${n.categories[food.category]} · ${n.preparations[food.preparation]}`;
