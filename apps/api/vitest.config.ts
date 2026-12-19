import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['test/global-setup.ts'],
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    fileParallelism: false,       // integration tests share one MySQL schema
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: { DATABASE_URL: 'mysql://root:root@localhost:3306/brickstore_test', NODE_ENV: 'test' },
  },
});
