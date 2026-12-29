import { addGame, expect, openDemo, test, toast } from './base.js';

const today = (page) => page.evaluate(() => new Date().toLocaleDateString('sv'));

test('cari game, tambah ke rak, lalu tersimpan', async ({ page }) => {
    await openDemo(page, 'add-game.html');
    await page.getByRole('searchbox').fill('hades');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByRole('heading', { name: 'Hasil untuk “hades”' })).toBeVisible();
    await page.getByRole('button', { name: 'Tambah Hades ke rak' }).click();

    const dialog = page.getByRole('dialog', { name: 'Tambah ke rak' });
    await dialog.getByRole('radio', { name: 'Tamat' }).check();
    await dialog.getByLabel('Jam main').fill('22.5');
    await dialog.getByTitle('Bagus').click();
    await dialog.getByLabel('Koleksi baru').fill('Roguelike');
    await dialog.getByLabel('Catatan').fill('Seru <b>sekali</b>');
    await dialog.getByRole('button', { name: 'Simpan ke rak' }).click();
    await expect(toast(page, 'Hades masuk rak.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hades sudah ada di rak' })).toBeDisabled();

    await page.goto('library.html');
    await expect(page.locator('#result-count')).toHaveText('5 game');
    await page.getByRole('link', { name: 'Hades, Tamat' }).click();
    await expect(page.getByRole('heading', { name: 'Hades', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Jam main')).toHaveValue('22.5');
    await expect(page.getByRole('radio', { name: '4 dari 5, Bagus' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Roguelike' })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'Catatan saya' })).toHaveValue('Seru <b>sekali</b>');
});

test('sunting game dari rak, dengan isian yang salah ditolak', async ({ page }) => {
    await openDemo(page, 'library.html');
    await page.getByRole('button', { name: 'Sunting Cyberpunk 2077' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sunting game' });
    await dialog.getByRole('radio', { name: 'Tamat' }).check();
    await expect(dialog.getByLabel('Tanggal tamat')).toHaveValue(await today(page));

    await dialog.getByLabel('Tanggal tamat').fill('2026-02-01'); // lebih awal dari tanggal mulai
    await dialog.getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(dialog.getByText('Tanggal tamat lebih awal dari tanggal mulai.')).toBeVisible();

    await dialog.getByLabel('Tanggal tamat').fill('2026-05-01');
    await dialog.getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Cyberpunk 2077, Tamat' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tamat 3' })).toBeVisible();
});

test('hapus game minta persetujuan dulu', async ({ page }) => {
    await openDemo(page, 'library.html');
    const card = page.getByRole('link', { name: 'Elden Ring, Wishlist' });
    await page.getByRole('button', { name: 'Hapus Elden Ring' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
    await expect(card).toBeVisible();

    await page.getByRole('button', { name: 'Hapus Elden Ring' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Hapus game' }).click();
    await expect(card).toBeHidden();
    await page.reload();
    await expect(page.locator('#result-count')).toHaveText('3 game');
});

test('saring, urutkan, dan ganti tampilan rak', async ({ page }) => {
    await openDemo(page, 'library.html');
    const count = page.locator('#result-count');
    const titles = page.locator('#games h3');

    await page.getByRole('searchbox').fill('ring');
    await expect(count).toHaveText('1 dari 4 game');
    await page.getByRole('searchbox').fill('tidak ada');
    await page.getByRole('button', { name: 'Hapus semua saringan' }).click();
    await expect(count).toHaveText('4 game');

    await page.getByRole('button', { name: 'Tamat 2' }).click();
    await page.getByLabel('Genre').selectOption('RPG');
    await expect(titles).toHaveText(['The Witcher 3: Wild Hunt']);

    await page.goto('library.html');
    await page.getByLabel('Urutkan').selectOption('title');
    await expect(titles).toHaveText(['Cyberpunk 2077', 'Elden Ring', 'Red Dead Redemption 2', 'The Witcher 3: Wild Hunt']);

    await page.getByRole('button', { name: 'Tampilkan punggung kotak' }).click();
    await page.reload();
    await expect(page.locator('.spine')).toHaveCount(4);
});

test('halaman detail menyimpan perubahan dan menampilkan info RAWG', async ({ page }) => {
    await openDemo(page, 'library.html');
    await page.getByRole('link', { name: 'Elden Ring, Wishlist' }).click();
    await expect(page.getByText('Deskripsi dari RAWG.')).toBeVisible();
    await expect(page.getByText('Studio Tiruan')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Screenshot 1 Elden Ring' })).toBeAttached();

    await page.getByRole('radio', { name: 'Dimainkan' }).check();
    await expect(page.getByLabel('Mulai main')).toHaveValue(await today(page));
    await page.getByRole('textbox', { name: 'Catatan saya' }).fill('Bos pertama selesai');
    await page.getByRole('button', { name: 'Simpan catatan' }).click();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Dimainkan' })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'Catatan saya' })).toHaveValue('Bos pertama selesai');
});

test('beranda: pasang target, tandai tamat, lalu mulai game berikutnya', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Pasang target' }).click();
    // Di bulan Desember yang ditawarkan tahun depan, jadi tahunnya dipilih sendiri
    await page.getByLabel('Tahun', { exact: true }).selectOption((await today(page)).slice(0, 4));
    await page.getByLabel('Jumlah game tamat').fill('12');
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click();
    const goal = page.locator('.goal-count');
    const before = Number(await goal.locator('strong').textContent());

    await page.getByRole('button', { name: 'Tandai tamat' }).click();
    await expect(toast(page, 'Cyberpunk 2077 tamat.')).toBeVisible();
    await expect(goal).toHaveText(`${before + 1} dari 12 game tamat`);
    await expect(page.getByText('Belum ada yang sedang dimainkan')).toBeVisible();
    await page.getByRole('button', { name: 'Mulai', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Elden Ring', level: 2 })).toBeVisible();
});

test('daftar panjang dibagi per halaman, dan gangguan RAWG dijelaskan', async ({ page }) => {
    await openDemo(page, 'add-game.html');
    await page.getByRole('searchbox').fill('Seri');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();
    await page.getByRole('button', { name: 'Berikutnya' }).click();
    await expect(page.locator('#results h3')).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Berikutnya' })).toBeDisabled();

    await page.getByRole('searchbox').fill('gangguan');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByText('RAWG sedang tidak bisa dihubungi.')).toBeVisible();
    await page.getByRole('button', { name: 'Kembali ke daftar' }).click();
    await page.getByRole('button', { name: 'Akan rilis' }).click();
    await expect(page.getByRole('heading', { name: 'Game Masa Depan' })).toBeVisible();
});

test('game yang belum rilis masuk wishlist dan jadwal rilis', async ({ page }) => {
    await openDemo(page);
    await addGame(page, 'Game Masa Depan');
    await page.goto('index.html');
    const schedule = page.getByRole('region', { name: 'Jadwal rilis' });
    await expect(schedule.getByRole('link', { name: /Game Masa Depan/ })).toBeVisible();
});
