/**
 * «Сьогодні»: fluid tracking, history, medications, wellbeing, visits,
 * local reminders and home personalization — over the real routes with
 * encrypted storage, a fixed clock and an in-memory notification scheduler.
 */
import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import { createDashboardRepository } from '@/data/repositories/dashboardRepository';
import { createMedicationRepository } from '@/data/repositories/medicationRepository';
import { createWaterRepository } from '@/data/repositories/waterRepository';
import type { SqlExecutor } from '@/data/db/executor';
import { openMedicalStore } from '@/data/secure/medicalStore';
import { clock } from '@/services/clock';

import { cleanupEnv, currentEnv, launchApp, press, setupEnv } from './appHarness';
import { fakeScheduler } from './fakeNotifications';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);

jest.setTimeout(30000);

const fetchSpy = jest.fn(() => Promise.reject(new Error('offline')));
const realFetch = global.fetch;
let now = new Date(2026, 2, 12, 14, 0); // Thursday, 12 March 2026, 14:00 local time
const appStateListeners = new Set<(state: AppStateStatus) => void>();

beforeEach(() => {
  setupEnv();
  fakeScheduler.reset();
  fetchSpy.mockClear();
  global.fetch = fetchSpy as unknown as typeof fetch;
  now = new Date(2026, 2, 12, 14, 0);
  jest.spyOn(clock, 'now').mockImplementation(() => new Date(now));
  appStateListeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') appStateListeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => appStateListeners.delete(listener as (state: AppStateStatus) => void) } as never;
  });
});

afterEach(async () => {
  expect(fetchSpy).not.toHaveBeenCalled();
  global.fetch = realFetch;
  await cleanupEnv();
  jest.restoreAllMocks();
});

async function settle() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}

/** Reads straight from the encrypted file after pending writes finish. */
async function stored<T>(read: (db: SqlExecutor) => Promise<T>): Promise<T> {
  await settle();
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await read(store.db);
  } finally {
    await store.db.closeAsync();
  }
}

/** The app comes back to the foreground. */
async function foreground() {
  await act(async () => {
    for (const listener of appStateListeners) listener('active');
  });
  await settle();
}

async function skipOnboarding() {
  await launchApp();
  await press('Почати');
  for (let i = 0; i < 4; i++) await press('Пропустити');
  await press('Перейти на головну');
  await screen.findByText('Налаштувати картки');
}

const drop = () => screen.getByLabelText(/^Випито сьогодні:/);
const dropLabel = () => drop().props.accessibilityLabel as string;

async function goTo(url: string) {
  await act(async () => router.navigate(url as never));
  await settle();
}

