/**
 * Texts of «Харчування». Describe what a source measured; no «allowed /
 * forbidden», no levels, no personal norms or advice.
 */
import type { MassUnit, NutrientCode, ObservationBasis, FoodCategory, Indicator, Preparation } from '@/types/food';

function measurementsWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  return mod10 >= 1 && mod10 <= 4 && !(mod100 >= 11 && mod100 <= 14) ? 'вимірювання' : 'вимірювань';
}

export const nutrition = {
  title: 'Харчування',
  intro: 'Довідник продуктів із показниками з джерел. Без оцінок «можна» чи «не можна» і без персональних норм.',
  safetyNote:
    'Значення стосуються конкретної форми продукту й зразка, описаного в джерелі. Відсутність даних не означає нуль. Скільки й чого їсти саме тобі — обговорюй із лікарем чи дієтологом.',
  searchLabel: 'Пошук продукту',
  searchHint: 'Наприклад: гречка, картопля варена, кефір',
  search: 'Шукати',
  allFoods: 'Усі продукти',
  categoriesTitle: 'Категорії',
  favoritesTitle: 'Збережені',
  favoritesEmpty: 'Збережи продукт у його картці, щоб швидко до нього повертатися.',
  recentTitle: 'Нещодавно переглянуті',
  recentEmpty: 'Тут з’являться продукти, які ти переглянеш.',
  clearRecent: 'Очистити історію переглядів',
  clearRecentTitle: 'Очистити історію переглядів?',
  clearRecentMessage: 'Список нещодавно переглянутих продуктів буде видалено. Збережені продукти залишаться.',
  clear: 'Очистити',
  unavailable: 'Більше немає в каталозі',
  unavailableHint: 'Запис прибрано з каталогу або він ще на перевірці. Його можна прибрати зі збережених.',
  removeFavorite: 'Прибрати зі збережених',
  aboutData: 'Про дані та джерела',
  saveError: 'Не вдалося зберегти зміну. Спробуй ще раз.',
  catalogEmptyTitle: 'Каталог продуктів готується',
  catalogEmptyText:
    'Дані про продукти зараз проходять перевірку джерел, прав на використання та фахову рецензію. Жоден продукт ще не затверджено для показу, тому каталог порожній: ми не показуємо неперевірених чисел.',
  researchBanner: {
    title: 'Дослідницька чернетка',
    text: 'Неперевірені дані, лише для автоматичних тестів. Не для публікації й не для рішень щодо харчування.',
  },

  categories: {
    vegetables: 'Овочі',
    fruits: 'Фрукти та ягоди',
    grains: 'Крупи, хліб і макарони',
    dairy_eggs: 'Молочні продукти та яйця',
    meat_fish: 'М’ясо, риба та морепродукти',
    legumes_nuts: 'Бобові, горіхи та насіння',
    beverages: 'Напої',
    other: 'Інше',
  } satisfies Record<FoodCategory, string>,

  preparations: {
    raw: 'Сирий / свіжий',
    boiled: 'Варений',
    baked: 'Запечений',
    dried: 'Сушений',
    dry: 'Сухий (не приготований)',
    brewed: 'Заварений',
    canned: 'Консервований',
    unspecified: 'Форму не зазначено',
  } satisfies Record<Preparation, string>,

  indicators: {
    calcium: 'Кальцій',
    sodium: 'Натрій',
    protein: 'Білок',
    oxalates: 'Оксалати',
    purines: 'Пурини',
  } satisfies Record<Indicator, string>,

  nutrients: {
    calcium_mg: 'Кальцій',
    sodium_mg: 'Натрій',
    protein_g: 'Білок',
    total_oxalate_mg: 'Загальні оксалати',
    soluble_oxalate_mg: 'Розчинні оксалати',
    total_purines_mg: 'Загальні пурини',
  } satisfies Record<NutrientCode, string>,

  indicatorNotes: {
    oxalates: 'Загальні й розчинні оксалати — різні показники: одне не замінює інше.',
    purines: 'Сума чотирьох пуринових основ. Це не еквівалент сечової кислоти.',
  } satisfies Partial<Record<Indicator, string>>,

  units: { mg: 'мг', g: 'г' } satisfies Record<MassUnit, string>,

  bases: {
    per_100g: 'на 100 г',
    per_100g_fresh_weight: 'на 100 г свіжої маси',
    per_100g_sample: 'на 100 г зразка',
    per_100g_wet_weight_edible_portion: 'на 100 г їстівної частини (волога маса)',
    other: 'основу див. у джерелі',
  } satisfies Record<ObservationBasis, string>,

  qualifiers: {
    notDetected: 'не виявлено',
    notDetectedNote: 'Не виявлено — це не нуль: кількість може бути нижчою за чутливість методу.',
    belowLimit: 'нижче межі визначення',
    approximate: 'приблизно',
  },

  catalog: {
    title: 'Каталог продуктів',
    results: (n: number) => `Знайдено: ${n}`,
    noResults: 'Нічого не знайдено',
    noResultsHint: 'Спробуй іншу назву або прибери фільтри.',
    filters: 'Фільтри',
    filtersActive: (n: number) => `Фільтри (${n})`,
    hideFilters: 'Сховати фільтри',
    clearFilters: 'Скинути фільтри',
    category: 'Категорія',
    preparation: 'Форма продукту',
    withData: 'Є дані про',
    withDataHint: 'Показує лише наявність даних у каталозі, а не їхню кількість.',
    favoritesOnly: 'Лише збережені',
    noDataShort: 'немає даних',
    hasData: (names: string) => `Є дані: ${names}`,
  },

  food: {
    notFoundTitle: 'Продукт не знайдено',
    notFoundText: 'Цього запису немає в каталозі.',
    form: 'Форма продукту',
    formDerived: 'Форму визначено за назвою продукту і ще має бути перевірено.',
    category: 'Категорія',
    save: 'Зберегти продукт',
    saved: 'Збережено',
    portionTitle: 'Розрахунок на порцію',
    portionLabel: 'Маса порції, г',
    portionHint: 'Значення буде розраховано з даних на 100 г. Порція — твоя, це не рекомендація.',
    portionLiquidHint: 'Для напоїв введи масу в грамах. Об’єм у мл не перераховуємо: для цього потрібна густина напою.',
    portionErrors: {
      invalid: 'Введи число, наприклад 150.',
      'too-small': 'Маса має бути більшою за 0.',
      'too-large': (max: number) => `Не більше ${max} г.`,
    },
    portionValue: (value: string, unit: string, grams: string) => `у ${grams} г: ${value} ${unit} (розраховано)`,
    notScalable: 'на порцію не розраховується',
    portionSource: (label: string, grams: string) => `${label} — ${grams} г`,
    noData: 'Немає даних у каталозі. Це не означає нуль.',
    separateNote: 'Кожне значення — окреме вимірювання з певного джерела чи зразка. Ми не усереднюємо й не поєднуємо їх.',
    measurements: (n: number) => `${n} ${measurementsWord(n)}`,
    unmatched: 'Відповідного запису в джерелі не знайдено, тому показників немає.',
    recipeRequired: 'Значення страви залежать від рецепта, маси інгредієнтів і виходу. Без конкретної рецептури цифр не наводимо.',
    variants: 'Інші форми та схожі записи',
    variantsNote: 'Показники кожного запису окремі: значення одного варіанта не переносяться на інший.',
    matchTitle: 'Зіставлення з джерелом',
    matchStatuses: {
      source_matched: 'Зіставлено із записом джерела',
      variant_requires_label: 'Близький варіант запису джерела — див. уточнення',
      unmatched: 'Відповідного запису не знайдено',
    } as Record<string, string>,
    sourceRecord: (name: string) => `Запис джерела: ${name}`,
    openObservation: 'Докладніше про вимірювання',
  },

  observation: {
    title: 'Про вимірювання',
    nutrient: 'Показник',
    value: 'Значення в джерелі',
    basis: 'Основа',
    calculatedBasis: 'Значення на 100 г розраховано з маси порції в джерелі',
    sample: 'Зразок у джерелі',
    source: 'Джерело',
    record: 'Запис або таблиця',
    sampleCount: 'Кількість зразків / точок даних (як у джерелі)',
    range: 'Діапазон у джерелі',
    derivation: 'Код походження значення (USDA)',
    reference: 'Первинне дослідження',
    notes: 'Уточнення',
    review: 'Стан перевірки',
    license: 'Ліцензія',
    reuse: 'Права на повторне використання',
    version: 'Версія даних',
    accessed: 'Дата звернення до джерела',
    limits:
      'Значення описує конкретний зразок, проаналізований у джерелі. Вміст у твоєму продукті може відрізнятися через сорт, спосіб приготування, вологість і метод аналізу.',
    notFound: 'Вимірювання не знайдено.',
  },

  reviewStatuses: {
    draft: 'Чернетка',
    source_matched: 'Зіставлено з джерелом; фахової перевірки ще немає',
    data_checked: 'Дані перевірено технічно; фахової рецензії ще немає',
    clinically_reviewed: 'Пройшло фахову рецензію',
    approved_for_publication: 'Затверджено для публікації',
    secondary_source_extracted_primary_verification_pending: 'Взято з оглядової статті; первинне дослідження ще не звірено',
    primary_source_extracted_clinical_review_pending: 'Взято з первинного дослідження; фахової рецензії ще немає',
    source_extracted_primary_and_clinical_verification_pending:
      'Взято з бази даних; звірки з первинними дослідженнями й фахової рецензії ще немає',
  } as Record<string, string>,
  reviewOther: 'Потребує перевірки',
  reuseCleared: 'З’ясовано',
  reusePending: 'Перевіряються',

  sources: {
    title: 'Про дані та джерела',
    intro: 'Показники в плин беруться з відкритих баз і досліджень. Ось як ми з ними працюємо:',
    rules: [
      'Кожне значення прив’язане до джерела, форми продукту та основи (наприклад, на 100 г).',
      'Відсутні дані не означають нуль. «Не виявлено» — теж не нуль.',
      'Значення сирого продукту не переносяться на варений чи запечений.',
      'Вимірювання з різних джерел чи зразків не усереднюються й не поєднуються.',
      'Значення на порцію розраховується лише з даних на 100 г і позначається як розраховане.',
      'Продукти не поділяються на «дозволені» й «заборонені», персональних норм немає.',
      'У каталозі показуються лише записи, затверджені після перевірки джерела, прав і фахової рецензії.',
    ],
    listTitle: 'Джерела в каталозі',
    noSources: 'Затверджених джерел поки немає.',
    catalogVersion: (v: string) => `Версія схеми даних: ${v}`,
    offline: 'Каталог входить до застосунку й працює без інтернету.',
  },
};
