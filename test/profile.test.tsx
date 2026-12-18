/**
 * Profile editing, personalization on the home screen, data deletion and
 * offline operation, over the real routes with encrypted storage.
 */
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';

import { createDashboardRepository } from '@/data/repositories/dashboardRepository';
import { createProfileRepository } from '@/data/repositories/profileRepository';
import { MEDICAL_DATABASE_NAME, openMedicalStore } from '@/data/secure/medicalStore';

import { cleanupEnv, currentEnv, launchApp, press, setupEnv } from './appHarness';
import { fakeScheduler } from './fakeNotifications';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);

jest.setTimeout(20000);

const fetchSpy = jest.fn(() => Promise.reject(new Error('offline')));
const realFetch = global.fetch;

beforeEach(() => {
  setupEnv();
  fetchSpy.mockClear();
  global.fetch = fetchSpy as unknown as typeof fetch;
});
afterEach(async () => {
  global.fetch = realFetch;
  await cleanupEnv();
});

/**
 * Lets pending writes finish, then reads the profile straight from the
 * encrypted file (not via waitFor: its polling overlaps async reads).
 */
async function settledProfile() {
  for (let i = 0; i < 5; i++) await act(async () => {});
  return storedProfile();
}

async function settledDashboard() {
  for (let i = 0; i < 5; i++) await act(async () => {});
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await createDashboardRepository(store.db).get();
  } finally {
    await store.db.closeAsync();
  }
}

async function storedProfile() {
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await createProfileRepository(store.db).get();
  } finally {
    await store.db.closeAsync();
  }
}

/** Skips the whole onboarding to reach the home screen. */
async function skipOnboarding() {
  await launchApp();
  await press('Почати');
  for (let i = 0; i < 4; i++) await press('Пропустити');
  await press('Перейти на головну');
  await screen.findByText('Налаштувати картки');
}

async function openProfileSection(name: string) {
  await fireEvent.press(screen.getByRole('button', { name: /Профіль/ }));
  await press(new RegExp(`^${name}`));
}

