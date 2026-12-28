import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:4183',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
  webServer: [
    { command: 'npm run preview', url: 'http://127.0.0.1:4183' },
    {
      command:
        'vite preview --outDir dist/lehoteka/browser --base /lehateka/ --host 127.0.0.1 --port 4184 --strictPort',
      url: 'http://127.0.0.1:4184/lehateka/',
    },
  ],
});
