import './browser.js';
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../api/rawg.js';
import { Api, ApiKeyError, setConfig } from '../assets/js/api.js';

const KEY = 'kuncirahasia';
const ask = (query, options) => proxy.fetch(new Request(`https://contoh.com/api/rawg?${query}`, options));
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

let calls;
let answer;

beforeEach(() => {
    process.env.RAWG_API_KEY = KEY;
    calls = [];
    answer = () => json({ count: 0, results: [] });
    mock.method(globalThis, 'fetch', async (url) => { calls.push(String(url)); return answer(); });
    mock.method(console, 'error', () => {});
    const saved = new Map();
    globalThis.sessionStorage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    setConfig({});
});
afterEach(() => mock.restoreAll());

test('perantara menambahkan kunci dan membuangnya dari jawaban', async () => {
    answer = () => json({ next: `https://api.rawg.io/api/games?key=${KEY}&page=2`, results: [{ name: 'Hades' }] });
    const response = await ask('path=/games&search=hades&page=1&page_size=20');
    const body = await response.text();
    assert.equal(calls[0], `https://api.rawg.io/api/games?search=hades&page=1&page_size=20&key=${KEY}`);
    assert.ok(!body.includes(KEY));
    assert.equal(JSON.parse(body).results[0].name, 'Hades');
    assert.match(response.headers.get('Cache-Control'), /s-maxage/);
});

test('perantara menolak permintaan yang tidak dipakai aplikasi', async () => {
    const rejected = ['', 'path=/users', 'path=/games/../users', 'path=/games/1/reviews', 'path=//contoh.com', 'path=/games&key=lain', 'path=/games&acak=1',
        'path=/games&page_size=1000', 'path=/games&toString=1', `path=/games&search=${'a'.repeat(101)}`];
    for (const query of rejected) assert.equal((await ask(query)).status, 400, query);
    assert.equal((await ask('path=/games', { method: 'POST' })).status, 405);
    assert.equal(calls.length, 0);
});

test('jawaban gagal tidak disimpan di CDN dan tidak memuat kunci', async () => {
    const failures = [
        [() => json({ detail: 'Not found.' }, 404), 404],
        [() => json({ error: KEY }, 401), 502],
        [() => new Response('<html>'), 502],
        [() => { throw new Error('putus'); }, 502]
    ];
    for (const [fake, status] of failures) {
        answer = fake;
        const response = await ask('path=/games/1');
        assert.equal(response.status, status);
        assert.equal(response.headers.get('Cache-Control'), 'no-store');
        assert.ok(!(await response.text()).includes(KEY));
    }
    delete process.env.RAWG_API_KEY;
    assert.equal((await ask('path=/games')).status, 500);
});

test('semua permintaan aplikasi diterima perantara', async () => {
    await Api.searchGames('Baldur\'s Gate & 3', 2);
    await Api.getGameDetails(3328);
    await Api.getScreenshots(3328);
    await Api.getPopularGames();
    await Api.getTrendingGames(20, 3);
    await Api.getMostAwaited('2026-12-28', '2027-12-28');
    await Api.getMostCollected();
    await Api.searchSteamGames('Hades');
    await Api.getStoreUrls(1);
    const sent = calls.splice(0);
    assert.equal(sent.length, 9);
    for (const url of sent) {
        assert.ok(url.startsWith('api/rawg?'), url);
        assert.equal((await ask(url.split('?')[1])).status, 200, url);
    }
});

test('di komputer sendiri RAWG dihubungi langsung, atau pengguna diminta mengisi kunci', async () => {
    setConfig({ RAWG_API_KEY: KEY });
    await Api.getGameDetails(1);
    assert.equal(calls[0], `https://api.rawg.io/api/games/1?key=${KEY}`);

    setConfig({});
    answer = () => new Response('<html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
    await assert.rejects(Api.getGameDetails(2), ApiKeyError);
    answer = () => json({ error: 'Tidak ada di RAWG.' }, 404);
    await assert.rejects(Api.getGameDetails(3), (error) => !(error instanceof ApiKeyError));
});
