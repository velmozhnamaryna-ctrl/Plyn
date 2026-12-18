/**
 * Personalization service.
 *
 * It decides which content and features are RELEVANT to the user, based only
 * on what the user told the app. It deliberately does not:
 *   - make or suggest diagnoses,
 *   - prescribe treatment, doses or fluid amounts,
 *   - estimate risk,
 *   - restrict or forbid foods.
 * Relevance only changes ordering and visibility; nothing is ever filtered out
 * of the content catalogue because of a medical answer.
 *
 * The doctor's individual recommendations entered by the user always come
 * first.
 */
import {
  defaultDashboardPreferences,
  HOME_CARD_IDS,
  type DashboardPreferences,
  type HomeCardId,
} from '@/types/care';
import { STONE_TYPES, type HelpGoal, type MedicalProfile, type StoneType } from '@/types/profile';

export type PersonalizationMode = 'general' | 'personalized';

/** Why something was considered relevant, from strongest to weakest. */
export type RelevanceBasis = 'doctor' | 'confirmed' | 'unconfirmed' | 'goal' | 'general';

export const BASIS_WEIGHT: Record<RelevanceBasis, number> = {
  doctor: 100,
  confirmed: 40,
  unconfirmed: 20,
  goal: 15,
  general: 1,
};

export type TopicId =
  | 'stones-basics'
  | `stone-${StoneType}`
  | 'stone-composition-analysis'
  | 'hydration'
  | 'nutrition'
  | 'records'
  | 'medications'
  | 'symptoms';

export interface StoneTypeInsight {
  type: StoneType;
  /** Confirmed by a laboratory stone analysis according to the user. */
  confirmed: boolean;
}

export interface HomeCardState {
  id: HomeCardId;
  basis: RelevanceBasis;
  /** Shown by default for this user. */
  relevant: boolean;
  /** The user's explicit choice, if any. */
  userChoice?: boolean;
  /** Shown on the home screen: the user's choice, or relevance by default. */
  visible: boolean;
  /** Always shown first (the doctor's recommendations). */
  pinned: boolean;
}

export interface Personalization {
  mode: PersonalizationMode;
  stoneTypes: StoneTypeInsight[];
  /** Composition is entered but not confirmed by a lab — show it as such. */
  hasUnconfirmedComposition: boolean;
  goals: HelpGoal[];
  hasDoctorRecommendations: boolean;
  /**
   * Every card in home screen order (the user's order if set, otherwise by
   * relevance), including hidden ones so settings can list them.
   */
  cards: HomeCardState[];
  /** The fluid tracker is shown and is the main element of the screen. */
  hydrationFeatured: boolean;
  topics: { topic: TopicId; basis: RelevanceBasis }[];
}

const GOAL_CARD: Record<HelpGoal, HomeCardId> = {
  hydration: 'hydration',
  nutrition: 'nutrition',
  records: 'appointments',
  medications: 'medications',
  symptoms: 'wellbeing',
  learning: 'learning',
};

/** Daily-care tools shown to new users who have not chosen any goals. */
const CORE_CARDS: readonly HomeCardId[] = ['hydration', 'medications', 'wellbeing', 'appointments'];

const GOAL_TOPIC: Record<HelpGoal, TopicId> = {
  hydration: 'hydration',
  nutrition: 'nutrition',
  records: 'records',
  medications: 'medications',
  symptoms: 'symptoms',
  learning: 'stones-basics',
};

/** True when the user has shared any medical information. */
export function hasMedicalData(profile: MedicalProfile): boolean {
  const { history, context } = profile;
  return Boolean(
    profile.visitReason ||
      history.currentStatus ||
      history.firstEpisodeYear ||
      history.recurrence ||
      history.composition.types.length > 0 ||
      history.composition.unknown ||
      context.comorbidities ||
      context.restrictions ||
      context.doctorRecommendations ||
      context.fluidTargetMl,
  );
}

export function getStoneTypeInsights(profile: MedicalProfile): StoneTypeInsight[] {
  const { composition } = profile.history;
  if (composition.unknown) return [];
  const confirmed = composition.confirmation === 'lab';
  // Keep a stable, catalogue order regardless of selection order.
  return STONE_TYPES.filter((type) => composition.types.includes(type)).map((type) => ({
    type,
    confirmed,
  }));
}

