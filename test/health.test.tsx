/**
 * «Моє здоров’я»: stones and measurements, the schematic map, examinations,
 * laboratory results, the symptom diary, treatment and personal data
 * deletion — over the real routes with encrypted storage and a fixed clock.
 * All values are synthetic.
 */
import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import type { SqlExecutor } from '@/data/db/executor';
import { createAttachmentRepository, createExaminationRepository } from '@/data/repositories/healthRecordRepository';
import { createLabRepository } from '@/data/repositories/labRepository';
import { createStoneRepository } from '@/data/repositories/stoneRepository';
import { createSymptomRepository } from '@/data/repositories/symptomRepository';
import { createWellbeingRepository } from '@/data/repositories/wellbeingRepository';
import { openMedicalStore } from '@/data/secure/medicalStore';
import { clock } from '@/services/clock';

import { cleanupEnv, currentEnv, launchApp, press, setupEnv } from './appHarness';
import { fakeScheduler } from './fakeNotifications';

jest.mock('@/data/db/appDatabase', () => jest.requireActual('./appHarness').appDatabaseMock);
jest.mock('@/data/secure/expoMedicalDeps', () => jest.requireActual('./appHarness').medicalDepsMock);

jest.setTimeout(30000);

const fetchSpy = jest.fn(() => Promise.reject(new Error('offline')));
const realFetch = global.fetch;
const NOW = new Date(2026, 2, 12, 14, 0); // Thursday, 12 March 2026, 14:00 local time

beforeEach(() => {
  setupEnv();
  fakeScheduler.reset();
  fetchSpy.mockClear();
  global.fetch = fetchSpy as unknown as typeof fetch;
  jest.spyOn(clock, 'now').mockImplementation(() => new Date(NOW));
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

async function stored<T>(read: (db: SqlExecutor) => Promise<T>): Promise<T> {
  await settle();
  const store = await openMedicalStore(currentEnv().deps);
  try {
    return await read(store.db);
  } finally {
    await store.db.closeAsync();
  }
}

const ACKNOWLEDGE = 'Зрозуміло, вноситиму лише вигадані дані';

async function finishOnboarding() {
  await launchApp();
  await press('Почати');
  for (let i = 0; i < 4; i++) await press('Пропустити');
  await press('Перейти на головну');
  await screen.findByText('Налаштувати картки');
}

/** Onboarding plus the one-time test-data acknowledgement of this section. */
async function skipOnboarding() {
  await finishOnboarding();
  await act(async () => router.navigate('/health' as never));
  await press(ACKNOWLEDGE);
  await screen.findByRole('button', { name: 'Мої камені' });
  await act(async () => router.navigate('/' as never));
  await screen.findByText('Налаштувати картки');
}

async function goTo(url: string) {
  await act(async () => router.navigate(url as never));
  await settle();
}

async function type(label: string | RegExp, value: string) {
  await fireEvent.changeText(await screen.findByLabelText(label), value);
}

/** Presses the last matching button (dialogs render after the form). */
async function pressLast(name: string | RegExp) {
  const buttons = await screen.findAllByRole('button', { name });
  await fireEvent.press(buttons[buttons.length - 1]!);
  await settle();
}

async function choose(name: string) {
  await fireEvent.press(await screen.findByRole('radio', { name }));
}

async function save() {
  await press('Зберегти');
  await settle();
}

describe('health home', () => {
  it('shows the sections, clear empty states and the emergency entry', async () => {
    await skipOnboarding();
    await goTo('/health');
    for (const name of ['Мої камені', 'Обстеження', 'Аналізи', 'Симптоми', 'Лікування']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByText('Медична історія поки порожня')).toBeOnTheScreen();
    expect(screen.getByText(/Запланованих обстежень немає/)).toBeOnTheScreen();

    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await press('Що робити в невідкладній ситуації');
    await press('Зателефонувати 103');
    expect(open).toHaveBeenCalledWith('tel:103');
    expect(screen.getByRole('button', { name: 'Зателефонувати 103' }).props.accessibilityHint).toBe('Швидка медична допомога');
    await press('Зателефонувати 112');
    expect(open).toHaveBeenLastCalledWith('tel:112');
    expect(screen.getByText(/не оцінює, наскільки небезпечний стан/)).toBeOnTheScreen();
    expect(screen.getByText(/після перевірки лікарями/)).toBeOnTheScreen();
  });

  it('lists the nearest planned examination from «Сьогодні»', async () => {
    await skipOnboarding();
    await press('Додати подію');
    await choose('УЗД');
    await type('Дата', '20.03.2026');
    await save();
    await goTo('/health');
    expect(screen.getByText('Найближчі обстеження та візити')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /УЗД/ })).toBeOnTheScreen();
  });
});