describe('medical profile', () => {
  it('edits personal data with validation', async () => {
    await skipOnboarding();
    await openProfileSection('Особисті дані');

    await fireEvent.changeText(await screen.findByLabelText('Ім’я або псевдонім'), '  Марко ');
    await fireEvent.press(screen.getByRole('button', { name: 'Рік народження' }));
    const birthYearInput = screen
      .getAllByLabelText('Рік народження')
      .find((el) => el.props.onChangeText !== undefined);
    await fireEvent.changeText(birthYearInput!, '1990');
    await fireEvent.changeText(screen.getByLabelText('Зріст, см'), '1800');
    await fireEvent.changeText(screen.getByLabelText('Вага, кг'), '72,5');
    await press('Зберегти');

    expect(await screen.findByText('Схоже на помилку введення. Перевір значення.')).toBeOnTheScreen();
    expect(screen.getByText('Перевір поля з помилками.')).toBeOnTheScreen();
    expect((await storedProfile()).personal).toEqual({});

    await fireEvent.changeText(screen.getByLabelText('Зріст, см'), '180');
    await press('Зберегти');

    expect(await screen.findByText('Привіт, Марко!')).toBeOnTheScreen();
    expect(screen.getByText('Заповнено полів: 4')).toBeOnTheScreen();
    expect((await storedProfile()).personal).toEqual({
      name: 'Марко',
      age: { kind: 'birthYear', value: 1990 },
      heightCm: 180,
      weightKg: 72.5,
    });
  });

  it('edits the stone history including multiple types and «Не знаю»', async () => {
    await skipOnboarding();
    await openProfileSection('Історія СКХ');

    await fireEvent.changeText(await screen.findByLabelText('Рік першого епізоду'), '2018');
    await fireEvent.press(screen.getByRole('radio', { name: 'Кілька разів' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Так, підтверджено обстеженням' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Кальцій-фосфатні' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Струвітні' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ні' }));
    await fireEvent.changeText(screen.getByLabelText('Джерело інформації про склад'), 'Висновок уролога');
    await fireEvent.changeText(screen.getByLabelText('Дата визначення складу'), '5.2025');
    await press('Зберегти');

    await screen.findByText('Історія СКХ');
    expect((await storedProfile()).history).toEqual({
      firstEpisodeYear: 2018,
      recurrence: 'several',
      currentStatus: 'confirmed-present',
      composition: {
        types: ['calcium-phosphate', 'struvite'],
        unknown: false,
        confirmation: 'not-lab',
        source: 'Висновок уролога',
        determinedOn: '05.2025',
      },
    });

    // Unconfirmed composition is shown as such on the home screen.
    await fireEvent.press(screen.getByRole('button', { name: /Сьогодні/ }));
    expect(await screen.findByText('Струвітні — не підтверджено аналізом')).toBeOnTheScreen();
  });

  it('shows the doctor’s recommendations first and the agreed fluid target', async () => {
    await skipOnboarding();
    await openProfileSection('Медичний контекст');
    await fireEvent.changeText(
      await screen.findByLabelText('Рекомендації лікаря'),
      'Повторити УЗД через пів року',
    );
    await fireEvent.changeText(screen.getByLabelText('Ціль споживання рідини, мл на день'), '2500');
    await press('Зберегти');
    await screen.findByText('Медичний контекст');

    await fireEvent.press(screen.getByRole('button', { name: /Сьогодні/ }));
    expect(await screen.findByText('Повторити УЗД через пів року')).toBeOnTheScreen();
    const headers = screen.getAllByRole('header').map((h) => h.props.children);
    const cardTitles = headers.filter((t) => typeof t === 'string');
    expect(cardTitles.indexOf('Рекомендації твого лікаря')).toBeLessThan(cardTitles.indexOf('Питний режим'));
    expect(screen.getByText('із 2\u202F500 мл — ціль, погоджена з лікарем')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Випито сьогодні: 0.мл, 0 % цілі$/)).toBeOnTheScreen();
  });

  it('changes goals and hides home cards', async () => {
    await skipOnboarding();
    await openProfileSection('Цілі');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Відстежувати симптоми' }));
    expect((await settledProfile()).preferences.goals).toEqual(['symptoms']);

    await fireEvent.press(screen.getByRole('button', { name: /Сьогодні/ }));
    expect(await screen.findByText('Самопочуття')).toBeOnTheScreen();
    await act(async () => router.navigate('/profile'));

    await openProfileSection('Головний екран');
    await fireEvent(await screen.findByLabelText('Самопочуття'), 'valueChange', false);
    expect((await settledDashboard()).cardVisibility).toEqual({ wellbeing: false });

    await fireEvent.press(screen.getByRole('button', { name: /Сьогодні/ }));
    await screen.findByText('Налаштувати картки');
    expect(screen.queryByText('Самопочуття')).toBeNull();
  });

  it('opens reminder settings from the profile', async () => {
    await skipOnboarding();
    await openProfileSection('Нагадування');
    expect(await screen.findByText(/створюються на цьому пристрої/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Питний режим')).toHaveProp('value', false);
  });

  it('deletes all personal data and returns to the welcome screen', async () => {
    fakeScheduler.reset();
    fakeScheduler.permission = { state: 'granted', canAskAgain: true };
    await launchApp();
    await press('Почати');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Нещодавно виявили камені' }));
    for (const step of ['Далі', 'Пропустити', 'Пропустити', 'Пропустити', 'Перейти на головну']) await press(step);
    await screen.findByText('Налаштувати картки');
    const oldKey = currentEnv().keys.key;
    await press('Додати 250 мл: Вода');
    await act(async () => router.navigate('/today/reminders'));
    await fireEvent(await screen.findByLabelText('Питний режим'), 'valueChange', true);
    for (let i = 0; i < 5; i++) await act(async () => {});
    expect(fakeScheduler.scheduled.length).toBeGreaterThan(0);
    await act(async () => router.navigate('/today'));

    await openProfileSection('Конфіденційність і дані');
    expect(await screen.findByText(/Захищений режим/)).toBeOnTheScreen();
    await press('Видалити мої дані');
    expect(await screen.findByText('Видалити всі персональні дані?')).toBeOnTheScreen();
    await press('Видалити');

    expect(await screen.findByText('Турбота, що стає звичкою')).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    expect(currentEnv().keys.key).not.toBe(oldKey);
    // Scheduled reminders are cancelled together with the data.
    expect(fakeScheduler.scheduled).toEqual([]);
    expect(fakeScheduler.cancelCalls).toBeGreaterThan(0);
    expect((await storedProfile()).visitReason).toBeUndefined();

    // Not resurrected after a restart.
    await launchApp();
    expect(await screen.findByText('Турбота, що стає звичкою')).toBeOnTheScreen();
  });

  it('cancelling the deletion keeps the data', async () => {
    await skipOnboarding();
    await openProfileSection('Конфіденційність і дані');
    await press('Видалити мої дані');
    await screen.findByText('Видалити всі персональні дані?');
    const cancel = screen.getAllByRole('button', { name: 'Скасувати' });
    await fireEvent.press(cancel[cancel.length - 1]!);
    expect(screen.queryByText('Видалити всі персональні дані?')).toBeNull();
    expect(currentEnv().header(MEDICAL_DATABASE_NAME)).not.toBeNull();
  });
});

describe('offline', () => {
  it('never touches the network during onboarding and profile use', async () => {
    await skipOnboarding();
    await openProfileSection('Особисті дані');
    await fireEvent.changeText(await screen.findByLabelText('Ім’я або псевдонім'), 'Офлайн');
    await press('Зберегти');
    await screen.findByText('Привіт, Офлайн!');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