export function buildPersonalization(
  profile: MedicalProfile,
  dashboard: DashboardPreferences = defaultDashboardPreferences(),
): Personalization {
  const stoneTypes = getStoneTypeInsights(profile);
  const goals = profile.preferences.goals;
  const hasDoctorRecommendations = Boolean(profile.context.doctorRecommendations);
  const mode: PersonalizationMode = hasMedicalData(profile) ? 'personalized' : 'general';

  const basisByCard = new Map<HomeCardId, RelevanceBasis>();
  const consider = (id: HomeCardId, basis: RelevanceBasis) => {
    const current = basisByCard.get(id);
    if (!current || BASIS_WEIGHT[basis] > BASIS_WEIGHT[current]) basisByCard.set(id, basis);
  };

  if (hasDoctorRecommendations) consider('doctor-recommendations', 'doctor');
  if (profile.context.fluidTargetMl !== undefined) consider('hydration', 'doctor');
  for (const goal of goals) consider(GOAL_CARD[goal], 'goal');
  if (stoneTypes.length > 0) {
    consider('stone-topics', stoneTypes.some((s) => s.confirmed) ? 'confirmed' : 'unconfirmed');
  }
  if (mode === 'general') {
    consider('complete-profile', 'general');
    consider('learning', 'general');
  }
  // With no goals at all: the daily-care tools (with empty states) and a calm general set.
  if (goals.length === 0) {
    for (const id of CORE_CARDS) consider(id, 'general');
    consider('learning', 'general');
  }
  // Reminders are useful whenever any daily-care card is there.
  if (CORE_CARDS.some((id) => basisByCard.has(id))) consider('reminders', 'general');

  const defaultOrder = HOME_CARD_IDS.map((id, catalogueIndex) => ({ id, catalogueIndex, basis: basisByCard.get(id) }))
    .sort((a, b) => {
      const rank = (card: typeof a) =>
        card.id === 'doctor-recommendations' ? 0 : card.id === 'hydration' && card.basis ? 1 : card.basis ? 2 : 3;
      const byRank = rank(a) - rank(b);
      if (byRank !== 0) return byRank;
      const byWeight = BASIS_WEIGHT[b.basis ?? 'general'] - BASIS_WEIGHT[a.basis ?? 'general'];
      return byWeight !== 0 ? byWeight : a.catalogueIndex - b.catalogueIndex;
    })
    .map((card) => card.id);

  const cards: HomeCardState[] = orderCards(defaultOrder, dashboard.cardOrder).map((id) => {
    const basis = basisByCard.get(id);
    const relevant = basis !== undefined;
    const userChoice = dashboard.cardVisibility[id];
    // The doctor's card needs content to be shown at all.
    const available = id !== 'doctor-recommendations' || hasDoctorRecommendations;
    return {
      id,
      basis: basis ?? 'general',
      relevant,
      userChoice,
      visible: available && (userChoice ?? relevant),
      pinned: id === 'doctor-recommendations',
    };
  });
  const hydrationFeatured = cards.some((c) => c.id === 'hydration' && c.visible);

  const topicBasis = new Map<TopicId, RelevanceBasis>();
  const addTopic = (topic: TopicId, basis: RelevanceBasis) => {
    const current = topicBasis.get(topic);
    if (!current || BASIS_WEIGHT[basis] > BASIS_WEIGHT[current]) topicBasis.set(topic, basis);
  };
  for (const { type, confirmed } of stoneTypes) {
    addTopic(`stone-${type}`, confirmed ? 'confirmed' : 'unconfirmed');
  }
  if (stoneTypes.length > 0 && !stoneTypes.some((s) => s.confirmed)) {
    // Not "you need a test" — only that the topic about stone analysis is relevant.
    addTopic('stone-composition-analysis', 'unconfirmed');
  }
  for (const goal of goals) addTopic(GOAL_TOPIC[goal], 'goal');
  addTopic('stones-basics', 'general');

  const topics = [...topicBasis.entries()]
    .map(([topic, basis]) => ({ topic, basis }))
    .sort((a, b) => BASIS_WEIGHT[b.basis] - BASIS_WEIGHT[a.basis]);

  return {
    mode,
    stoneTypes,
    hasUnconfirmedComposition: stoneTypes.length > 0 && !stoneTypes.some((s) => s.confirmed),
    goals,
    hasDoctorRecommendations,
    cards,
    hydrationFeatured,
    topics,
  };
}

/**
 * Applies the user's order. The doctor's card always stays first; cards the
 * user has not ordered yet (e.g. new ones) follow in the default order.
 */
export function orderCards(defaultOrder: readonly HomeCardId[], userOrder: readonly HomeCardId[] | undefined): HomeCardId[] {
  if (!userOrder || userOrder.length === 0) return [...defaultOrder];
  const known = new Set<HomeCardId>(HOME_CARD_IDS);
  const ordered = [...new Set(userOrder)].filter((id) => known.has(id) && id !== 'doctor-recommendations');
  const rest = defaultOrder.filter((id) => !ordered.includes(id) && id !== 'doctor-recommendations');
  return ['doctor-recommendations', ...ordered, ...rest];
}

/** Moves a card one step up or down within the user's order. */
export function moveCard(order: readonly HomeCardId[], id: HomeCardId, direction: -1 | 1): HomeCardId[] {
  const next: HomeCardId[] = order.filter((c) => c !== 'doctor-recommendations');
  const index = next.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Content item tagged with topics, for ranking future materials. */
export interface Rankable {
  id: string;
  topics: TopicId[];
  /** Marks content written from the user's own doctor recommendations. */
  fromDoctor?: boolean;
}

/**
 * Orders content by relevance. Never removes items: everything stays
 * available; relevant items simply come first.
 */
export function rankContent<T extends Rankable>(items: readonly T[], personalization: Personalization): T[] {
  const weights = new Map(personalization.topics.map((t) => [t.topic, BASIS_WEIGHT[t.basis]]));
  const score = (item: T) =>
    (item.fromDoctor ? BASIS_WEIGHT.doctor : 0) +
    item.topics.reduce((max, topic) => Math.max(max, weights.get(topic) ?? 0), 0);
  return items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}