describe('stones', () => {
  it('saves a stone with unknown values and shows them as not specified', async () => {
    await skipOnboarding();
    await goTo('/health/stones');
    expect(screen.getByText(/Камені ще не внесено/)).toBeOnTheScreen();
    await press('Додати камінь');
    await save();
    expect(screen.getByText('Обери статус. Якщо не знаєш — «Статус невідомий».')).toBeOnTheScreen();
    await choose('Статус невідомий');
    await save();

    const [stone] = await stored((db) => createStoneRepository(db).list());
    expect(stone).toMatchObject({ status: 'unknown', location: {}, composition: { types: [], unknown: false } });
    expect(stone?.detectedOn).toBeUndefined();

    await press(/^1\. Камінь 1/);
    expect(await screen.findByLabelText('Локалізація: не вказано')).toBeOnTheScreen();
    expect(screen.getByLabelText('Дата виявлення: не вказано')).toBeOnTheScreen();
    expect(screen.getByText('Вимірювань ще немає')).toBeOnTheScreen();
  });

  it('places the stone on the correct side and keeps the measurement history as entered', async () => {
    await skipOnboarding();
    await goTo('/health/stones');
    await press('Додати камінь');
    await type('Дата виявлення', '01.02.2026');
    await press('Нирка');
    await press('Ліва');
    await press('Нижня група чашечок');
    await type('Вимір 1, мм', '6,5');
    await type('Вимір 2, мм', '4');
    await press('УЗД');
    await press('Кальцій-оксалатні');
    await press('Аналіз складу каменя');
    await choose('Виявлений обстеженням');
    await save();

    // The patient's left kidney is drawn on the viewer's right.
    expect(await screen.findByLabelText(/Позначок: 1/)).toBeOnTheScreen();
    expect(screen.getByText(/твій правий бік — ліворуч на схемі/)).toBeOnTheScreen();
    expect(screen.getByText(/не результат обстеження/)).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: /^1\. Камінь 1/ });
    expect(row.props.accessibilityLabel).toContain('Ліва нирка, нижня група чашечок');
    expect(row.props.accessibilityLabel).toContain('6,5 × 4 мм');

    const stoneId = (await stored((db) => createStoneRepository(db).list()))[0]!.id;
    const [first] = await stored((db) => createStoneRepository(db).measurements());
    expect(first).toMatchObject({ date: '2026-02-01', dimensionsMm: [6.5, 4], method: 'ultrasound', stoneId, linkCertainty: 'confirmed' });

    // A later measurement, unlinked first.
    await press('Додати вимірювання');
    await type('Дата вимірювання', '10.03.2026');
    await type('Вимір 1, мм', '5');
    await save();
    expect(await screen.findByText('Вимірювання без каменя')).toBeOnTheScreen();
    let list = await stored((db) => createStoneRepository(db).measurements());
    expect(list.find((m) => m.date === '2026-03-10')?.stoneId).toBeUndefined();

    // Linking needs an explicit choice and a confirmation.
    await press(/^5 мм · 10\.03\.2026/);
    await choose('Камінь 1');
    await save();
    expect(screen.getByText('Обери, наскільки ти впевнена чи впевнений у зв’язку.')).toBeOnTheScreen();
    await choose('Ймовірно той самий (не підтверджено)');
    await press('Зберегти');
    expect(await screen.findByText('Пов’язати вимірювання з каменем?')).toBeOnTheScreen();
    await pressLast('Скасувати');
    list = await stored((db) => createStoneRepository(db).measurements());
    expect(list.find((m) => m.date === '2026-03-10')?.stoneId).toBeUndefined();

    await press('Зберегти');
    await pressLast('Пов’язати');
    list = await stored((db) => createStoneRepository(db).measurements());
    expect(list.find((m) => m.date === '2026-03-10')).toMatchObject({ stoneId, linkCertainty: 'probable' });

    await goTo(`/health/stones/${stoneId}`);
    expect(await screen.findByText('Історія вимірювань')).toBeOnTheScreen();
    expect(screen.getByText('5 мм')).toBeOnTheScreen();
    expect(screen.getByText('6,5 × 4 мм')).toBeOnTheScreen();
    expect(screen.getByText('ймовірно той самий')).toBeOnTheScreen();
    // No conclusions about growth, passage or disappearance.
    expect(screen.queryByText(/виріс|зменшився|збільшився|відійде|ймовірність відходження/i)).toBeNull();
  });

  it('lists stones without enough location data instead of guessing a place', async () => {
    await skipOnboarding();
    await goTo('/health/stones');
    await press('Додати камінь');
    await press('Нирка');
    await choose('Виявлений обстеженням');
    await save();
    expect(await screen.findByLabelText(/Позначок немає/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Без позначки на схемі: не вказано сторону/ })).toBeOnTheScreen();
  });

  it('deletes a stone but keeps its measurements and examinations', async () => {
    await skipOnboarding();
    await goTo('/health/stones/edit');
    await press('Сечовий міхур');
    await type('Дата виявлення', '01.03.2026');
    await type('Вимір 1, мм', '8');
    await choose('Виявлений обстеженням');
    await save();
    const stoneId = (await stored((db) => createStoneRepository(db).list()))[0]!.id;

    await goTo('/health/examinations/edit');
    await press('КТ');
    await type('Дата', '01.03.2026');
    await type('Висновок', 'Синтетичний висновок');
    await press('Камінь 1');
    expect(screen.getByText(/Прикріплення PDF і фото документів поки недоступне/)).toBeOnTheScreen();
    await save();
    expect((await stored((db) => createExaminationRepository(db).list()))[0]?.stoneIds).toEqual([stoneId]);

    await goTo(`/health/stones/edit?id=${stoneId}`);
    await press('Видалити камінь');
    await pressLast('Видалити камінь');
    expect(await stored((db) => createStoneRepository(db).list())).toEqual([]);
    const [measurement] = await stored((db) => createStoneRepository(db).measurements());
    expect(measurement).toMatchObject({ dimensionsMm: [8] });
    expect(measurement?.stoneId).toBeUndefined();
    const [exam] = await stored((db) => createExaminationRepository(db).list());
    expect(exam).toMatchObject({ conclusion: 'Синтетичний висновок', stoneIds: [] });
  });
  it('shows an examination where its measurements were then, after edits and deletions', async () => {
    await skipOnboarding();
    const ids = await stored(async (db) => {
      const stones = createStoneRepository(db);
      const exams = createExaminationRepository(db);
      const composition = { types: [], unknown: false };
      const a = await stones.save({ location: { side: 'left', site: 'kidney', zone: 'lower-calyx' }, composition, status: 'detected' });
      const b = await stones.save({ location: { side: 'right', site: 'kidney' }, composition, status: 'detected' });
      const exam = await exams.save({ kind: 'ultrasound', date: '2026-01-10', stoneIds: [a, b] });
      await stones.saveMeasurement({
        date: '2026-01-10',
        dimensionsMm: [6],
        location: { side: 'left', site: 'kidney', zone: 'lower-calyx' },
        stoneId: a,
        linkCertainty: 'confirmed',
        examinationId: exam,
      });
      // Later the card is edited: the stone moved and passed.
      await stones.save({ location: { side: 'left', site: 'ureter', zone: 'lower' }, composition, status: 'passed' }, a);
      return { a, b, exam };
    });

    await launchApp(`/health/stones/map?examinationId=${ids.exam}`);
    const marker = await screen.findByRole('button', { name: /^1\. Камінь 1/ });
    expect(marker.props.accessibilityLabel).toContain('Ліва нирка, нижня група чашечок');
    expect(marker.props.accessibilityLabel).toContain('Поточний статус картки: Відійшов самостійно');
    expect(screen.getByLabelText(/Позначок: 1/)).toBeOnTheScreen();
    expect(screen.getByText('Пов’язані з обстеженням, але без вимірювання')).toBeOnTheScreen();
    expect(screen.getByText('Камінь 2')).toBeOnTheScreen();

    // Deleting the first stone keeps its measurement; the second keeps its title.
    await stored((db) => createStoneRepository(db).remove(ids.a));
    await launchApp(`/health/stones/map?examinationId=${ids.exam}`);
    expect(await screen.findByRole('button', { name: /Вимірювання без каменя, 6 мм/ })).toBeOnTheScreen();
    expect(screen.getByText('Камінь 2')).toBeOnTheScreen();

    // A deleted examination falls back to the current records.
    await stored((db) => createExaminationRepository(db).remove(ids.exam));
    await launchApp(`/health/stones/map?examinationId=${ids.exam}`);
    const current = await screen.findByRole('button', { name: /^1\. Камінь 2/ });
    expect(current.props.accessibilityLabel).toContain('Права нирка');
    expect(screen.getByRole('button', { name: 'Поточні записи', selected: true })).toBeOnTheScreen();
  });
});

