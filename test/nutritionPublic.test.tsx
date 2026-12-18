/**
 * «Харчування» with the catalogue the app actually ships: only data approved
 * for publication. The research draft is not publishable, so nothing from it
 * may appear here.
 */
import { router } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';

import { cleanupEnv, launchApp, press, setupEnv } from './appHarness';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);

jest.setTimeout(30000);

beforeEach(() => setupEnv());
afterEach(async () => {
  await cleanupEnv();
  jest.restoreAllMocks();
});

async function goTo(url: string) {
  await act(async () => router.navigate(url as never));
  for (let i = 0; i < 6; i++) await act(async () => {});
}

it('shows no unapproved data: the catalogue is honestly empty', async () => {
  await launchApp();
  await press('Почати');
  for (let i = 0; i < 4; i++) await press('Пропустити');
  await press('Перейти на головну');
  await screen.findByText('Налаштувати картки');

  await goTo('/nutrition');
  expect(await screen.findByText('Каталог продуктів готується')).toBeOnTheScreen();
  expect(screen.queryByText('Дослідницька чернетка')).toBeNull();
  expect(screen.queryByLabelText('Пошук продукту')).toBeNull();

  await goTo('/nutrition/catalog');
  expect(await screen.findByText('Знайдено: 0')).toBeOnTheScreen();
  await goTo('/nutrition/food/food_003');
  expect(await screen.findByText('Продукт не знайдено')).toBeOnTheScreen();
  expect(screen.queryByText(/Буряк/)).toBeNull();
  await goTo('/nutrition/sources');
  expect(await screen.findByText('Затверджених джерел поки немає.')).toBeOnTheScreen();
});
