import './browser.js';
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../api/steam.js';
import { SteamError, compareShelf, fetchLibrary, matchGames, mergeShelf, parseProfile, sameTitle } from '../assets/js/steam.js';

const KEY = 'kuncisteam';
const ID = '76561197960287930';
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const ask = (user, options) => proxy.fetch(new Request(`https://contoh.com/api/steam?user=${user}`, options));
const rawg = (name, fields = {}) => ({ id: name.length, name, released: '2020-01-01', ...fields });

let calls;
let answer;

beforeEach(() => {
    process.env.STEAM_API_KEY = KEY;
    calls = [];
    mock.method(globalThis, 'fetch', async (url) => { calls.push(String(url)); return answer(String(url)); });
    mock.method(console, 'error', () => {});
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});
afterEach(() => mock.restoreAll());

test('tautan, nama profil, dan SteamID dikenali', () => {
    const accepted = {
        'https://steamcommunity.com/id/gaben/': 'gaben',
        'steamcommunity.com/id/gaben?l=indonesian': 'gaben',
        [`https://steamcommunity.com/profiles/${ID}/games/?tab=all`]: ID,
        ' gaben ': 'gaben',
        [ID]: ID
    };
    for (const [text, user] of Object.entries(accepted)) assert.equal(parseProfile(text), user, text);
    for (const text of ['', 'a', 'https://contoh.com/id/gaben', 'nama dengan spasi', '../x']) assert.equal(parseProfile(text), '', text);
});

test('perantara mencari SteamID dari nama profil lalu mengambil daftar game', async () => {
    answer = (url) => json({ response: url.includes('ResolveVanityURL') ? { success: 1, steamid: ID }
        : { game_count: 2, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 90, playtime_2weeks: 5, rtime_last_played: 1 }, { appid: 1, name: 'Baru' }] } });
    const response = await ask('gaben');
    const body = await response.text();
    assert.equal(calls.length, 2);
    assert.match(calls[1], new RegExp(`steamid=${ID}`));
    assert.deepEqual(JSON.parse(body), { games: [{ appId: 620, name: 'Portal 2', minutes: 90, recentMinutes: 5 }, { appId: 1, name: 'Baru', minutes: 0, recentMinutes: 0 }] });
    assert.ok(!body.includes(KEY));
    assert.equal(response.headers.get('Cache-Control'), 'no-store');

    await ask(ID);
    assert.equal(calls.length, 3, 'SteamID tidak perlu dicari lagi');
});

test('perantara menjelaskan profil yang salah, tertutup, kosong, atau gangguan', async () => {
    const cases = [
        ['gaben', () => json({ response: { success: 42 } }), 404],
        [ID, () => json({ response: {} }), 403],
        [ID, () => json({ response: { game_count: 0 } }), 200],
        [ID, () => json({}, 403), 502],
        [ID, () => new Response('<html>'), 502],
        ['a%20b', () => json({}), 400]
    ];
    for (const [user, fake, status] of cases) {
        answer = fake;
        const response = await ask(user);
        assert.equal(response.status, status);
        assert.ok(!(await response.text()).includes(KEY));
    }
    assert.equal((await ask(ID, { method: 'POST' })).status, 405);
    delete process.env.STEAM_API_KEY;
    assert.equal((await ask(ID)).status, 503);
});

test('daftar Steam diurutkan dan diberi tebakan status', async () => {
    answer = () => json({ games: [{ appId: 1, name: 'Baru', minutes: 0, recentMinutes: 0 }, { appId: 2, name: 'Lama', minutes: 100, recentMinutes: 0 }, { appId: 3, name: 'Aktif', minutes: 6000, recentMinutes: 60 }] });
    assert.deepEqual(await fetchLibrary(ID), [
        { appId: 3, name: 'Aktif', hours: 100, status: 'Playing' },
        { appId: 2, name: 'Lama', hours: 1.7, status: 'Dropped' },
        { appId: 1, name: 'Baru', hours: 0, status: 'Wishlist' }
    ]);
});

test('pesan gangguan siap ditampilkan', async () => {
    const message = (fake) => { answer = fake; return fetchLibrary(ID).then(assert.fail, error => { assert.ok(error instanceof SteamError); return error.message; }); };
    assert.equal(await message(() => json({ error: 'Profil tertutup.' }, 403)), 'Profil tertutup.');
    assert.match(await message(() => new Response('<html>', { status: 404 })), /situs online/);
    assert.match(await message(() => { throw new Error('putus'); }), /tidak bisa dihubungi/);
});

