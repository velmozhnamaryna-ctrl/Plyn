/**
 * Onboarding flows over the real routes with encrypted storage.
 */
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';

import { createProfileRepository } from '@/data/repositories/profileRepository';
import { MEDICAL_DATABASE_NAME, openMedicalStore } from '@/data/secure/medicalStore';

import { cleanupEnv, currentEnv, launchApp, press, setupEnv } from './appHarness';
import { PLAINTEXT_HEADER } from './medicalTestDeps';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);

jest.setTimeout(20000);

beforeEach(() => setupEnv());
afterEach(async () => cleanupEnv());

const option = (name: string) => screen.findByRole(/radio|checkbox/, { name });

async function storedProfile() {
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await createProfileRepository(store.db).get();
  } finally {
    await store.db.closeAsync();
  }
}

async function expectStep(step: number, title: string) {
  expect(await screen.findByText(title)).toBeOnTheScreen();
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ min: 1, max: 6, now: step });
}

describe('onboarding', () => {
  it('can be completed fully and is not shown again', async () => {
    await launchApp();
    await expectStep(1, 'Турбота, що стає звичкою');
    await press('Почати');

    await expectStep(2, 'Що привело тебе до плину?');
    await fireEvent.press(await option('Камені утворюються повторно'));
    await press('Далі');

    await expectStep(3, 'Чи знаєш ти склад своїх каменів?');
    await fireEvent.press(await option('Кальцій-оксалатні'));
    await fireEvent.press(await option('Уратні'));
    await fireEvent.press(await option('Так, аналізом каменю'));
    await press('Далі');

    await expectStep(4, 'Чи є в тебе камені зараз?');
    await fireEvent.press(await option('Раніше були, зараз не виявлені'));
    await press('Далі');

    await expectStep(5, 'У чому тобі допомагати?');
    await fireEvent.press(await option('Стежити за питним режимом'));
    await fireEvent.press(await option('Зберігати аналізи та обстеження'));
    await press('Далі');

    await expectStep(6, 'Твій простір готовий');
    expect(screen.getByText('Усі відповіді можна змінити будь-коли в розділі «Профіль».')).toBeOnTheScreen();
    await press('Перейти на головну');

    expect(await screen.findByText('Налаштувати картки')).toBeOnTheScreen();
    expect(screen).toHavePathname('/today');
    expect(screen.getByText('Теми про твої камені')).toBeOnTheScreen();
    expect(screen.getByText('Кальцій-оксалатні — підтверджено аналізом')).toBeOnTheScreen();
    expect(screen.getByText('Питний режим')).toBeOnTheScreen();
    expect(screen.queryByText('Демонстраційний режим')).toBeNull();

    const profile = await storedProfile();
    expect(profile.visitReason).toBe('recurrent');
    expect(profile.history.composition).toMatchObject({
      types: ['calcium-oxalate', 'urate'],
      unknown: false,
      confirmation: 'lab',
    });
    expect(profile.history.currentStatus).toBe('past-not-detected');
    expect(profile.preferences.goals).toEqual(['hydration', 'records']);
    expect(currentEnv().header(MEDICAL_DATABASE_NAME)).not.toBe(PLAINTEXT_HEADER);

    await launchApp();
    expect(await screen.findByText('Налаштувати картки')).toBeOnTheScreen();
    expect(screen).toHavePathname('/today');
  });

  it('allows skipping every question and falls back to the general mode', async () => {
    await launchApp();
    await press('Почати');
    for (const title of [
      'Що привело тебе до плину?',
      'Чи знаєш ти склад своїх каменів?',
      'Чи є в тебе камені зараз?',
      'У чому тобі допомагати?',
    ]) {
      expect(await screen.findByText(title)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Далі' })).toBeNull();
      await press('Пропустити');
    }
    await press('Перейти на головну');
    expect(await screen.findByText('Заповни профіль')).toBeOnTheScreen();
    expect(screen.getByText(/Поки що ти бачиш загальні матеріали/)).toBeOnTheScreen();

    const profile = await storedProfile();
    expect(profile.visitReason).toBeUndefined();
    expect(profile.history.currentStatus).toBeUndefined();
    expect(profile.history.composition).toEqual({ types: [], unknown: false });
  });

  it('starts with nothing preselected', async () => {
    await launchApp();
    await press('Почати');
    await screen.findByText('Що привело тебе до плину?');
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    await press('Пропустити');
    await screen.findByText('Чи знаєш ти склад своїх каменів?');
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
  });

  it('makes «Не знаю» mutually exclusive with stone types', async () => {
    await launchApp();
    await press('Почати');
    await press('Пропустити');
    await screen.findByText('Чи знаєш ти склад своїх каменів?');

    await fireEvent.press(await option('Струвітні'));
    await fireEvent.press(await option('Цистинові'));
    expect(await option('Струвітні')).toBeChecked();
    expect(await option('Цистинові')).toBeChecked();
    expect(screen.getByText('Чи підтверджено склад лабораторним аналізом каменю?')).toBeOnTheScreen();

    await fireEvent.press(await option('Не знаю'));
    expect(await option('Не знаю')).toBeChecked();
    expect(await option('Струвітні')).not.toBeChecked();
    expect(await option('Цистинові')).not.toBeChecked();
    expect(screen.queryByText('Чи підтверджено склад лабораторним аналізом каменю?')).toBeNull();

    await fireEvent.press(await option('Інші'));
    expect(await option('Інші')).toBeChecked();
    expect(await option('Не знаю')).not.toBeChecked();

    await waitFor(async () =>
      expect((await storedProfile()).history.composition).toMatchObject({ types: ['other'], unknown: false }),
    );
  });

  it('goes back to previous screens keeping the answers', async () => {
    await launchApp();
    await press('Почати');
    await fireEvent.press(await option('Хочу займатися профілактикою'));
    await press('Далі');
    await screen.findByText('Чи знаєш ти склад своїх каменів?');

    await press('Назад');
    await expectStep(2, 'Що привело тебе до плину?');
    expect(await option('Хочу займатися профілактикою')).toBeChecked();

    await press('Назад');
    await expectStep(1, 'Турбота, що стає звичкою');
  });

  it('resumes at the saved step with saved answers after a restart', async () => {
    await launchApp();
    await press('Почати');
    await fireEvent.press(await option('Нещодавно виявили камені'));
    await press('Далі');
    await fireEvent.press(await option('Уратні'));
    await press('Далі');
    await expectStep(4, 'Чи є в тебе камені зараз?');

    await launchApp();
    await expectStep(4, 'Чи є в тебе камені зараз?');
    expect(screen).toHavePathname('/onboarding/current-status');

    await press('Назад');
    await expectStep(3, 'Чи знаєш ти склад своїх каменів?');
    expect(await option('Уратні')).toBeChecked();
    await press('Назад');
    expect(await option('Нещодавно виявили камені')).toBeChecked();
  });

  it('exposes accessible names for all actions and the progress', async () => {
    await launchApp();
    await press('Почати');
    await screen.findByText('Що привело тебе до плину?');
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('progressbar', { name: 'Крок 2 з 6' })).toBeOnTheScreen();
    for (const button of screen.getAllByRole('button')) {
      expect(button.props.accessibilityLabel ?? within(button).queryAllByText(/\S/).length).toBeTruthy();
    }
    expect(screen.getByRole('header', { name: 'Що привело тебе до плину?' })).toBeOnTheScreen();
  });
});

describe('demo mode', () => {
  it('works without protected storage and keeps nothing after a restart', async () => {
    setupEnv({ probe: false });
    await launchApp();
    await press('Почати');
    expect(await screen.findByText('Демонстраційний режим')).toBeOnTheScreen();
    await fireEvent.press(await option('Поки просто цікавлюся'));
    await press('Далі');
    await screen.findByText('Чи знаєш ти склад своїх каменів?');
    expect(currentEnv().header(MEDICAL_DATABASE_NAME)).toBeNull();

    await launchApp();
    // Onboarding progress was in memory only: start from the beginning.
    await expectStep(1, 'Турбота, що стає звичкою');
  });
});
