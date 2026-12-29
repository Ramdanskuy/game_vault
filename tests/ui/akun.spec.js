import { addGame, expect, login, openDemo, register, test, toast } from './base.js';

const SAVED = 'Semua perubahan sudah tersimpan online.';

test('halaman rak menolak pengunjung yang belum masuk', async ({ page }) => {
    await page.goto('library.html');
    await expect(page).toHaveURL(/login\.html$/);
});

test('daftar, keluar, lalu masuk lagi dengan akun lokal', async ({ page }) => {
    await page.goto('register.html');
    await page.getByRole('button', { name: 'Buat akun' }).click();
    await expect(page.getByText('Nama pengguna diperlukan.')).toBeVisible();
    await expect(page.getByText('Email diperlukan.')).toBeVisible();

    await register(page);
    await expect(page.getByRole('heading', { name: 'Rak kamu masih kosong' })).toBeVisible();
    await addGame(page, 'Celeste');

    await page.goto('profile.html');
    await page.getByRole('button', { name: 'Keluar' }).click();
    await login(page, 'salah123');
    await expect(page.getByText('Email atau kata sandi salah.')).toBeVisible();
    await login(page);
    await expect(page.getByRole('heading', { name: 'Celeste', level: 2 })).toBeVisible();
});

test('hapus akun lokal beserta raknya', async ({ page }) => {
    await register(page);
    await page.goto('profile.html');
    await page.getByRole('button', { name: 'Hapus akun' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Hapus akun' }).click();
    await login(page);
    await expect(page.getByText('Email atau kata sandi salah.')).toBeVisible();
});

test('mode terang tetap dipakai setelah halaman dimuat ulang', async ({ page }) => {
    await openDemo(page, 'profile.html');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    const after = before === 'dark' ? 'light' : 'dark';
    await page.getByRole('switch', { name: 'Mode gelap' }).click();
    await expect(html).toHaveAttribute('data-theme', after);
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', after);
});

test.describe('akun online', () => {
    test.use({ isOnline: true, permissions: ['clipboard-read', 'clipboard-write'] });

    test('rak yang sama terbuka di perangkat lain', async ({ page, openDevice }) => {
        await register(page);
        await addGame(page, 'Hades');
        await page.goto('profile.html');
        await expect(page.getByText(SAVED)).toBeVisible();

        const other = await openDevice();
        await other.goto('login.html');
        await login(other);
        await expect(other.getByRole('heading', { name: 'Hades', level: 2 })).toBeVisible();
        await other.getByRole('button', { name: 'Tandai tamat' }).click();
        await other.goto('profile.html');
        await expect(other.getByText(SAVED)).toBeVisible();

        await page.goto('library.html');
        await expect(page.getByRole('link', { name: 'Hades, Tamat' })).toBeVisible();
    });

    test('rak publik bisa dibuka tanpa masuk, lalu dimatikan', async ({ page, openDevice }) => {
        await register(page);
        await addGame(page, 'Hades');
        await page.goto('profile.html');
        await page.getByRole('button', { name: 'Buat tautan' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Buat tautan' }).click();
        await expect(toast(page, 'Rak publik aktif.')).toBeVisible();
        const link = await page.getByRole('link', { name: 'Lihat rak publik' }).getAttribute('href');

        const visitor = await openDevice();
        await visitor.goto(link);
        await expect(visitor.getByRole('heading', { name: 'Rak budi' })).toBeVisible();
        await expect(visitor.getByRole('heading', { name: 'Hades' })).toBeVisible();

        await page.getByRole('button', { name: 'Matikan' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Matikan' }).click();
        await expect(toast(page, 'Rak publik sudah dimatikan.')).toBeVisible();
        await visitor.reload();
        await expect(visitor.getByRole('heading', { name: 'Rak ini tidak ditemukan' })).toBeVisible();
    });
});