describe('examinations', () => {
  it('records an examination, edits it and shows it on the home screen', async () => {
    await skipOnboarding();
    await goTo('/health/examinations');
    expect(screen.getByText(/Журнал обстежень порожній/)).toBeOnTheScreen();
    await press('Додати обстеження');
    await save();
    expect(screen.getByText('Обери тип обстеження.')).toBeOnTheScreen();
    await press('УЗД');
    await type('Дата', '13.03.2026');
    await save();
    expect(screen.getByText('Ця дата ще не настала.')).toBeOnTheScreen();
    await type('Дата', '05.03.2026');
    await type('Медичний заклад', 'Синтетична клініка');
    await type('Рекомендації лікаря', 'Синтетична рекомендація');
    await save();

    await press(/^05\.03\.2026\. УЗД/);
    expect(await screen.findByLabelText('Рекомендації лікаря: Синтетична рекомендація')).toBeOnTheScreen();
    await press('Редагувати');
    await type('Висновок', 'Синтетичний висновок');
    await save();
    expect(await screen.findByLabelText('Висновок: Синтетичний висновок')).toBeOnTheScreen();

    await goTo('/health');
    expect(screen.getByRole('button', { name: /Обстеження · 05\.03\.2026\. УЗД/ })).toBeOnTheScreen();
  });
});

