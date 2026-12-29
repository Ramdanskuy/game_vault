/* tests/ui/base.js — persiapan semua tes tampilan. Impor test dan expect dari sini, bukan dari Playwright. */
import { expect, test as base } from '@playwright/test';
import { createFirebase } from '../firebase.js';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const ONLINE_CONFIG = "export const FIREBASE_API_KEY = 'k';\nexport const FIREBASE_PROJECT_ID = 'tes';\nexport const AI_USER_ID = 'uid1';\n";
const CORS = { 'Access-Control-Allow-Origin': '*' };

async function askFirebase(firebase, request) {
    const { authorization } = request.headers();
    const body = request.postData();
    const answer = await firebase.fetch(request.url(), {
        headers: authorization ? { Authorization: authorization } : {},
        body: request.url().includes('securetoken') ? new URLSearchParams(body) : body
    });
    return { status: answer.status, json: await answer.json(), headers: CORS };
}

/** Tidak ada permintaan yang keluar ke internet. Yang tidak dikenal, file yang hilang, dan error JavaScript dicatat ke problems. */
async function prepare(context, { baseURL, firebase, isOnline, problems }) {
    context.on('weberror', webError => {
        const { name, message, stack } = webError.error();
        problems.push(stack || `${name}: ${message}`); // error dari browser sendiri tidak punya stack
    });
    context.on('response', response => {
        if (response.status() === 404 && !response.url().includes('/api/') && response.url().startsWith(baseURL)) problems.push(`404 ${response.url()}`);
    });
    await context.route(url => !url.href.startsWith(baseURL), async route => {
        const request = route.request();
        const { hostname } = new URL(request.url());
        if (hostname === 'media.rawg.io') return route.fulfill({ body: PIXEL, contentType: 'image/png', headers: CORS });
        if (hostname === 'fonts.googleapis.com') return route.fulfill({ body: '', contentType: 'text/css', headers: CORS });
        if (/^(identitytoolkit|securetoken|firestore)\.googleapis\.com$/.test(hostname)) {
            if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Headers': '*, authorization', 'Access-Control-Allow-Methods': '*' } });
            return route.fulfill(await askFirebase(firebase, request));
        }
        problems.push(`Permintaan ke luar: ${request.url()}`);
        return route.abort();
    });
    if (isOnline) await context.route('**/assets/js/config.js', route => route.fulfill({ body: ONLINE_CONFIG, contentType: 'text/javascript' }));
}

export const test = base.extend({
    /** true = akun online aktif, dengan Firebase tiruan */
    isOnline: [false, { option: true }],
    firebase: async ({}, use) => use(createFirebase()),
    problems: async ({}, use) => {
        const problems = [];
        await use(problems);
        expect(problems, 'error di halaman').toEqual([]);
    },
    context: async ({ context, baseURL, firebase, isOnline, problems }, use) => {
        await prepare(context, { baseURL, firebase, isOnline, problems });
        await use(context);
    },
    /** Buka halaman di perangkat lain: penyimpanan browsernya terpisah, database-nya sama */
    openDevice: async ({ browser, contextOptions, baseURL, firebase, isOnline, problems }, use) => {
        const contexts = [];
        await use(async () => {
            const context = await browser.newContext({ ...contextOptions, baseURL });
            contexts.push(context);
            await prepare(context, { baseURL, firebase, isOnline, problems });
            return context.newPage();
        });
        for (const context of contexts) await context.close();
    }
});

export { expect };

export async function openDemo(page, target) {
    await page.goto('login.html');
    await page.getByRole('button', { name: 'Coba akun demo' }).click();
    await expect(page.getByRole('heading', { name: 'Lanjutkan bermain' })).toBeVisible();
    if (target) await page.goto(target);
}

export async function register(page) {
    await page.goto('register.html');
    await page.getByLabel('Nama pengguna').fill('budi');
    await page.getByLabel('Email').fill('budi@contoh.com');
    await page.getByRole('textbox', { name: 'Kata sandi (minimal 6 karakter)' }).fill('rahasia1');
    await page.getByRole('textbox', { name: 'Ulangi kata sandi' }).fill('rahasia1');
    await page.getByRole('button', { name: 'Buat akun' }).click();
    await expect(page.getByRole('heading', { name: 'Selamat datang, budi' })).toBeVisible();
}

/** Isi form Masuk. waitForURL menunggu halaman selesai dimuat; bila form dikirim sebelum itu, browser hanya memuat ulang halaman. */
export async function login(page, password = 'rahasia1') {
    await page.waitForURL('**/login.html');
    await page.getByLabel('Email').fill('budi@contoh.com');
    await page.getByRole('textbox', { name: 'Kata sandi' }).fill(password);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

/** Tambahkan satu game lewat halaman Tambah */
export async function addGame(page, title) {
    await page.goto('add-game.html');
    await page.getByRole('searchbox').fill(title);
    await page.getByRole('button', { name: 'Cari', exact: true }).click();
    await page.getByRole('button', { name: `Tambah ${title} ke rak` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan ke rak' }).click();
    await expect(page.getByRole('button', { name: `${title} sudah ada di rak` })).toBeDisabled();
}

/** Pesan singkat di pojok layar */
export const toast = (page, text) => page.locator('.toast').filter({ hasText: text });