describe('fluid tracker', () => {
  it('adds, edits, deletes and undoes entries without a target', async () => {
    await skipOnboarding();
    expect(dropLabel()).toBe('Випито сьогодні: 0 мл');
    expect(screen.getByText(/Ціль не встановлено/)).toBeOnTheScreen();
    expect(screen.queryByText(/% цілі/)).toBeNull();

    await press('Додати 250 мл: Вода');
    await press('Додати 500 мл: Вода');
    expect(dropLabel()).toBe('Випито сьогодні: 750 мл');
    expect(screen.getByText('Додано 500 мл')).toBeOnTheScreen();

    await press('Скасувати');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 250 мл');

    // Another beverage.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Чай' })[0]!);
    await press('Додати 150 мл: Чай');
    expect(dropLabel()).toBe('Випито сьогодні: 400 мл');
    expect(screen.getByText('14:00 · 150 мл · Чай')).toBeOnTheScreen();

    // Edit.
    await press('Змінити запис: 250 мл о 14:00');
    const volume = await screen.findByLabelText('Об’єм, мл');
    expect(volume).toHaveDisplayValue('250');
    await fireEvent.changeText(volume, '300');
    await fireEvent.changeText(screen.getByLabelText('Час'), '9:30');
    await press('Зберегти');
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 450 мл');
    expect(screen.getByText('09:30 · 300 мл · Вода')).toBeOnTheScreen();

    // Delete, then undo the deletion.
    await press('Змінити запис: 300 мл о 09:30');
    await press('Видалити запис');
    const dialogButtons = await screen.findAllByRole('button', { name: 'Видалити запис' });
    await fireEvent.press(dialogButtons[dialogButtons.length - 1]!);
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 150 мл');
    expect(screen.getByText('Запис видалено')).toBeOnTheScreen();
    await press('Скасувати');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 450 мл');

    const logs = await stored((db) => createWaterRepository(db).inRange('2026-03-12', '2026-03-12'));
    expect(logs.map((l) => [l.time, l.volumeMl, l.beverageId])).toEqual([
      ['09:30', 300, 'water'],
      ['14:00', 150, 'tea'],
    ]);
  });

  it('rejects invalid and future entries', async () => {
    await skipOnboarding();
    await press('Інший об’єм');
    await fireEvent.changeText(await screen.findByLabelText('Об’єм, мл'), '0');
    await press('Зберегти');
    expect(await screen.findByText('Вкажи від 1 до 3 000 мл.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Об’єм, мл'), '330');
    await fireEvent.changeText(screen.getByLabelText('Час'), '18:00');
    await press('Зберегти');
    expect(await screen.findByText('Цей час ще не настав.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Час'), '13:15');
    await press('Зберегти');
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 330 мл');
  });

  it('shows the percent of a doctor-agreed target, capped at 100 % without urging more', async () => {
    await skipOnboarding();
    await fireEvent.press(screen.getByRole('button', { name: /Профіль/ }));
    await press(/^Медичний контекст/);
    await fireEvent.changeText(await screen.findByLabelText('Ціль споживання рідини, мл на день'), '1000');
    await press('Зберегти');
    await screen.findByText('Медичний контекст');
    await fireEvent.press(screen.getByRole('button', { name: /Сьогодні/ }));
    await screen.findByText('Налаштувати картки');

    await press('Додати 250 мл: Вода');
    expect(dropLabel()).toBe('Випито сьогодні: 250 мл, 25 % цілі');
    for (let i = 0; i < 3; i++) await press('Додати 500 мл: Вода');
    expect(dropLabel()).toBe('Випито сьогодні: 1\u202F750 мл, 100 % цілі');
    expect(screen.getByText('Ціль на сьогодні досягнуто.')).toBeOnTheScreen();
    expect(screen.queryByText(/ще|більше|перевищ/i)).toBeNull();
  });

  it('keeps custom quick volumes', async () => {
    await skipOnboarding();
    await press('Швидкі кнопки');
    await fireEvent.changeText(await screen.findByLabelText('Кнопка 2'), '330');
    await press('Зберегти');
    await screen.findByText('Налаштувати картки');
    await settle();
    await press('Додати 330 мл: Вода');
    expect(dropLabel()).toBe('Випито сьогодні: 330 мл');
    expect(screen.queryByRole('button', { name: 'Додати 250 мл: Вода' })).toBeNull();
    const prefs = await stored((db) => createDashboardRepository(db).get());
    expect(prefs.quickVolumes).toEqual([150, 330, 500]);
  });
});