describe('labs', () => {
  it('keeps raw values and units, charts each unit separately and never interprets', async () => {
    await skipOnboarding();
    await goTo('/health/labs/result');
    await press('Креатинін');
    await type('Дата аналізу', '01.01.2026');
    await type('Значення', '80');
    await type('Одиниці вимірювання', 'мкмоль/л');
    await type('Референтний діапазон лабораторії', '62–106');
    await save();

    const indicator = (await stored((db) => createLabRepository(db).indicators()))[0]!;
    expect(indicator).toMatchObject({ name: 'Креатинін', category: 'blood', specimen: 'blood' });
    for (const [date, value, unit] of [
      ['01.02.2026', '1,1', 'мг/дл'],
      ['01.03.2026', '85', 'мкмоль/л'],
      ['02.03.2026', '<5', ''],
    ] as const) {
      await goTo(`/health/labs/${indicator.id}`);
      await press('Додати результат');
      await type('Дата аналізу', date);
      await type('Значення', value);
      await type('Одиниці вимірювання', unit);
      await save();

    }

    const results = await stored((db) => createLabRepository(db).results());
    expect([...results].sort((a, b) => (a.date < b.date ? 1 : -1)).map((r) => [r.date, r.value, r.unit])).toEqual([
      ['2026-03-02', { raw: '<5' }, undefined],
      ['2026-03-01', { raw: '85', number: 85 }, 'мкмоль/л'],
      ['2026-02-01', { raw: '1,1', number: 1.1 }, 'мг/дл'],
      ['2026-01-01', { raw: '80', number: 80 }, 'мкмоль/л'],
    ]);

    await goTo(`/health/labs/${indicator.id}`);
    expect(await screen.findByText('Графік, мкмоль/л')).toBeOnTheScreen();
    expect(screen.getByText('Графік, мг/дл')).toBeOnTheScreen();
    expect(screen.getByLabelText('Графік «Креатинін», мкмоль/л: 2 значень. Значення перелічено нижче.')).toBeOnTheScreen();
    expect(screen.getAllByText(/Для графіка потрібно щонайменше два/).length).toBeGreaterThan(0);
    expect(screen.getByText(/плин не перераховує одиниці/)).toBeOnTheScreen();
    expect(screen.getByText('Референс лабораторії: 62–106')).toBeOnTheScreen();
    expect(screen.queryByText(/норма|підвищен|знижен|відхилен/i)).toBeNull();
  });

  it('keeps specimens and methods apart and locks the specimen once results exist', async () => {
    await skipOnboarding();
    await goTo('/health/labs/result');
    await press('Креатинін');
    await press('Сироватка крові');
    await type('Дата аналізу', '01.01.2026');
    await type('Значення', '80');
    await type('Одиниці вимірювання', 'мкмоль/л');
    await type('Метод дослідження', 'Яффе');
    await save();
    // The same catalogue indicator in whole blood is a separate indicator.
    await goTo('/health/labs/result');
    await press('Креатинін');
    await press('Кров');
    await type('Дата аналізу', '02.01.2026');
    await type('Значення', '82');
    await type('Одиниці вимірювання', 'мкмоль/л');
    await save();

    const indicators = await stored((db) => createLabRepository(db).indicators());
    expect(indicators.map((i) => [i.name, i.specimen]).sort()).toEqual([
      ['Креатинін', 'blood'],
      ['Креатинін', 'serum'],
    ]);
    const serum = indicators.find((i) => i.specimen === 'serum')!;
    for (const [date, value, method] of [
      ['01.02.2026', '84', 'Яффе'],
      ['01.03.2026', '86', 'ферментативний'],
      ['02.03.2026', '88', 'ферментативний'],
    ] as const) {
      await goTo(`/health/labs/${serum.id}`);
      await press('Додати результат');
      await type('Дата аналізу', date);
      await type('Значення', value);
      await type('Одиниці вимірювання', 'мкмоль/л');
      await type('Метод дослідження', method);
      await save();
    }
    await goTo(`/health/labs/${serum.id}`);
    expect(await screen.findByLabelText('Графік «Креатинін», мкмоль/л, метод: Яффе: 2 значень. Значення перелічено нижче.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Графік «Креатинін», мкмоль/л, метод: ферментативний: 2 значень. Значення перелічено нижче.')).toBeOnTheScreen();
    expect(screen.queryByText(/82/)).toBeNull(); // the whole-blood result is not on this chart

    await goTo(`/health/labs/indicator?id=${serum.id}`);
    expect(await screen.findByText(/категорію й тип зразка змінити не можна/)).toBeOnTheScreen();
  });

  it('creates a custom indicator and refuses duplicates', async () => {
    await skipOnboarding();
    await goTo('/health/labs/indicator');
    await type('Назва показника', 'Синтетичний показник');
    await save();
    await goTo('/health/labs/indicator');
    await type('Назва показника', 'синтетичний показник');
    await save();
    expect(screen.getByText('Такий показник уже є.')).toBeOnTheScreen();
    expect(await stored((db) => createLabRepository(db).indicators())).toHaveLength(1);
  });
});

