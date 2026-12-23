import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import boundaries from './eslint.boundaries.js';

export default defineConfig([
  globalIgnores(['dist/**', 'coverage/**', 'node_modules/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: { parser: tseslint.parser }
    }
  },
  {
    rules: {
      'vue/multi-word-component-names': ['error', { ignores: ['Sidebar', 'Fixed', 'Splash', 'Sparkline', 'Auth', 'Debts', 'Savings', 'Budgets', 'Dashboard', 'Stats', 'Transactions', 'Settings', 'Spaces', 'Avatar', 'Chip', 'Segmented', 'Accounts', 'Onboarding'] }]
    }
  },
  {
    languageOptions: {
      globals: { ...globals.browser }
    }
  },
  ...boundaries
]);
