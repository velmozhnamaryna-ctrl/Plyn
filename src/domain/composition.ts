import type { StoneComposition, StoneType } from '@/types/profile';

/** Toggles one stone type. Choosing any type clears "Не знаю". */
export function toggleStoneType(composition: StoneComposition, type: StoneType): StoneComposition {
  const has = composition.types.includes(type);
  const types = has ? composition.types.filter((t) => t !== type) : [...composition.types, type];
  return {
    ...composition,
    types,
    unknown: false,
    // Confirmation describes the chosen types; drop it when none are left.
    confirmation: types.length === 0 ? undefined : composition.confirmation,
  };
}

/** "Не знаю" is mutually exclusive: it clears every chosen type. */
export function toggleUnknownComposition(composition: StoneComposition): StoneComposition {
  if (composition.unknown) return { ...composition, unknown: false };
  return { ...composition, types: [], unknown: true, confirmation: undefined };
}

export function hasCompositionAnswer(composition: StoneComposition): boolean {
  return composition.unknown || composition.types.length > 0;
}
