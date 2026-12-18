# Архітектура «плин»

Offline-first застосунок на Expo (SDK 58), React Native 0.88, TypeScript і Expo Router. Сервера, обов’язкової реєстрації, реклами й аналітики немає: усі дані залишаються на пристрої.

## Шари

```
src/
├── app/            Маршрути Expo Router (кожен файл — екран)
├── components/     UI-компоненти
│   ├── ui/         Спільні примітиви: Button, Card, TextField, List, Chip, …
│   └── brand/      Логотип і словесний знак
├── theme/          Дизайн-токени: кольори, відступи, радіуси, типографіка, контраст
├── i18n/           Усі тексти інтерфейсу українською (uk.ts)
├── domain/         Чиста логіка без React і БД: персоналізація, склад каменів,
│                   перевірка введення, кроки онбордингу, форматування
├── types/          Типи даних (профіль, налаштування, режим медичного сховища)
├── data/
│   ├── db/         SQLite: інтерфейс SqlExecutor, відкриття БД, міграції
│   ├── repositories/  Доступ до даних для решти застосунку
│   └── secure/     Зашифроване медичне сховище, ключ, міграції медичної БД
├── providers/      React-контексти, що з’єднують дані й UI
└── navigation/     Налаштування навігаторів, маршрути кроків онбордингу
test/               Тестові утиліти (SQLite/SQLCipher у Node) та інтеграційні тести
docs/               Документація
scripts/            Генерація іконок і splash із логотипа
```

Напрямок залежностей: `app → components / providers → data/repositories → data/db`. `domain`, `theme`, `types`, `i18n` нічого не імпортують із верхніх шарів.

ESLint (`eslint.config.js`) забороняє файлам у `src/app` і `src/components` імпортувати `expo-sqlite`, `@/data/db/*` (виняток — `appDatabase`) і `@/data/secure/*` (виняток — `expoMedicalDeps`): обидва винятки лише передаються кореневим layout у провайдер. У всьому `src` заборонено `console` — медичні дані не можуть потрапити в журнали.

## Навігація

```
src/app/
├── _layout.tsx              Кореневий Stack + AppDataProvider + SafeAreaProvider
├── index.tsx                Запуск: → /today або на збережений крок онбордингу
├── +not-found.tsx
├── (onboarding)/            Онбординг; пускає лише до завершення
│   ├── _layout.tsx
│   ├── welcome.tsx          Крок 1: привітання
│   └── onboarding/
│       ├── reason.tsx           Крок 2: що привело
│       ├── composition.tsx      Крок 3: склад каменів + підтвердження
│       ├── current-status.tsx   Крок 4: чи є камені зараз
│       ├── goals.tsx            Крок 5: у чому допомагати
│       └── done.tsx             Крок 6: «Твій простір готовий»
└── (tabs)/                  5 вкладок, кожна зі своїм Stack; пускає лише після онбордингу
    ├── today/      «Сьогодні»: index (картки), water/{index,entry,quick,day/[date]},
    │               medications/{index,edit}, wellbeing, appointments/{index,edit},
    │               reminders, cards
    ├── nutrition/, health/, knowledge/   порожні стани (наступні етапи)
    └── profile/    index, personal, history, context, goals, reminders,
                    home-cards, privacy, about, components (лише dev)
```

- Правила доступу живуть у `_layout.tsx` груп `(onboarding)` і `(tabs)`; поки сховища відкриваються, показується `LaunchView`.
- Крок онбордингу зберігається під час фокусу екрана (`OnboardingStepScreen`). «Назад» — `router.dismissTo(попередній)`: працює і тоді, коли попереднього екрана немає в історії (після відновлення). На iOS жест «свайп назад» вимкнено, на Android системна кнопка веде на попередній крок.
- Кожне питання має «Пропустити»; після відповіді кнопка стає «Далі». Відповіді зберігаються одразу при виборі.

## Дані

Два файли SQLite з різним рівнем захисту:

| Файл | Вміст | Захист |
| --- | --- | --- |
| `plyn-app.db` | лише `app_settings` (`onboardingCompleted`) | ізоляція застосунку ОС |
| `plyn-medical.db` | профіль, типи каменів, цілі, крок онбордингу; щоденні записи «Сьогодні» (рідина, ліки, самопочуття, події, нагадування, налаштування карток) | SQLCipher, ключ у SecureStore |

