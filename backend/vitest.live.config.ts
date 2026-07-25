import { defineConfig } from 'vitest/config';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve('./backend/.env') });

export default defineConfig({
  test: {
    environment: 'node',
    include: ['backend/src/live.test.ts'],
    testTimeout: 30_000,
    sequence: { concurrent: false }
  }
});
