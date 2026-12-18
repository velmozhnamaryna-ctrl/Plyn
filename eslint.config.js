// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'coverage/*'],
  },
  {
    // Medical data must never reach logs. Use no console in app code at all.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/__tests__/**'],
    rules: { 'no-console': 'error' },
  },
  {
    // The food research draft (publishable: false) must never reach the app.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/food-catalog-research-draft*'],
              message: 'The research draft is unreviewed test data: only tests may read it (FOOD_DATA_SPEC).',
            },
          ],
        },
      ],
    },
  },
  {
    // Screens and UI must not talk to the database directly: they go through
    // providers and repositories. This keeps the future encrypted medical
    // storage behind one audited layer.
    files: ['src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'expo-sqlite', message: 'Use repositories from src/data instead.' }],
          patterns: [
            {
              group: ['**/food-catalog-research-draft*'],
              message: 'The research draft is unreviewed test data: only tests may read it (FOOD_DATA_SPEC).',
            },
            {
              group: ['@/data/db/*', '!@/data/db/appDatabase'],
              message: 'Use repositories and providers instead of the database layer.',
            },
            {
              group: ['@/data/secure/*', '!@/data/secure/expoMedicalDeps'],
              message: 'Medical storage is accessed only through AppDataProvider.',
            },
          ],
        },
      ],
    },
  },
]);
