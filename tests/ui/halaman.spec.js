import { expect, openDemo, test } from './base.js';

const PAGES = ['index.html', 'library.html', 'add-game.html', 'stats.html', 'profile.html', 'detail.html?id=game-dummy-1'];

test('semua halaman terbuka tanpa error dan tidak melebar ke samping', async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 640 }); // HP paling sempit
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const file of ['login.html', 'register.html']) {
        await page.goto(file);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await wide(), file).toBeLessThanOrEqual(0);
    }
    await openDemo(page);
    for (const file of PAGES) {
        await page.goto(file);
        await expect(page.getByRole('navigation', { name: 'Menu utama' }).locator('[aria-current="page"]')).toBeInViewport();
        await expect(page.locator('main h1')).not.toBeEmpty();
        await page.waitForLoadState('networkidle');
        expect(await wide(), file).toBeLessThanOrEqual(0);
    }
});

test('menu utama membuka tiap halaman', async ({ page }) => {
    await openDemo(page);
    const menu = page.getByRole('navigation', { name: 'Menu utama' });
    for (const [name, file] of [['Rak', 'library'], ['Tambah', 'add-game'], ['Statistik', 'stats'], ['Profil', 'profile'], ['Beranda', 'index']]) {
        await menu.getByRole('link', { name }).click();
        await expect(page).toHaveURL(new RegExp(`${file}\\.html$`));
    }
});

test('statistik dihitung dari isi rak', async ({ page }) => {
    await openDemo(page, 'stats.html');
    await expect(page.locator('#stat-tiles')).toContainText('Total jam main201'); // 92 + 71 + 38
    await expect(page.locator('#hours')).toContainText('The Witcher 3: Wild Hunt');
});

test.describe('tanpa internet', () => {
    test.use({ serviceWorkers: 'allow' });

    test('rak tetap terbuka dan bisa diubah', async ({ page, context }) => {
        await openDemo(page);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await context.setOffline(true);
        await page.goto('library.html');
        await page.getByRole('button', { name: 'Favorit: Elden Ring' }).click();
        await page.reload();
        await expect(page.getByRole('button', { name: 'Favorit: Elden Ring' })).toHaveAttribute('aria-pressed', 'true');
        await page.goto('add-game.html');
        await expect(page.getByText('Kamu sedang offline.')).toBeVisible();
    });
});