describe('water history and calendar days', () => {
  it('separates days without records from days with no fluid and edits past days', async () => {
    await skipOnboarding();
    await press('Додати 250 мл: Вода');

    // Tuesday: explicitly no fluid.
    await goTo('/today/water/day/2026-03-10');
    await press('Відмітити: рідини не було');
    await settle();
    expect(await screen.findByText('23:59 · рідини не було')).toBeOnTheScreen();

    // Wednesday: a past entry.
    await goTo('/today/water/day/2026-03-11');
    await press('Додати запис');
    expect(await screen.findByLabelText('Дата')).toHaveDisplayValue('11.03.2026');
    await fireEvent.changeText(screen.getByLabelText('Об’єм, мл'), '400');
    await press('Зберегти');
    await settle();

    await goTo('/today/water');
    await press('Тиждень');
    expect(await screen.findByLabelText('Понеділок, 9 березня: немає записів')).toBeOnTheScreen();
    expect(screen.getByLabelText('Вівторок, 10 березня: рідини не було')).toBeOnTheScreen();
    expect(screen.getByLabelText('Середа, 11 березня: 400 мл')).toBeOnTheScreen();
    expect(screen.getByLabelText('Четвер, 12 березня: 250 мл')).toBeOnTheScreen();
    expect(screen.getByText(/^Дні із записами: 3 з 4\./)).toBeOnTheScreen();
    expect(screen.getByLabelText('Усього за період: 650 мл')).toBeOnTheScreen();
    // The average counts only recorded days: 650 / 3.
    expect(screen.getByLabelText('У середньому за день: 217 мл')).toBeOnTheScreen();

    // Earlier week: nothing recorded.
    await press('Попередній період');
    expect(await screen.findByText('За цей період записів немає.')).toBeOnTheScreen();
  });

  it('switches to the new day at midnight and keeps data after a restart', async () => {
    await skipOnboarding();
    await press('Додати 500 мл: Вода');
    expect(dropLabel()).toBe('Випито сьогодні: 500 мл');

    now = new Date(2026, 2, 13, 0, 5);
    await foreground();
    expect(dropLabel()).toBe('Випито сьогодні: 0 мл');
    expect(screen.getByText('Сьогодні ще немає записів. Додай перший одним дотиком.')).toBeOnTheScreen();
    expect(screen.getByText('П’ятниця, 13 березня')).toBeOnTheScreen();

    await press('Додати 150 мл: Вода');
    await launchApp();
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(dropLabel()).toBe('Випито сьогодні: 150 мл');

    const logs = await stored((db) => createWaterRepository(db).inRange('2026-03-12', '2026-03-13'));
    expect(logs.map((l) => [l.date, l.volumeMl])).toEqual([
      ['2026-03-12', 500],
      ['2026-03-13', 150],
    ]);
  });
});

async function addMedication(name: string, times: string[]) {
  await press('Додати ліки');
  await fireEvent.changeText(await screen.findByLabelText('Назва'), name);
  await fireEvent.changeText(screen.getByLabelText('Дозування'), '500');
  await fireEvent.press(screen.getByRole('button', { name: 'мг' }));
  for (const time of times) {
    await fireEvent.changeText(screen.getByLabelText('Новий час'), time);
    await press('Додати час');
  }
  await press('Зберегти');
  await screen.findByText('Налаштувати картки');
  await settle();
}

