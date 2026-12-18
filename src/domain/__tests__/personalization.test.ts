import { buildPersonalization, moveCard, orderCards, rankContent, type Rankable } from '../personalization';
import { defaultDashboardPreferences, HOME_CARD_IDS, type DashboardPreferences } from '@/types/care';
import { emptyProfile, type MedicalProfile } from '@/types/profile';

function profileWith(change: (p: MedicalProfile) => void): MedicalProfile {
  const p = emptyProfile();
  change(p);
  return p;
}

const visibleIds = (p: MedicalProfile, d?: DashboardPreferences) =>
  buildPersonalization(p, d)
    .cards.filter((c) => c.visible)
    .map((c) => c.id);

describe('general mode', () => {
  it('is used when there is no medical data', () => {
    const result = buildPersonalization(emptyProfile());
    expect(result.mode).toBe('general');
    expect(result.stoneTypes).toEqual([]);
    // New users: the daily-care tools with empty states, fluid first, plus a calm general set.
    expect(visibleIds(emptyProfile())).toEqual([
      'hydration',
      'medications',
      'wellbeing',
      'appointments',
      'reminders',
      'complete-profile',
      'learning',
    ]);
    expect(result.hydrationFeatured).toBe(true);
  });

  it('stays general with goals only (goals are not medical data)', () => {
    const p = profileWith((p) => (p.preferences.goals = ['hydration']));
    expect(buildPersonalization(p).mode).toBe('general');
    expect(visibleIds(p)).toEqual(expect.arrayContaining(['hydration', 'complete-profile']));
  });

  it('switches to personalized with any medical answer', () => {
    expect(buildPersonalization(profileWith((p) => (p.history.currentStatus = 'unknown'))).mode).toBe(
      'personalized',
    );
  });
});

describe('stone composition', () => {
  it('distinguishes lab-confirmed from unconfirmed information', () => {
    const confirmed = buildPersonalization(
      profileWith((p) => (p.history.composition = { types: ['urate'], unknown: false, confirmation: 'lab' })),
    );
    expect(confirmed.stoneTypes).toEqual([{ type: 'urate', confirmed: true }]);
    expect(confirmed.hasUnconfirmedComposition).toBe(false);
    expect(confirmed.topics[0]).toEqual({ topic: 'stone-urate', basis: 'confirmed' });

    for (const confirmation of ['not-lab', 'unsure', undefined] as const) {
      const unconfirmed = buildPersonalization(
        profileWith((p) => (p.history.composition = { types: ['urate'], unknown: false, confirmation })),
      );
      expect(unconfirmed.stoneTypes).toEqual([{ type: 'urate', confirmed: false }]);
      expect(unconfirmed.hasUnconfirmedComposition).toBe(true);
      expect(unconfirmed.topics).toContainEqual({ topic: 'stone-urate', basis: 'unconfirmed' });
    }
  });

  it('supports several stone types in catalogue order', () => {
    const result = buildPersonalization(
      profileWith(
        (p) =>
          (p.history.composition = {
            types: ['cystine', 'calcium-oxalate'],
            unknown: false,
            confirmation: 'lab',
          }),
      ),
    );
    expect(result.stoneTypes.map((s) => s.type)).toEqual(['calcium-oxalate', 'cystine']);
    expect(result.topics.map((t) => t.topic)).toEqual(
      expect.arrayContaining(['stone-calcium-oxalate', 'stone-cystine']),
    );
    expect(result.cards.find((c) => c.id === 'stone-topics')).toMatchObject({ visible: true, basis: 'confirmed' });
  });

  it('treats «Не знаю» as no composition', () => {
    const result = buildPersonalization(
      profileWith((p) => (p.history.composition = { types: [], unknown: true })),
    );
    expect(result.stoneTypes).toEqual([]);
    expect(result.cards.find((c) => c.id === 'stone-topics')?.visible).toBe(false);
  });
});

