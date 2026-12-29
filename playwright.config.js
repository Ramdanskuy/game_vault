/* playwright.config.js — tes tampilan di Chrome sungguhan. Jalankan dengan: npm run test:ui */
import { defineConfig, devices } from '@playwright/test';

const URL = 'http://127.0.0.1:8145/';

export default defineConfig({
    testDir: 'tests/ui',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    reporter: 'list',
    outputDir: 'test-results',
    use: {
        baseURL: URL,
        channel: 'chrome', // Chrome yang sudah terpasang, jadi tidak perlu mengunduh browser
        locale: 'id-ID',
        timezoneId: 'Asia/Jakarta',
        // Animasi pindah halaman dimatikan (global.css); bila terputus, Chrome melaporkannya sebagai error
        contextOptions: { reducedMotion: 'reduce' },
        serviceWorkers: 'block', // hanya dinyalakan di tes offline
        screenshot: 'only-on-failure'
    },
    projects: [
        { name: 'laptop', use: { viewport: { width: 1280, height: 800 } } },
        { name: 'hp', use: { ...devices['Pixel 7'] } }
    ],
    webServer: { command: 'node tests/ui/server.js', url: URL, reuseExistingServer: false }
});
