import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'node', setupFiles: ['./test/setup.ts'], include: ['test/**/*.test.ts'] },
  resolve: { alias: { 'expo-sqlite/kv-store': new URL('./test/kv-mock.ts', import.meta.url).pathname } },
});