- **Міграції** (`src/data/db/migrate.ts`) — спільний механізм: нумеровані, `PRAGMA user_version`, кожна в транзакції, база новішої версії не відкривається. Медичні міграції — `src/data/secure/migrations`.
- **Модель профілю** (`src/types/profile.ts`): `MedicalProfile { visitReason?, personal, history, context, preferences }`; усі медичні поля необов’язкові. Варіанти відповідей — константи-масиви, тож невідомі значення з БД відкидаються.
- **Профіль у БД**: рядок-одинак `profile (id = 1)` + дочірні таблиці `profile_stone_types`, `profile_goals`, `onboarding_progress`. `ProfileRepository.save` переписує все в одній транзакції.
- **Щоденні записи** (міграція `002_daily_care`): `water_logs`, `beverage_types`, `medications`, `medication_schedules` (PK препарат + час), `medication_logs` (PK препарат + дата + час; відсутній рядок = «не зазначено»), `wellbeing_logs`, `appointments`, `reminders` (JSON-налаштування за типом), `dashboard_preferences` (порядок і видимість карток, швидкі об’єми). Міграція переносить налаштування нагадувань і `hidden_home_cards` з етапу 2 та видаляє стару таблицю. Репозиторії — `src/data/repositories/*Repository.ts`.
- **Час:** кожен запис зберігає локальну дату `YYYY-MM-DD` і час `HH:MM` (за ними групуються дні), а також момент UTC і зсув поясу. Арифметика днів — у UTC (`src/domain/localDate.ts`), тож доби по 23/25 годин і зміна поясу не зсувають записи між днями.
- **`CareProvider`** (усередині `AppDataProvider`, на тій самій медичній БД і черзі записів) завантажує дані на сьогодні, дає дії (рідина з «Скасувати», ліки, самопочуття, події, нагадування, картки), синхронізує сповіщення після кожної зміни, на повернення в застосунок і опівночі оновлює «сьогодні».
- **Сповіщення:** `buildNotificationPlan` (чиста функція) будує план: вода — щоденні тригери поза періодом тиші; ліки — щоденні/щотижневі або разові на 7 днів уперед (без уже позначених прийомів); події — разовий тригер за вибраний час до події. Нейтральні тексти, якщо не ввімкнено подробиці. `NotificationScheduler.replaceAll` скасовує все й планує заново з детермінованими ID (без дублів), не більше 60. Без дозволу — `cancelAll` і пояснення на екрані.
- **`openMedicalStore`** вирішує режим `protected` або `demo` (з причиною) — див. [security/encryption-plan.md](security/encryption-plan.md). Залежності від платформи (`openDatabase`, `deleteDatabase`, `keyProvider`, `probeCipherSupport`) передаються ззовні, тож уся логіка тестується в Node з SQLCipher-сумісним рушієм.
- **`AppDataProvider`** відкриває обидві бази, тримає стан `loading / error / ready` і дає дії: `updateProfile` (оптимістично, записи послідовно через чергу; помилку запису видно на екрані), `setOnboardingStep`, `finishOnboarding`, `deletePersonalData` (закриває й видаляє файл і ключ, скидає онбординг, скасовує заплановані сповіщення, відкриває нове сховище з новим ключем).

## Персоналізація

`src/domain/personalization.ts` — чиста функція `buildPersonalization(profile, dashboard)`:

- **Вхід:** склад каменів (з позначкою «підтверджено аналізом»: лише `confirmation === 'lab'`), цілі, рекомендації лікаря, ціль рідини від лікаря; вибір користувача (видимість і порядок карток).
- **Картки «Сьогодні»** (вода, ліки, самопочуття, події) релевантні за відповідними цілями або всі — без цілей. Вибір користувача має пріоритет над релевантністю; рекомендації лікаря завжди перші.
- **Вихід:** режим `general | personalized`, список карток із підставою (`doctor`, `confirmed`, `unconfirmed`, `goal`, `general`), видимістю та порядком; типи каменів для тем «Знання».
- **Пріоритет:** лікар (100) > підтверджений склад (40) > непідтверджений (20) > ціль (15) > загальне (1). `rankContent` упорядковує майбутні матеріали, але ніколи їх не відкидає.
- **Межі:** жодних діагнозів, призначень, оцінок ризику чи харчових обмежень — функція лише впорядковує й показує/ховає картки. Тести перевіряють і це, і відсутність таких формулювань у текстах карток.

## Дизайн-система

- Кольори (`src/theme/colors.ts`): primary `#427B72`, secondary `#DCECE4`, background `#F7F6F1`, accent `#D9E8EE`, text `#254D43` + похідні (surface, textMuted, border, danger). Тест `contrast.test.ts` перевіряє WCAG AA (4,5:1 для тексту, 3:1 для меж полів).
- Типографіка — системний шрифт (SF / Roboto) з підтримкою кирилиці. Масштабування тексту не обмежене, крім підписів нижньої панелі (×1,4): висота панелі фіксована, тож її розраховано під цей максимум.
- Мінімальна зона дотику — 48 pt. Контент центрується з максимальною шириною 640 pt на планшетах.
- `Screen` відповідає за Safe Area, `KeyboardAvoidingView` (iOS) і прокручування; на Android клавіатуру обробляє `softwareKeyboardLayoutMode: "resize"`.
- Іконки — Lucide (`lucide-react-native` + `react-native-svg`). Логотип — SVG-крапля з хвилею (`src/components/brand/Logo.tsx`), PNG-ресурси генеруються з тих самих контурів.

## Тести

| Що | Де | Середовище |
| --- | --- | --- |
| Контраст токенів | `src/theme/__tests__` | jest-expo |
| Дати, склад каменів, перевірка введення, персоналізація, рідина, ліки, події, план сповіщень | `src/domain/__tests__` | jest-expo |
| Часові пояси й перехід на літній/зимовий час | `src/domain/__tests__/timezone.test.ts` | окремі процеси Node з `TZ=…` |
| Міграції, репозиторії налаштувань, профілю й щоденних записів | `src/data/__tests__` | Node + `node:sqlite` |
| Шифрування, ключ, демо-режим, видалення | `src/data/__tests__/medicalStore.test.ts`, `keyProvider.test.ts` | Node + `better-sqlite3-multiple-ciphers` (SQLCipher v4) |
| Компоненти | `src/components/ui/__tests__` | jest-expo + Testing Library |
| Онбординг по реальних маршрутах | `test/onboarding.test.tsx` | `expo-router/testing-library` + SQLCipher у Node |
| Профіль, видалення даних, офлайн | `test/profile.test.tsx` | те саме |
| «Сьогодні»: рідина, історія, зміна дня, ліки, самопочуття, події, нагадування, картки | `test/today.test.tsx` | те саме + фіксований годинник і фейковий планувальник (`test/fakeNotifications.ts`) |
| Без мережі, логів, аналітики, push-токенів; `allowBackup` | `src/__tests__/privacy.static.test.ts` | Node |
