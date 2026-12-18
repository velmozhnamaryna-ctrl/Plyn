import type { MedicalProfile } from '@/types/profile';

const filled = (values: unknown[]) => values.filter((v) => v !== undefined && v !== '').length;

/** Number of answered fields per profile section, for the overview list. */
export function profileSectionCounts(profile: MedicalProfile) {
  const { personal, history, context } = profile;
  const { composition } = history;
  return {
    personal: filled([personal.name, personal.age, personal.heightCm, personal.weightKg]),
    history: filled([
      history.firstEpisodeYear,
      history.recurrence,
      history.currentStatus,
      composition.types.length > 0 || composition.unknown ? true : undefined,
      composition.confirmation,
      composition.source,
      composition.determinedOn,
    ]),
    context: filled([context.comorbidities, context.restrictions, context.doctorRecommendations, context.fluidTargetMl]),
  };
}
