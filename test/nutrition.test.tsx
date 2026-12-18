/**
 * «Харчування» over the real routes, with the research draft injected as the
 * catalogue. The draft is unreviewed test data: the app itself ships only
 * the public catalogue (see nutritionPublic.test.tsx). No network is used.
 */
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { SqlExecutor } from '@/data/db/executor';
import { createFoodListRepository } from '@/data/repositories/foodListRepository';
import { openMedicalStore } from '@/data/secure/medicalStore';
import { applyFilters, NO_FILTERS } from '@/domain/foodSearch';
import { clock } from '@/services/clock';

import { cleanupEnv, currentEnv, launchApp, press, setupEnv } from './appHarness';
import { researchCatalog } from './foodResearchCatalog';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);
jest.mock('@/content/food/publicCatalog', () => ({
  publicFoodCatalog: jest.requireActual('./foodResearchCatalog').researchCatalog(),
}));

jest.setTimeout(30000);

const fetchSpy = jest.fn(() => Promise.reject(new Error('offline')));
const realFetch = global.fetch;
const NOW = new Date(2026, 11, 18, 10, 0);

beforeEach(() => {
  setupEnv();
  fetchSpy.mockClear();
  global.fetch = fetchSpy as unknown as typeof fetch;
  jest.spyOn(clock, 'now').mockImplementation(() => new Date(NOW));
});

afterEach(async () => {
  // Works offline: the catalogue ships with the app.
  expect(fetchSpy).not.toHaveBeenCalled();
  global.fetch = realFetch;
  await cleanupEnv();
  jest.restoreAllMocks();
});

async function settle() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}

async function stored<T>(read: (db: SqlExecutor) => Promise<T>): Promise<T> {
  await settle();
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await read(store.db);
  } finally {
    await store.db.closeAsync();
  }
}

async function skipOnboarding() {
  await launchApp();
  await press('Почати');
  for (let i = 0; i < 4; i++) await press('Пропустити');
  await press('Перейти на головну');
  await screen.findByText('Налаштувати картки');
}

async function goTo(url: string) {
  await act(async () => router.navigate(url as never));
  await settle();
}

async function type(label: string | RegExp, value: string) {
  await fireEvent.changeText(await screen.findByLabelText(label), value);
  await settle();
}

const NO_VERDICTS = /можна|не можна|дозволен|заборонен|норма|рекоменд|корисн|шкідлив|високий вміст|низький вміст/i;

