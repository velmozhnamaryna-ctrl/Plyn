/**
 * All user-facing text of the app, in Ukrainian, addressing the user as «ти».
 * Keep medical wording neutral: the app informs and organizes; it does not
 * diagnose, prescribe treatment, estimate risk or restrict food.
 */
import type {
  CompositionConfirmation,
  CurrentStoneStatus,
  HelpGoal,
  Recurrence,
  StoneType,
  VisitReason,
} from '@/types/profile';
import type { DemoReason } from '@/types/medical';

import { care } from './ukCare';
import { health as myHealth } from './ukHealth';

export const uk = {
  app: {
    name: 'плин',
    slogan: 'Турбота, що стає звичкою',
    disclaimer:
      'плин має інформаційний характер і не замінює консультацію лікаря. Застосунок не ставить діагнозів і не призначає лікування.',
    doctorPriority: 'Рекомендації твого лікаря завжди мають пріоритет над загальною інформацією в застосунку.',
  },
  launch: {
    loading: 'Завантаження…',
    errorTitle: 'Не вдалося підготувати застосунок',
    errorMessage: 'Сталася помилка під час відкриття сховища на пристрої.',
    retry: 'Спробувати ще раз',
    unreadableTitle: 'Не вдалося відкрити захищені дані',
    unreadableMessage:
      'Ключ шифрування на цьому пристрої не підходить до збережених даних. Так буває після відновлення з резервної копії. Без ключа ці дані прочитати неможливо.',
    unreadableReset: 'Видалити захищені дані',
    unreadableDialogTitle: 'Видалити захищені дані?',
    unreadableDialogMessage:
      'Зашифровані дані профілю буде видалено назавжди, і ти почнеш спочатку. Відновити їх не вийде.',
  },
  demoMode: {
    title: 'Демонстраційний режим',
    message:
      'На цьому пристрої захищене сховище недоступне, тому твої відповіді зберігаються лише до закриття застосунку.',
    reasons: {
      'cipher-unavailable': 'Ця збірка застосунку не підтримує шифрування бази даних (наприклад, Expo Go).',
      'secure-store-unavailable': 'На цій платформі немає захищеного сховища ключів (наприклад, у браузері).',
      'encryption-not-verified': 'Не вдалося підтвердити, що база даних справді зашифрована.',
      'open-failed': 'Не вдалося відкрити захищене сховище.',
    } satisfies Record<DemoReason, string>,
  },
  welcome: {
    intro:
      'Тут ти зможеш упорядкувати свою медичну історію, стежити за щоденними звичками та більше дізнаватися про харчування і сечокам’яну хворобу.',
    start: 'Почати',
    noAccount: 'Без реєстрації. Дані залишаються на твоєму пристрої.',
    startError: 'Не вдалося зберегти. Спробуй ще раз.',
  },
  onboarding: {
    progress: (step: number, total: number) => `Крок ${step} з ${total}`,
    back: 'Назад',
    next: 'Далі',
    skip: 'Пропустити',
    skipHint: 'Можна пропустити й заповнити пізніше в профілі',
    saveError: 'Не вдалося зберегти відповідь. Спробуй ще раз.',
    reason: {
      title: 'Що привело тебе до плину?',
      subtitle: 'Обери один варіант.',
      options: {
        'recently-diagnosed': 'Нещодавно виявили камені',
        recurrent: 'Камені утворюються повторно',
        'after-procedure': 'Я після дроблення або операції',
        prevention: 'Хочу займатися профілактикою',
        curious: 'Поки просто цікавлюся',
      } satisfies Record<VisitReason, string>,
    },
    composition: {
      title: 'Чи знаєш ти склад своїх каменів?',
      subtitle: 'Можна обрати кілька варіантів.',
      confirmationTitle: 'Чи підтверджено склад лабораторним аналізом каменю?',
    },
    currentStatus: {
      title: 'Чи є в тебе камені зараз?',
      subtitle: 'Обери один варіант.',
    },
    goals: {
      title: 'У чому тобі допомагати?',
      subtitle: 'Обери все, що тобі важливо. Це впливає лише на те, що ти бачитимеш першим.',
    },
    done: {
      title: 'Твій простір готовий',
      settingsNote: 'Усі відповіді можна змінити будь-коли в розділі «Профіль».',
      limitsTitle: 'Що варто знати',
      limits: [
        'плин допомагає впорядковувати інформацію та звички.',
        'Він не ставить діагнозів, не призначає лікування й не оцінює ризики.',
        'Рекомендації твого лікаря завжди мають пріоритет.',
      ],
      goHome: 'Перейти на головну',
    },
  },
  options: {
    stoneTypes: {
      'calcium-oxalate': 'Кальцій-оксалатні',
      urate: 'Уратні',
      'calcium-phosphate': 'Кальцій-фосфатні',
      struvite: 'Струвітні',
      cystine: 'Цистинові',
      other: 'Інші',
    } satisfies Record<StoneType, string>,
    unknownComposition: 'Не знаю',
    confirmation: {
      lab: 'Так, аналізом каменю',
      'not-lab': 'Ні',
      unsure: 'Не пам’ятаю',
    } satisfies Record<CompositionConfirmation, string>,
    currentStatus: {
      'confirmed-present': 'Так, підтверджено обстеженням',
      'past-not-detected': 'Раніше були, зараз не виявлені',
      unknown: 'Не знаю',
    } satisfies Record<CurrentStoneStatus, string>,
    recurrence: {
      none: 'Не було',
      once: 'Один раз',
      several: 'Кілька разів',
      unknown: 'Не знаю',
    } satisfies Record<Recurrence, string>,
    goals: {
      hydration: 'Стежити за питним режимом',
      nutrition: 'Розбиратися в харчуванні',
      records: 'Зберігати аналізи та обстеження',
      medications: 'Пам’ятати про призначені ліки',
      symptoms: 'Відстежувати симптоми',
      learning: 'Більше дізнаватися про СКХ',
    } satisfies Record<HelpGoal, string>,
  },
  tabs: {
    today: 'Сьогодні',
    nutrition: 'Харчування',
    health: 'Здоров’я',
    knowledge: 'Знання',
    profile: 'Профіль',
  },
  today: {
    generalMode: 'Поки що ти бачиш загальні матеріали. Заповни профіль — і плин покаже те, що стосується саме тебе.',
    allHidden: 'Усі картки приховано. Їх можна повернути в налаштуваннях карток.',
    soon: 'Розділ готується',
    descriptions: {
      'complete-profile': 'Так плин краще зрозуміє, які матеріали та функції тобі корисні. Усі поля необов’язкові.',
      nutrition: 'Матеріали про харчування з’являться в розділі «Харчування».',
      'stone-topics': 'Матеріали про ці типи каменів з’являться в розділі «Знання».',
      learning: 'Матеріали з основами з’являться в розділі «Знання».',
    },
    confirmedLabel: 'підтверджено аналізом',
    unconfirmedLabel: 'не підтверджено аналізом',
    openProfile: 'Відкрити профіль',
  },
  nutrition: {
    emptyTitle: 'Матеріали про харчування готуються',
    emptyDescription: 'Згодом тут з’являться матеріали про харчування, підготовлені з опорою на джерела.',
  },
  knowledge: {
    emptyTitle: 'Статей поки немає',
    emptyDescription: 'Розділ із матеріалами про сечокам’яну хворобу з’явиться згодом.',
  },
  profile: {
    greeting: (name: string) => `Привіт, ${name}!`,
    subtitle: 'Усі поля необов’язкові. Заповнюй лише те, чим хочеш поділитися.',
    sectionData: 'Мій профіль',
    personal: 'Особисті дані',
    history: 'Історія СКХ',
    context: 'Медичний контекст',
    sectionSettings: 'Налаштування',
    goals: 'Цілі',
    reminders: 'Нагадування',
    homeCards: 'Головний екран',
    privacy: 'Конфіденційність і дані',
    about: 'Про застосунок',
    sectionDeveloper: 'Для розробки',
    components: 'Компоненти інтерфейсу',
    notFilled: 'Не заповнено',
    filled: (count: number) => `Заповнено полів: ${count}`,
    goalsCount: (count: number) => (count === 0 ? 'Не обрано' : `Обрано: ${count}`),
  },
  forms: {
    save: 'Зберегти',
    saved: 'Збережено',
    saveError: 'Не вдалося зберегти. Спробуй ще раз.',
    fixErrors: 'Перевір поля з помилками.',
    optional: 'необов’язково',
    clear: 'Очистити',
    errors: {
      'not-a-number': 'Введи число.',
      'not-an-integer': 'Введи ціле число.',
      'out-of-range': 'Схоже на помилку введення. Перевір значення.',
      future: 'Дата не може бути в майбутньому.',
      'before-birth': 'Рік не може бути раніше за рік народження.',
      'bad-date-format': 'Формат: РРРР або ММ.РРРР, наприклад 03.2024.',
    },
  },
  personal: {
    title: 'Особисті дані',
    name: 'Ім’я або псевдонім',
    ageMode: 'Як зручніше вказати?',
    age: 'Вік',
    birthYear: 'Рік народження',
    ageUnit: 'Повних років',
    height: 'Зріст, см',
    weight: 'Вага, кг',
  },
  history: {
    title: 'Історія СКХ',
    firstEpisodeYear: 'Рік першого епізоду',
    recurrence: 'Чи були повторні епізоди?',
    currentStatus: 'Чи є камені зараз?',
    composition: 'Склад каменів',
    confirmation: 'Чи підтверджено склад лабораторним аналізом?',
    source: 'Джерело інформації про склад',
    sourceHint: 'Наприклад: аналіз каменю в лабораторії, висновок уролога',
    determinedOn: 'Дата визначення складу',
    determinedOnHint: 'РРРР або ММ.РРРР',
  },
  context: {
    title: 'Медичний контекст',
    comorbidities: 'Супутні захворювання',
    restrictions: 'Індивідуальні обмеження',
    restrictionsHint: 'Наприклад, алергії або те, що тобі не підходить',
    doctorRecommendations: 'Рекомендації лікаря',
    doctorRecommendationsHint: 'Вони показуватимуться першими на головному екрані',
    fluidTarget: 'Ціль споживання рідини, мл на день',
    fluidTargetHint: 'Лише якщо її погоджено з лікарем. плин не розраховує цю ціль.',
  },
  goalsScreen: {
    title: 'Цілі',
    description: 'Від цілей залежить, які картки та матеріали ти бачитимеш першими.',
  },
  privacy: {
    title: 'Конфіденційність і дані',
    storageTitle: 'Де зберігаються дані',
    protected:
      'Захищений режим: дані профілю зберігаються лише на цьому пристрої в зашифрованій базі даних (SQLCipher). Ключ шифрування лежить у захищеному сховищі системи (Keychain / Keystore) і не потрапляє в резервні копії.',
    principlesTitle: 'Принципи',
    principles: [
      'Без реєстрації та облікових записів.',
      'Застосунок не надсилає твої дані в інтернет і працює без нього.',
      'Немає реклами й аналітичних трекерів.',
      'Медичні дані не записуються в журнали (логи).',
    ],
    deleteTitle: 'Видалення персональних даних',
    deleteDescription:
      'Буде видалено профіль, відповіді онбордингу, записи води, ліки й позначки прийому, самопочуття, події, налаштування нагадувань і карток та ключ шифрування. Заплановані нагадування буде скасовано. Відновити дані не вийде.',
    deleteButton: 'Видалити мої дані',
    deleteDialogTitle: 'Видалити всі персональні дані?',
    deleteDialogMessage: 'Це назавжди видалить твій профіль, усі записи й нагадування. Після цього ти почнеш спочатку.',
    deleteConfirm: 'Видалити',
    deleteError: 'Не вдалося видалити дані. Спробуй ще раз.',
  },
  about: {
    title: 'Про застосунок',
    purposeTitle: 'Призначення',
    purpose: 'плин — безкоштовний україномовний застосунок для людей із сечокам’яною хворобою.',
    versionLabel: 'Версія',
  },
  testBuild: {
    title: 'Тестова версія',
    message:
      'Захист даних поки не перевірено на реальних телефонах. Вноси лише вигадані дані — не справжні діагнози, аналізи чи документи.',
  },
  demo: {
    title: 'Компоненти інтерфейсу',
    badge: 'Демонстрація',
    note: 'Усі дані на цьому екрані демонстраційні та ніде не зберігаються.',
    buttons: 'Кнопки',
    primary: 'Основна дія',
    secondary: 'Другорядна дія',
    ghost: 'Текстова кнопка',
    danger: 'Видалити',
    loading: 'Збереження',
    disabled: 'Недоступно',
    inputs: 'Поля введення',
    nameLabel: 'Ім’я (приклад)',
    nameHint: 'Демонстраційне поле, значення не зберігається',
    notesLabel: 'Нотатка (приклад)',
    requiredError: 'Заповни це поле',
    chips: 'Чипи',
    chipOptions: ['Варіант 1', 'Варіант 2', 'Варіант 3'],
    list: 'Список',
    listItems: [
      { title: 'Пункт списку', subtitle: 'Демонстраційний підпис' },
      { title: 'Ще один пункт', subtitle: 'Демонстраційний підпис' },
    ],
    errors: 'Повідомлення про помилку',
    errorTitle: 'Приклад помилки',
    errorMessage: 'Так виглядає повідомлення, коли щось пішло не так.',
    empty: 'Порожній стан',
    emptyTitle: 'Тут поки нічого немає',
    emptyDescription: 'Так виглядає порожній стан.',
    dialog: 'Діалог підтвердження',
    openDialog: 'Показати онбординг знову',
    dialogTitle: 'Показати онбординг знову?',
    dialogMessage: 'Застосунок повернеться до екрана привітання. Відповіді профілю не зміняться.',
    dialogConfirm: 'Показати',
  },
  common: {
    cancel: 'Скасувати',
    close: 'Закрити',
    retry: 'Спробувати ще раз',
    back: 'Назад',
    selected: 'обрано',
  },
  notFound: {
    title: 'Сторінку не знайдено',
    message: 'Схоже, цієї сторінки не існує.',
    goHome: 'На головну',
  },
  care,
  myHealth,
} as const;

export type Strings = typeof uk;