describe('goals, doctor priority and visibility', () => {
  it('shows cards for chosen goals', () => {
    const p = profileWith((p) => {
      p.visitReason = 'prevention';
      p.preferences.goals = ['records', 'medications'];
    });
    expect(visibleIds(p)).toEqual(['medications', 'appointments', 'reminders']);
  });

  it('puts the doctor’s recommendations first', () => {
    const p = profileWith((p) => {
      p.preferences.goals = ['learning', 'symptoms'];
      p.history.composition = { types: ['urate'], unknown: false, confirmation: 'lab' };
      p.context.doctorRecommendations = 'Як погоджено з лікарем';
    });
    const result = buildPersonalization(p);
    expect(result.cards[0]).toMatchObject({ id: 'doctor-recommendations', basis: 'doctor', visible: true });
    expect(result.hasDoctorRecommendations).toBe(true);
  });

  it('follows goals: no fluid tracker unless chosen or agreed with a doctor', () => {
    const goals = profileWith((p) => (p.preferences.goals = ['medications']));
    expect(visibleIds(goals)).not.toContain('hydration');
    expect(buildPersonalization(goals).hydrationFeatured).toBe(false);
    const p = profileWith((p) => {
      p.preferences.goals = ['medications'];
      p.context.fluidTargetMl = 2000;
    });
    expect(buildPersonalization(p).cards.find((c) => c.id === 'hydration')).toMatchObject({
      visible: true,
      basis: 'doctor',
    });
  });

  it('lets the user hide any card and show a non-relevant one', () => {
    const p = profileWith((p) => (p.preferences.goals = ['records']));
    const dashboard = { ...defaultDashboardPreferences(), cardVisibility: { appointments: false, nutrition: true } };
    const cards = buildPersonalization(p, dashboard).cards;
    expect(cards.find((c) => c.id === 'appointments')).toMatchObject({ relevant: true, userChoice: false, visible: false });
    expect(cards.find((c) => c.id === 'nutrition')).toMatchObject({ relevant: false, userChoice: true, visible: true });
  });

  it('applies the user’s order but keeps the doctor’s card first', () => {
    const p = profileWith((p) => (p.context.doctorRecommendations = 'Пити рідину за графіком'));
    const dashboard = {
      ...defaultDashboardPreferences(),
      cardOrder: ['appointments', 'doctor-recommendations', 'hydration'] as DashboardPreferences['cardOrder'],
    };
    const ids = visibleIds(p, dashboard);
    expect(ids.slice(0, 3)).toEqual(['doctor-recommendations', 'appointments', 'hydration']);
    expect(ids).toEqual(expect.arrayContaining(['medications', 'wellbeing', 'reminders']));
  });

  it('never shows an empty doctor card', () => {
    const dashboard = { ...defaultDashboardPreferences(), cardVisibility: { 'doctor-recommendations': true } };
    expect(visibleIds(emptyProfile(), dashboard)).not.toContain('doctor-recommendations');
  });

  it('moves cards one step at a time', () => {
    const order = orderCards(['hydration', 'medications', 'wellbeing'], undefined);
    expect(moveCard(order, 'wellbeing', -1)).toEqual(['hydration', 'wellbeing', 'medications']);
    expect(moveCard(order, 'hydration', -1)).toEqual(['hydration', 'medications', 'wellbeing']);
    expect(moveCard(order, 'wellbeing', 1)).toEqual(['hydration', 'medications', 'wellbeing']);
  });

  it('always lists every card so settings can show them', () => {
    expect(buildPersonalization(emptyProfile()).cards.map((c) => c.id).sort()).toEqual([...HOME_CARD_IDS].sort());
  });
});

describe('boundaries', () => {
  it('produces no diagnoses, prescriptions, risk scores or food restrictions', () => {
    const p = profileWith((p) => {
      p.visitReason = 'recurrent';
      p.history = {
        currentStatus: 'confirmed-present',
        recurrence: 'several',
        composition: { types: ['calcium-oxalate', 'urate'], unknown: false, confirmation: 'lab' },
      };
      p.personal = { weightKg: 90, heightCm: 170, age: { kind: 'age', value: 50 } };
      p.preferences.goals = ['nutrition', 'hydration'];
    });
    const result = buildPersonalization(p);
    const json = JSON.stringify(result).toLowerCase();
    for (const forbidden of ['risk', 'diagnos', 'dose', 'restrict', 'avoid', 'forbid', 'limit', 'ml']) {
      expect(json).not.toContain(forbidden);
    }
    expect(Object.keys(result).sort()).toEqual(
      [
        'cards',
        'goals',
        'hasDoctorRecommendations',
        'hasUnconfirmedComposition',
        'hydrationFeatured',
        'mode',
        'stoneTypes',
        'topics',
      ].sort(),
    );
  });

  it('does not compute a fluid target from body data', () => {
    const p = profileWith((p) => (p.personal = { weightKg: 80, heightCm: 180 }));
    const hydration = buildPersonalization(p).cards.find((c) => c.id === 'hydration');
    expect(hydration?.basis).not.toBe('doctor');
    expect(JSON.stringify(buildPersonalization(p))).not.toMatch(/target|\d{3,}/i);
  });
});

describe('rankContent', () => {
  const items: Rankable[] = [
    { id: 'general', topics: ['stones-basics'] },
    { id: 'struvite', topics: ['stone-struvite'] },
    { id: 'urate', topics: ['stone-urate'] },
    { id: 'hydration', topics: ['hydration'] },
    { id: 'doctor', topics: [], fromDoctor: true },
  ];

  it('orders by relevance without removing anything', () => {
    const p = profileWith((p) => {
      p.history.composition = { types: ['urate'], unknown: false, confirmation: 'lab' };
      p.preferences.goals = ['hydration'];
    });
    const ranked = rankContent(items, buildPersonalization(p)).map((i) => i.id);
    expect(ranked).toEqual(['doctor', 'urate', 'hydration', 'general', 'struvite']);
    expect(ranked).toHaveLength(items.length);
  });

  it('keeps the original order in general mode', () => {
    const ranked = rankContent(items.slice(0, 4), buildPersonalization(emptyProfile())).map((i) => i.id);
    expect(ranked).toEqual(['general', 'struvite', 'urate', 'hydration']);
  });
});
