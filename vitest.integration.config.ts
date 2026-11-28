import { defineConfig } from 'vitest/config';
import base from './vitest.config.ts';

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ['tests/integration/**/*.integration.ts'],
    testTimeout: 15000,
    hookTimeout: 15000,
  },
});
