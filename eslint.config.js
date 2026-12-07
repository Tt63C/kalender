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
    },
  },
]);
