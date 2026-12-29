import { addGame, expect, openDemo, register, test } from './base.js';

const tab = (page) => page.getByRole('button', { name: 'Untuk kamu' });

test.describe('akun online', () => {
    test.use({ isOnline: true });

    test('rekomendasi AI: minta saran, tambah ke rak, lalu minta yang lain', async ({ page }) => {
        await register(page);
        await addGame(page, 'Hades');
        await page.goto('add-game.html');
        await tab(page).click();
        await expect(page.getByText('dikirim ke Google Gemini')).toBeVisible();
        await page.getByRole('button', { name: 'Minta saran' }).click();

        const cards = page.locator('#results .case');
        await expect(cards.getByRole('heading')).toHaveText(['Celeste', 'Stardew Valley']); // karangan dan isi rak dibuang
        await expect(cards.first()).toContainText('Kamu suka Hades');
        await page.getByRole('button', { name: 'Tambah Celeste ke rak' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Simpan ke rak' }).click();
        await expect(page.getByRole('button', { name: 'Celeste sudah ada di rak' })).toBeDisabled();

        await page.reload();
        await tab(page).click();
        await expect(cards).toHaveCount(2); // saran terakhir masih ada tanpa bertanya lagi
        await page.getByRole('button', { name: 'Cari saran lain' }).click();
        await expect(cards.getByRole('heading')).toHaveText(['Seri 1']);

        await page.getByRole('button', { name: 'Rating tertinggi' }).click();
        await expect(page.getByRole('button', { name: 'Cari saran lain' })).toBeHidden();
    });

    test('rekomendasi AI menjelaskan rak kosong dan tidak tampil di akun lain', async ({ page, openDevice }) => {
        await register(page);
        await page.goto('add-game.html');
        await tab(page).click();
        await page.getByRole('button', { name: 'Minta saran' }).click();
        await expect(page.getByText('Rak masih kosong')).toBeVisible();

        const other = await openDevice();
        await openDemo(other, 'add-game.html');
        await expect(other.locator('#results .case').first()).toBeVisible();
        await expect(tab(other)).toBeHidden();
    });
});
