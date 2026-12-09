import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Each case's temporary HOME reaches homedir() only in a process's main
    // thread, so a worker thread would open the real ~/.homelights
    pool: 'forks',
  },
});