describe('medications', () => {
  it('adds a prescription, marks doses, corrects a mark and edits the schedule', async () => {
    await skipOnboarding();
    await addMedication('Препарат А', ['08:00', '20:00']);

    expect(screen.getByLabelText('Препарат А, 500 мг, 08:00: Не зазначено')).toBeOnTheScreen();
    expect(screen.getByLabelText('Препарат А, 500 мг, 20:00: Заплановано')).toBeOnTheScreen();

    await press('Позначити прийнятим: Препарат А, 08:00');
    await settle();
    expect(screen.getByLabelText('Препарат А, 500 мг, 08:00: Прийнято')).toBeOnTheScreen();

    // A mistaken mark is corrected.
    await press('Скинути позначку: Препарат А, 08:00');
    await press('Позначити пропущеним: Препарат А, 08:00');
    await settle();
    expect(screen.getByLabelText('Препарат А, 500 мг, 08:00: Пропущено')).toBeOnTheScreen();
    // No advice to compensate a skipped dose.
    expect(screen.queryByText(/подвій|компенс|прийми зараз/i)).toBeNull();

    const logs = await stored((db) => createMedicationRepository(db).logsInRange('2026-03-12', '2026-03-12'));
    expect(logs.map((l) => [l.time, l.status])).toEqual([['08:00', 'skipped']]);

    // Edit the schedule: drop the evening dose.
    await press('Усі ліки');
    await press('Редагувати: Препарат А');
    await press('Прибрати час 20:00');
    await press('Зберегти');
    await settle();
    const meds = await stored((db) => createMedicationRepository(db).list());
    expect(meds.map((m) => [m.name, m.times, m.doseAmount, m.doseUnit])).toEqual([['Препарат А', ['08:00'], '500', 'mg']]);
  });

  it('validates the form without suggesting doses', async () => {
    await skipOnboarding();
    await press('Додати ліки');
    expect(await screen.findByText(/не підбирає й не змінює дозування/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Дата завершення'), '01.01.2020');
    await press('Зберегти');
    expect(await screen.findByText('Вкажи назву.')).toBeOnTheScreen();
    expect(screen.getByText('Дата завершення не може бути раніше за початок.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Дозування')).toHaveDisplayValue('');
  });
});

describe('wellbeing and visits', () => {
  it('records wellbeing calmly and without conclusions', async () => {
    await skipOnboarding();
    await fireEvent.press(screen.getByRole('radio', { name: 'Відчуваю дискомфорт' }));
    expect(await screen.findByText('Записано о 14:00: Відчуваю дискомфорт')).toBeOnTheScreen();
    await press('Записати ще раз');
    await fireEvent.press(screen.getByRole('radio', { name: 'Погано' }));
    expect(await screen.findByText('Записано о 14:00: Погано')).toBeOnTheScreen();
    expect(screen.getByText(/звернися до свого лікаря/)).toBeOnTheScreen();
    expect(screen.queryByText(/нирк|діагноз:/i)).toBeNull();
  });

  it('shows the nearest upcoming visit on the home screen', async () => {
    await skipOnboarding();
    await press('Додати подію');
    await fireEvent.press(await screen.findByRole('radio', { name: 'УЗД' }));
    await fireEvent.changeText(screen.getByLabelText('Дата'), '20.03.2026');
    await fireEvent.changeText(screen.getByLabelText('Час'), '10:30');
    await fireEvent.changeText(screen.getByLabelText('Місце'), 'Поліклініка');
    await press('Зберегти');
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(screen.getByText('УЗД')).toBeOnTheScreen();

    await press('Додати подію');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Лабораторні аналізи' }));
    await fireEvent.changeText(screen.getByLabelText('Дата'), '13.03.2026');
    await press('Зберегти');
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(screen.getByText('Лабораторні аналізи')).toBeOnTheScreen();
    expect(screen.getByText('Ще заплановано: 1')).toBeOnTheScreen();
    expect(screen.getByText('Завтра')).toBeOnTheScreen();
  });
});

describe('local reminders', () => {
  it('explains before asking, schedules private texts and never duplicates', async () => {
    await skipOnboarding();
    await addMedication('Препарат Б', ['08:00']);
    expect(fakeScheduler.scheduled).toEqual([]);

    await goTo('/today/reminders');
    await fireEvent(await screen.findByLabelText('Питний режим'), 'valueChange', true);
    expect(await screen.findByText('Дозволити сповіщення?')).toBeOnTheScreen();
    expect(fakeScheduler.requests).toBe(0);
    await press('Дозволити');
    await settle();
    expect(fakeScheduler.requests).toBe(1);
    // 09:00–21:00 every 2 hours.
    expect(fakeScheduler.scheduled.map((n) => n.id).sort()).toEqual([
      'plyn-hydration-0900',
      'plyn-hydration-1100',
      'plyn-hydration-1300',
      'plyn-hydration-1500',
      'plyn-hydration-1700',
      'plyn-hydration-1900',
      'plyn-hydration-2100',
    ]);

    await fireEvent(screen.getByLabelText('Прийом ліків'), 'valueChange', true);
    await settle();
    const medication = fakeScheduler.scheduled.filter((n) => n.kind === 'medication');
    expect(medication.map((n) => n.id)).toEqual([expect.stringMatching(/^plyn-med-\d+-0800$/)]);
    // Medical details are hidden by default.
    expect(JSON.stringify(fakeScheduler.scheduled)).not.toContain('Препарат Б');
    expect(medication[0]!.body).toBe('Час для запланованого прийому');

    // Edit the schedule: replaced, not added to.
    await goTo('/today/medications');
    await press('Редагувати: Препарат Б');
    await press('Прибрати час 08:00');
    await fireEvent.changeText(screen.getByLabelText('Новий час'), '09:15');
    await press('Зберегти');
    await settle();
    const ids = fakeScheduler.scheduled.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => id.startsWith('plyn-med-'))).toEqual([expect.stringMatching(/^plyn-med-\d+-0915$/)]);

    // Quiet hours cover the late hydration reminder.
    await goTo('/today/reminders');
    await fireEvent.changeText(screen.getAllByLabelText('З')[1]!, '20:00');
    await press('Зберегти графік');
    await settle();
    expect(fakeScheduler.scheduled.map((n) => n.id)).not.toContain('plyn-hydration-2100');

    // Details only when the user turns them on.
    await fireEvent(screen.getByLabelText('Показувати подробиці в сповіщеннях'), 'valueChange', true);
    await settle();
    expect(fakeScheduler.scheduled.find((n) => n.kind === 'medication')!.body).toContain('Препарат Б');
  });

  it('cancels everything when the permission is revoked and says so', async () => {
    fakeScheduler.permission = { state: 'granted', canAskAgain: true };
    await skipOnboarding();
    await goTo('/today/reminders');
    await fireEvent(await screen.findByLabelText('Питний режим'), 'valueChange', true);
    await settle();
    expect(fakeScheduler.requests).toBe(0);
    expect(fakeScheduler.scheduled.length).toBe(7);

    fakeScheduler.permission = { state: 'denied', canAskAgain: false };
    await foreground();
    expect(fakeScheduler.scheduled).toEqual([]);
    expect(fakeScheduler.cancelCalls).toBeGreaterThan(0);
    expect(screen.getByText('Немає дозволу на сповіщення, тож нагадування не надходитимуть.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Відкрити налаштування' })).toBeOnTheScreen();
  });

  it('keeps the setting but schedules nothing when the user declines', async () => {
    await skipOnboarding();
    fakeScheduler.grantOnRequest = false;
    await goTo('/today/reminders');
    await fireEvent(await screen.findByLabelText('Питний режим'), 'valueChange', true);
    await press('Дозволити');
    await settle();
    expect(fakeScheduler.scheduled).toEqual([]);
    expect(screen.getByText('Немає дозволу на сповіщення, тож нагадування не надходитимуть.')).toBeOnTheScreen();
  });
});

