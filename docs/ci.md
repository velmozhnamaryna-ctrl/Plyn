# CI і захист гілки `main`

## Що перевіряє CI

Файл: `.github/workflows/ci.yml`. Запуск: кожен Pull Request (будь-яка цільова гілка), push у `main`, вручну (`workflow_dispatch`). Нові запуски для того самого PR скасовують попередні.

| Завдання (назва перевірки в GitHub) | Кроки |
| --- | --- |
| `TypeScript, lint, tests` | `npm ci`; `npm run typecheck` — спершу `npm run typegen` (`expo customize tsconfig.json` створює `.expo/types/router.d.ts` і `expo-env.d.ts`), потім `tsc --noEmit`; перевірка, що файл типів не порожній; `npm run lint` (ESLint без попереджень); `npm test -- --ci` |
| `iOS and Android bundles` | `npm ci`; `npx expo export --platform ios --platform android` (Hermes-бандли, без підпису й без нативної збірки) |
| `Secret scan` | gitleaks 8.30.1 з офіційного релізу, SHA-256 архіву звіряється з зафіксованим значенням; сканується вся історія git (`fetch-depth: 0`) з `--redact` |

**Безпека workflow:**

- `permissions: contents: read`, без секретів репозиторію, `persist-credentials: false`.
- Дії `actions/checkout` і `actions/setup-node` закріплені за SHA комітів (у коментарі — версія).
- `EXPO_NO_TELEMETRY=1`. Тести не звертаються до мережі (це перевіряють самі тести), медичних даних у CI немає — лише синтетичні.
- Подія `pull_request` (не `pull_request_target`): код із форків запускається без доступу до секретів і з правом лише читання.

**Чого CI не перевіряє:** запуск на пристроях і симуляторах, нативні збірки (Xcode / Gradle), шифрування SQLCipher на iOS/Android, доставку сповіщень, `expo-doctor`, `npm audit`.

**Оновлення версій:** щоб оновити дію, візьміть SHA потрібного тегу (`git ls-remote --tags https://github.com/actions/checkout`) і замініть його разом із коментарем. Для gitleaks змініть `GITLEAKS_VERSION` і `GITLEAKS_SHA256` (значення з `gitleaks_<версія>_checksums.txt` у релізі).

## Пропозиція: правила захисту `main`

Ці правила вмикає власниця репозиторію: **Settings → Rules → Rulesets → New branch ruleset** (або **Settings → Branches → Add branch protection rule**). Їх ще не ввімкнено.

1. **Ціль:** гілка `main` (Default branch). Enforcement: Active.
2. **Require a pull request before merging** — зміни в `main` лише через PR.
   - Required approvals: **1** (якщо над проєктом працює більше однієї людини; для однієї власниці — 0, але PR залишається обов’язковим).
   - **Dismiss stale approvals when new commits are pushed** — погодження скидається після нових змін.
   - **Require conversation resolution before merging** — усі коментарі рев’ю закриті.
3. **Require status checks to pass** — обов’язкові перевірки:
   - `TypeScript, lint, tests`
   - `iOS and Android bundles`
   - `Secret scan`

   і **Require branches to be up to date before merging**.
   Назви з’являться у списку після першого запуску CI в цьому репозиторії.
4. **Block force pushes** і **Restrict deletions** — історію `main` не можна переписати чи видалити.
5. **Require linear history** (за бажанням) — злиття через «Squash and merge» або «Rebase and merge», без merge-комітів.
6. **Do not allow bypassing** — правила діють і для адміністраторів (або додайте лише себе в Bypass list для екстрених випадків).
7. Додатково в **Settings → Code security**: увімкнути **Secret scanning** і **Push protection** (для публічних репозиторіїв безкоштовно) та **Dependabot alerts**.

Підписані коміти (Require signed commits) не пропонуються: вони вимагають налаштування ключів у кожного учасника й не додають перевірок коду.