describe('nutrition home and search', () => {
  it('searches in Ukrainian from the home screen and marks the research data', async () => {
    await skipOnboarding();
    await goTo('/nutrition');
    expect(await screen.findByText('Дослідницька чернетка')).toBeOnTheScreen();
    expect(screen.getByText('Тестова версія')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Овочі, знайдено: 15' })).toBeOnTheScreen();
    expect(screen.getByText(/Відсутність даних не означає нуль/)).toBeOnTheScreen();

    await type('Пошук продукту', 'картоплю');
    await press('Шукати');
    expect(await screen.findByText('Знайдено: 3')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: /^Картопля варена без шкірки\. Овочі · Варений/,
      }),
    ).toBeOnTheScreen();

    // Synonyms, other letter forms and an unknown product.
    await type('Пошук продукту', 'шампіньйони');
    expect(screen.getByText('Знайдено: 1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Печериці варені\./ })).toBeOnTheScreen();
    await type('Пошук продукту', 'ҐРЕЧКУ');
    expect(screen.getByText('Знайдено: 2')).toBeOnTheScreen();
    await type('Пошук продукту', 'ананас');
    expect(screen.getByText('Нічого не знайдено')).toBeOnTheScreen();
  });

  it('opens a category and narrows the list with filters', async () => {
    await skipOnboarding();
    await goTo('/nutrition');
    await press('Овочі, знайдено: 15');
    expect(await screen.findByText('Знайдено: 15')).toBeOnTheScreen();

    await press('Фільтри (1)');
    await press('Варений');
    expect(screen.getByText('Знайдено: 7')).toBeOnTheScreen();
    await press('Оксалати');
    const expected = applyFilters(
      researchCatalog().foods,
      {
        ...NO_FILTERS,
        categories: ['vegetables'],
        preparations: ['boiled'],
        withData: ['oxalates'],
      },
      new Set(),
    );
    expect(screen.getByText(`Знайдено: ${expected.length}`)).toBeOnTheScreen();
    for (const food of expected) expect(screen.getByRole('button', { name: new RegExp(`^${food.nameUk}\\.`) })).toBeOnTheScreen();

    await press('Скинути фільтри');
    expect(screen.getByText('Знайдено: 100')).toBeOnTheScreen();
  });
});

describe('food card', () => {
  it('shows each indicator separately, recalculates a portion and never fills gaps with zero', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_003');
    expect(await screen.findByRole('header', { name: 'Буряк сирий' })).toBeOnTheScreen();
    expect(screen.getByText('Овочі · Сирий / свіжий')).toBeOnTheScreen();
    expect(screen.getByText('13,82 мг на 100 г')).toBeOnTheScreen();
    expect(screen.getByText('111,6 мг на 100 г')).toBeOnTheScreen();
    expect(screen.getByText('1,6875 г на 100 г')).toBeOnTheScreen();
    // Two oxalate measurements, shown separately (no average), total and soluble apart.
    expect(screen.getByText('67 мг на 100 г свіжої маси')).toBeOnTheScreen();
    expect(screen.getByText('45,6 мг на 100 г свіжої маси')).toBeOnTheScreen();
    expect(screen.getByText('Загальні оксалати')).toBeOnTheScreen();
    expect(screen.getByText('Розчинні оксалати')).toBeOnTheScreen();
    expect(screen.getByText(/одне не замінює інше/)).toBeOnTheScreen();
    // No purine data for raw beet: no number, no zero.
    expect(screen.getByLabelText('Загальні пурини: Немає даних у каталозі. Це не означає нуль.')).toBeOnTheScreen();
    expect(screen.queryByText(/^0 мг/)).toBeNull();

    await type('Маса порції, г', '150');
    expect(screen.getByText('у 150 г: 20,7 мг (розраховано)')).toBeOnTheScreen(); // 13,82 × 1,5
    expect(screen.getByText('у 150 г: 2,53 г (розраховано)')).toBeOnTheScreen(); // 1,6875 × 1,5
    expect(screen.getByText('у 150 г: 101 мг (розраховано)')).toBeOnTheScreen(); // 67 × 1,5 = 100,5
    await type('Маса порції, г', '200 мл');
    expect(screen.getByText('Введи число, наприклад 150.')).toBeOnTheScreen();
    expect(screen.queryByText(/розраховано\)/)).toBeNull();

    expect(screen.queryByText(NO_VERDICTS)).toBeNull();
  });

  it('keeps raw and cooked forms apart', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_003');
    expect(await screen.findByText('Інші форми та схожі записи')).toBeOnTheScreen();
    expect(screen.getByText(/значення одного варіанта не переносяться/)).toBeOnTheScreen();
    await press(/^Буряк варений\. Овочі · Варений/);
    expect(await screen.findByRole('header', { name: 'Буряк варений' })).toBeOnTheScreen();
    expect(screen.getByText('16 мг на 100 г')).toBeOnTheScreen();
    expect(screen.queryByText('13,82 мг на 100 г')).toBeNull();
    expect(screen.queryByText('67 мг на 100 г свіжої маси')).toBeNull();
    expect(screen.getByText('76 мг на 100 г свіжої маси')).toBeOnTheScreen();
  });

  it('shows «not detected» without a number and does not scale it', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_008');
    expect(await screen.findByText('не виявлено')).toBeOnTheScreen();
    expect(screen.getAllByText(/Не виявлено — це не нуль/).length).toBeGreaterThan(0);
    await type('Маса порції, г', '100');
    expect(screen.getByText('на порцію не розраховується')).toBeOnTheScreen();
    expect(screen.getByText('у 100 г: 7 мг (розраховано)')).toBeOnTheScreen();
  });

  it('gives no numbers for unmatched dishes', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_097');
    expect(await screen.findByRole('header', { name: 'Борщ' })).toBeOnTheScreen();
    expect(screen.getByText(/Без конкретної рецептури цифр не наводимо/)).toBeOnTheScreen();
    expect(screen.getByText(/Відповідного запису в джерелі не знайдено/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Маса порції, г')).toBeNull();
    expect(screen.getAllByText('Немає даних у каталозі. Це не означає нуль.')).toHaveLength(6);
  });

  it('explains the source and limits of each measurement', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_003');
    await press(/^Кальцій · USDA FoodData Central\. 13,82 мг на 100 г/);
    expect(await screen.findByRole('header', { name: 'Кальцій: Буряк сирий' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Діапазон у джерелі: 6,47–29,4 мг')).toBeOnTheScreen();
    expect(screen.getByLabelText('Кількість зразків / точок даних (як у джерелі): 8')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ліцензія: CC0-1.0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Права на повторне використання: З’ясовано')).toBeOnTheScreen();
    expect(screen.getByLabelText('Стан перевірки: Зіставлено з джерелом; фахової перевірки ще немає')).toBeOnTheScreen();

    await goTo('/nutrition/food/food_003');
    await press(/^Загальні оксалати · Salgado, 2023\. 67 мг/);
    expect(await screen.findByLabelText('Зразок у джерелі: Сирий буряк')).toBeOnTheScreen();
    expect(screen.getByLabelText('Стан перевірки: Взято з оглядової статті; первинне дослідження ще не звірено')).toBeOnTheScreen();
    expect(screen.getByLabelText('Права на повторне використання: Перевіряються')).toBeOnTheScreen();
    expect(screen.getByText(/Вміст у твоєму продукті може відрізнятися/)).toBeOnTheScreen();

    await goTo('/nutrition/sources');
    expect(await screen.findByText(/Значення сирого продукту не переносяться/)).toBeOnTheScreen();
    expect(screen.getByText('Каталог входить до застосунку й працює без інтернету.')).toBeOnTheScreen();
  });
});

describe('saved and recent foods', () => {
  it('saves foods and remembers views across restarts, and clears the history', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_003');
    await press('Зберегти продукт');
    expect(await screen.findByRole('button', { name: 'Збережено', selected: true })).toBeOnTheScreen();
    await goTo('/nutrition/food/food_014');
    await screen.findByRole('header', { name: 'Шпинат сирий' });

    expect(await stored((db) => createFoodListRepository(db).favorites())).toEqual(['food_003']);
    expect(await stored((db) => createFoodListRepository(db).recent())).toEqual(['food_014', 'food_003']);

    await launchApp('/nutrition');
    expect(await screen.findByText('Збережені')).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', {
      name: /^(Буряк сирий|Шпинат сирий)\./,
    });
    // Saved: beet; recent: spinach, then beet.
    expect(rows.map((r) => r.props.accessibilityLabel.split('.')[0])).toEqual(['Буряк сирий', 'Шпинат сирий', 'Буряк сирий']);

    await press('Очистити історію переглядів');
    await press('Очистити');
    expect(await screen.findByText('Тут з’являться продукти, які ти переглянеш.')).toBeOnTheScreen();
    expect(await stored((db) => createFoodListRepository(db).favorites())).toEqual(['food_003']);
  });

  it('keeps a saved food that left the catalogue as unavailable until removed', async () => {
    await skipOnboarding();
    await stored((db) => createFoodListRepository(db).setFavorite('food_999', true));
    await launchApp('/nutrition');
    expect(await screen.findByText('Більше немає в каталозі')).toBeOnTheScreen();
    await press('Прибрати зі збережених');
    expect(await screen.findByText(/Збережи продукт у його картці/)).toBeOnTheScreen();
  });

  it('deletes saved and recent foods with the personal data', async () => {
    await skipOnboarding();
    await goTo('/nutrition/food/food_003');
    await press('Зберегти продукт');
    await screen.findByRole('button', { name: 'Збережено' });
    await goTo('/profile/privacy');
    await press('Видалити мої дані');
    await press('Видалити');
    expect(await screen.findByText('Турбота, що стає звичкою')).toBeOnTheScreen();
    const counts = await stored(async (db) => [
      (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM food_favorites', []))?.n,
      (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM food_recent', []))?.n,
    ]);
    expect(counts).toEqual([0, 0]);
  });
});