describe('home personalization', () => {
  it('hides and reorders cards, keeping the choice after a restart', async () => {
    await skipOnboarding();
    const titles = () =>
      screen
        .getAllByRole('header')
        .map((h) => h.props.children)
        .filter((t): t is string => typeof t === 'string');
    expect(titles().indexOf('Питний режим')).toBeLessThan(titles().indexOf('Прийом ліків'));

    await press('Налаштувати картки');
    await press('Перемістити вище: Прийом ліків');
    await fireEvent(await screen.findByLabelText('Самопочуття'), 'valueChange', false);
    await settle();
    await goTo('/today');

    expect(titles().indexOf('Прийом ліків')).toBeLessThan(titles().indexOf('Питний режим'));
    expect(titles()).not.toContain('Самопочуття');

    await launchApp();
    await screen.findByText('Налаштувати картки');
    await settle();
    expect(titles().indexOf('Прийом ліків')).toBeLessThan(titles().indexOf('Питний режим'));
    expect(titles()).not.toContain('Самопочуття');
  });

  it('gives accessible names to the main actions', async () => {
    await skipOnboarding();
    const card = screen.getByLabelText(/^Випито сьогодні:/);
    expect(card).toBeOnTheScreen();
    for (const name of ['Додати 150 мл: Вода', 'Інший об’єм', 'Історія', 'Додати ліки', 'Додати подію', 'Налаштувати картки']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    for (const level of ['Добре', 'Нормально', 'Відчуваю дискомфорт', 'Погано']) {
      expect(screen.getByRole('radio', { name: level })).toBeOnTheScreen();
    }
    expect(within(screen.getByLabelText('Як ти сьогодні?')).getAllByRole('radio')).toHaveLength(4);
  });
});
