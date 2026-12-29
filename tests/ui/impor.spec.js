import { readFile } from 'node:fs/promises';
import { expect, openDemo, test, toast } from './base.js';

async function openSteam(page, user) {
    await page.getByRole('region', { name: 'Pengaturan' }).locator('#btn-steam').click();
    const dialog = page.getByRole('dialog', { name: 'Impor dari Steam' });
    await dialog.getByLabel('Tautan profil atau ID Steam').fill(user);
    await dialog.getByRole('button', { name: 'Ambil daftar game' }).click();
    return dialog;
}

test('impor dari Steam: pilih game, ganti status, lalu impor ulang tidak dobel', async ({ page }) => {
    await openDemo(page, 'profile.html');
    const dialog = await openSteam(page, 'https://steamcommunity.com/id/pemain/');
    await expect(dialog.getByText('4 game belum ada di rak.')).toBeVisible();
    await expect(dialog.getByText('3 dipilih')).toBeVisible(); // yang belum pernah dimainkan tidak ikut
    await expect(dialog.getByLabel('Status Hades™')).toHaveValue('Playing');
    await dialog.getByLabel('Status Celeste').selectOption('Completed');
    await dialog.getByRole('button', { name: 'Impor', exact: true }).click();

    await expect(dialog.getByText('2 game masuk rak. Jam main 1 game diperbarui.')).toBeVisible();
    await expect(dialog.getByText('Game Tanpa RAWG')).toBeVisible();
    await dialog.getByRole('link', { name: 'Buka rak' }).click();
    await expect(page.locator('#result-count')).toHaveText('6 game');
    await expect(page.getByRole('link', { name: 'Hades, Dimainkan' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Celeste, Tamat' })).toBeVisible();
    await page.getByRole('link', { name: 'The Witcher 3: Wild Hunt, Tamat' }).click();
    await expect(page.getByLabel('Jam main')).toHaveValue('100');

    await page.goto('profile.html');
    const again = await openSteam(page, 'pemain');
    await expect(again.getByText('2 game belum ada di rak.')).toBeVisible();
    await expect(again.getByText('Perbarui jam main')).toBeHidden();
});

test('impor dari Steam menjelaskan profil yang salah atau tertutup', async ({ page }) => {
    await openDemo(page, 'profile.html');
    const dialog = await openSteam(page, 'bukan profil');
    await expect(dialog.getByText('Isi tautan profil')).toBeVisible();
    for (const [user, message] of [['takada', 'tidak ditemukan'], ['tertutup', 'tidak publik']]) {
        await dialog.getByLabel('Tautan profil atau ID Steam').fill(user);
        await dialog.getByRole('button', { name: 'Ambil daftar game' }).click();
        await expect(dialog.getByText(message)).toBeVisible();
    }
});

test('ekspor cadangan, kosongkan rak, lalu impor lagi', async ({ page }) => {
    await openDemo(page, 'profile.html');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ekspor' }).click();
    const backup = await readFile(await (await download).path());

    await page.getByRole('button', { name: 'Hapus semua game' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Hapus semua game' }).click();
    await expect(page.getByText('0 game di rak')).toBeVisible();

    const upload = (name, buffer) => page.locator('#import-file').setInputFiles({ name, mimeType: 'application/json', buffer });
    await upload('rusak.json', Buffer.from('bukan json'));
    await expect(toast(page, 'bukan cadangan GameVault')).toBeVisible();
    await upload('cadangan.json', backup);
    await page.getByRole('dialog').getByRole('button', { name: 'Tambahkan' }).click();
    await expect(page.getByText('4 game di rak, 2 tamat, 2 favorit')).toBeVisible();
});