test('judul Steam dicocokkan dengan judul RAWG', () => {
    const pairs = {
        'The Witcher® 3: Wild Hunt': 'The Witcher 3: Wild Hunt',
        'God of War': 'God of War (2018)',
        "Baldur's Gate 3": 'Baldur’s Gate III',
        'Sekiro™: Shadows Die Twice - GOTY Edition': 'Sekiro: Shadows Die Twice',
        'Grand Theft Auto V Legacy': 'Grand Theft Auto V',
        'Pokémon & Co': 'Pokemon and Co'
    };
    const titles = (steam, ...results) => sameTitle(steam, results).map(game => game.name);
    for (const [steam, name] of Object.entries(pairs)) assert.deepEqual(titles(steam, rawg('Lain'), rawg(name)), [name], steam);
    assert.deepEqual(titles('Portal 2', rawg('Portal'), rawg('Portal 2 Sixense Perceptual Pack')), []);
    assert.deepEqual(titles('™', rawg('!')), []);
    assert.deepEqual(titles('DOOM', rawg('DOOM (2016)', { added: 9 }), rawg('DOOM', { added: 1 })), ['DOOM', 'DOOM (2016)']);
    assert.deepEqual(titles('Prey', rawg('Prey (2006)', { added: 5 }), rawg('Prey (2017)', { added: 900 })), ['Prey (2017)', 'Prey (2006)']);
});

test('judul kembar dipilih lewat nomor aplikasi Steam', async () => {
    const results = [rawg('DOOM', { id: 1, added: 1 }), rawg('DOOM (2016)', { id: 2, added: 9 })];
    const urls = { 1: ['http://store.steampowered.com/app/2280/'], 2: ['https://gog.com/doom', 'https://store.steampowered.com/app/379720/DOOM/'] };
    const api = { searchSteamGames: async () => results, getStoreUrls: async (id) => urls[id] };
    const match = async (appId) => (await matchGames([{ appId, name: 'DOOM', hours: 1, status: 'Dropped' }], { api })).found[0].title;
    assert.deepEqual([await match(379720), await match(2280), await match(37972), await match(999)], ['DOOM (2016)', 'DOOM', 'DOOM', 'DOOM']);
});

test('game yang sudah di rak hanya diperbarui jam mainnya bila bertambah', () => {
    const steam = (name, hours) => ({ name, hours, status: 'Dropped' });
    const shelf = [
        { id: 'a', title: 'DOOM (2016)', status: 'Completed', hours: 5 }, { id: 'b', title: 'Hades', status: 'Playing', hours: 50 },
        { id: 'c', title: 'Celeste', status: 'Wishlist' }, { id: 'd', title: 'Resident Evil 4 (2005)', status: 'Completed', hours: 1 }
    ];
    const { fresh, updates } = compareShelf([steam('DOOM', 9), steam('Hades', 40), steam('Celeste', 3), steam('Resident Evil 4', 20), steam('resident evil 4 (2005)', 2)], shelf);
    assert.deepEqual(fresh.map(game => game.name), ['Resident Evil 4']);
    assert.deepEqual(updates, [{ id: 'a', hours: 9 }, { id: 'd', hours: 2 }]);

    const renamed = { id: 'e', title: 'Baldur’s Gate III', steamId: 7, status: 'Playing', hours: 1 };
    assert.deepEqual(compareShelf([{ appId: 7, ...steam("Baldur's Gate 3", 2) }], [renamed]), { fresh: [], updates: [{ id: 'e', hours: 2 }] });
});

test('impor memisahkan yang cocok, tidak ketemu, dan gagal, lalu bisa dihentikan', async () => {
    const games = ['Satu', 'Dua', 'Tiga', 'Empat'].map(name => ({ name, hours: 2, status: name === 'Empat' ? 'Wishlist' : 'Dropped' }));
    const search = async (name) => {
        if (name === 'Tiga') throw new Error('RAWG 502');
        return name === 'Dua' ? [] : [rawg(name)];
    };
    const { found, notFound, failed } = await matchGames(games, { api: { searchSteamGames: search } });
    assert.deepEqual(found.map(game => [game.title, game.status, game.hours]), [['Satu', 'Dropped', 2], ['Empat', 'Wishlist', 0]]);
    assert.deepEqual([notFound, failed], [['Dua'], ['Tiga']]);

    let count = 0;
    await matchGames(Array(50).fill(games[0]), { api: { searchSteamGames: async () => { count++; return []; } }, isStopped: () => count >= 4 });
    assert.equal(count, 4);
});

test('rak yang ada tidak tertimpa dan game yang sama tidak dobel', () => {
    const old = { id: 'x', userId: 'u', rawgId: 1, title: 'Lama', status: 'Completed', hours: 1, rating: 5, notes: 'catatan' };
    const other = { id: 'y', userId: 'lain', rawgId: 2, title: 'Orang lain' };
    const wish = { id: 'z', userId: 'u', rawgId: 3, title: 'Incaran', status: 'Wishlist' };
    const found = [{ rawgId: 1, steamId: 10, title: 'Lama edisi lain', hours: 4 }, { rawgId: 2, title: 'Baru' }, { rawgId: 2, title: 'Baru lagi' }];
    const { added, collections } = mergeShelf([old, other], 'u', found, []);
    assert.equal(added, 1);
    assert.deepEqual(collections.slice(0, 2), [{ ...old, steamId: 10, hours: 4 }, other]);
    assert.deepEqual(mergeShelf([old, wish], 'u', [], [{ id: 'x', hours: 9 }]).collections, [{ ...old, hours: 9 }, wish]);
    assert.equal(mergeShelf([{ ...old, hours: 50 }], 'u', found, []).collections[0].hours, 50);
    assert.deepEqual([collections[2].userId, collections[2].title, collections.length], ['u', 'Baru', 3]);
});