describe('symptom diary', () => {
  it('shares wellbeing marks with «Сьогодні» without duplicates', async () => {
    await skipOnboarding();
    // A quick mark on «Сьогодні».
    await fireEvent.press(screen.getByRole('radio', { name: 'Нормально' }));
    await settle();

    await goTo('/health/symptoms/edit');
    await type('Час', '13:30');
    await press('0 — болю немає');
    await press('Лівий бік, поперек');
    await press('1–3 години');
    await press('Нудота');
    await choose('Погано');
    await save();

    await goTo('/health/symptoms');
    const diary = screen.getByText(/Біль: 0 — немає/);
    expect(diary).toBeOnTheScreen();
    expect(screen.getByText('Самопочуття: Погано')).toBeOnTheScreen();
    expect(screen.getByText(/Самопочуття \(з «Сьогодні»\)/)).toBeOnTheScreen();
    expect(screen.getByText('Нормально')).toBeOnTheScreen();
    expect(screen.getByText('Невідкладна допомога')).toBeOnTheScreen();

    const wellbeing = await stored((db) => createWellbeingRepository(db).inRange('2026-03-12', '2026-03-12'));
    expect(wellbeing.map((w) => [w.level, w.time, w.symptomEntryId !== undefined])).toEqual([
      ['bad', '13:30', true],
      ['okay', '14:00', false],
    ]);
    const [entry] = await stored((db) => createSymptomRepository(db).list());
    expect(entry).toMatchObject({ pain: 0, locations: ['left-flank'], duration: '1-3h', symptoms: ['nausea'] });

    // The diary mark is visible on «Сьогодні» too.
    await goTo('/today/wellbeing');
    expect(await screen.findByText('Погано')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Відкрити щоденник симптомів' })).toBeOnTheScreen();

    // Deleting the entry removes its mark, not the quick one.
    await goTo(`/health/symptoms/edit?id=${entry!.id}`);
    await press('Видалити запис');
    await pressLast('Видалити запис');
    const left = await stored((db) => createWellbeingRepository(db).inRange('2026-03-12', '2026-03-12'));
    expect(left.map((w) => w.level)).toEqual(['okay']);
  });

  it('keeps pain unspecified unless chosen and rejects future times', async () => {
    await skipOnboarding();
    await goTo('/health/symptoms/edit');
    await type('Час', '15:00');
    await save();
    expect(screen.getByText('Цей час ще не настав.')).toBeOnTheScreen();
    await type('Час', '09:00');
    await save();
    const [entry] = await stored((db) => createSymptomRepository(db).list());
    expect(entry?.pain).toBeUndefined();
    await goTo('/health/symptoms');
    expect(screen.getByText('Біль: не вказано')).toBeOnTheScreen();
  });
});

describe('treatment', () => {
  it('reuses medicines from «Сьогодні» and records procedures', async () => {
    await skipOnboarding();
    await press('Додати ліки');
    await type('Назва', 'Синтетичний препарат');
    await save();
    await goTo('/health/treatment');
    expect(await screen.findByText('Синтетичний препарат')).toBeOnTheScreen();

    await press('Додати процедуру');
    await press('Стентування');
    await type('Дата', '20.02.2026');
    await press('Права');
    await type('Результат', 'Синтетичний результат');
    await save();
    expect(await screen.findByText('Стентування')).toBeOnTheScreen();
    expect(screen.getByText('20.02.2026 · Права')).toBeOnTheScreen();
  });
});

describe('summary', () => {
  it('shows the entered records without conclusions', async () => {
    await skipOnboarding();
    await goTo('/health/symptoms/edit');
    await type('Час', '10:00');
    await press('7');
    await save();
    await goTo('/health/summary');
    expect(await screen.findByText('Записів: 1')).toBeOnTheScreen();
    expect(screen.getByText('Найвища внесена інтенсивність болю: 7 з 10')).toBeOnTheScreen();
    expect(screen.queryByText(/безпечн|ризик|діагноз:/i)).toBeNull();
  });
});

describe('restart and deletion', () => {
  it('keeps records after a restart and deletes all of them with the personal data', async () => {
    await skipOnboarding();
    await goTo('/health/stones/edit');
    await choose('Відійшов самостійно');
    await save();
    await goTo('/health/labs/result');
    await press('Сечовина');
    await type('Значення', '5');
    await save();
    await goTo('/health/symptoms/edit');
    await choose('Добре');
    await save();
    await goTo('/health/treatment/procedure');
    await press('Дроблення каменя');
    await type('Дата', '01.03.2026');
    await save();
    await goTo('/health/examinations/edit');
    await press('Рентген');
    await save();
    const examId = (await stored((db) => createExaminationRepository(db).list()))[0]!.id;
    await stored((db) =>
      createAttachmentRepository(db, undefined, { allowUploads: true }).add('examination', examId, {
        fileName: 'synthetic.pdf',
        mimeType: 'application/pdf',
        data: new Uint8Array([37, 80, 68, 70]),
      }),
    );

    await launchApp('/health');
    expect(await screen.findByRole('button', { name: /^Камінь\. Камінь 1/ })).toBeOnTheScreen();

    await goTo('/profile/privacy');
    await press('Видалити мої дані');
    await press('Видалити');
    expect(await screen.findByText('Турбота, що стає звичкою')).toBeOnTheScreen();

    const counts = await stored(async (db) => {
      const tables = [
        'stones',
        'stone_measurements',
        'examinations',
        'examination_stones',
        'lab_indicators',
        'lab_results',
        'symptom_logs',
        'procedures',
        'procedure_stones',
        'attachments',
        'wellbeing_logs',
      ];
      const out: Record<string, number> = {};
      for (const table of tables) {
        const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []);
        out[table] = row?.n ?? -1;
      }
      return out;
    });
    expect(Object.values(counts).every((n) => n === 0)).toBe(true);
    expect(fakeScheduler.scheduled).toEqual([]);
  });

  it('asks to use only invented data before the section opens, also via deep links', async () => {
    await finishOnboarding();
    expect(screen.getByText('Тестова версія')).toBeOnTheScreen();
    await goTo('/health/labs/result');
    expect(screen.queryByLabelText('Значення')).toBeNull();
    expect(await screen.findByText(/вноси лише вигадані дані/)).toBeOnTheScreen();
    expect(await stored((db) => db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM health_preferences', []))).toEqual({ n: 0 });
    await press(ACKNOWLEDGE);
    expect(await screen.findByLabelText('Значення')).toBeOnTheScreen();

    // Remembered after a restart; the test-build notice stays on screen.
    await launchApp('/health');
    expect(await screen.findByRole('button', { name: 'Мої камені' })).toBeOnTheScreen();
    expect(screen.getByText('Тестова версія')).toBeOnTheScreen();
  });

  it('gives accessible names to the map alternative and section links', async () => {
    await skipOnboarding();
    await goTo('/health/stones');
    await press('Додати камінь');
    await press('Сечовід');
    await press('Права');
    await choose('Виявлений обстеженням');
    await save();
    const list = screen.getByRole('button', { name: /^1\. Камінь 1\. Правий сечовід\. місце в органі не уточнено/ });
    expect(within(list).getByText('1. Камінь 1')).toBeOnTheScreen();
  });
});
