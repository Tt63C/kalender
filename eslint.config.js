// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    ignores: [
      'dist/*',
      'coverage/*',
      'ios/*',
      'android/*',
      '.expo/*',
      'supabase/functions/*',
      'src/db/migrations/*',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['src/shared/ui/icons.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react-native',
              message: "Import icons from '@/shared/ui/icons' (the barrel bundles every icon).",
            },
          ],
        },
      ],
      // Hermes (iPhone) lacks these Intl APIs; they work in the browser, so the PWA would not show it.
      'no-restricted-properties': [
        'error',
        ...['RelativeTimeFormat', 'ListFormat', 'DisplayNames', 'Segmenter', 'DurationFormat'].map(
          (property) => ({
            object: 'Intl',
            property,
            message:
              'Not available in Hermes on iOS – format by hand (see src/shared/utils/relativeTime.ts).',
          }),
        ),
      ],
    },
  },
]);
