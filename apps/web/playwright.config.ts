import { defineConfig, devices } from '@playwright/test';
import baseConfig from '@repo/test-config/playwright.config';

const port = 3000;

export default defineConfig({
    ...baseConfig,
    testDir: './e2e',
    use: {
        ...baseConfig.use,
        baseURL: `http://localhost:${port}`,
    },
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                // Lets a machine with its own Chromium skip `playwright install`.
                launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined },
            },
        },
    ],
    webServer: {
        command: process.env.CI ? `pnpm start` : `pnpm dev`,
        port,
        reuseExistingServer: !process.env.CI,
    },
});
