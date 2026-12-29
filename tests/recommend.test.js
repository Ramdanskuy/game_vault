import './browser.js';
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../api/recommend.js';
import { canRecommend, matchPicks, recommend, tasteOf } from '../assets/js/recommend.js';

const ENV = { AI_USER_ID: 'uid1', GEMINI_API_KEY: 'kuncigemini', FIREBASE_API_KEY: 'k' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const answerWith = (picks) => json({ candidates: [{ content: { parts: [{ text: 'mikir', thought: true }, { text: JSON.stringify({ picks }) }] } }] });
const PICK = { title: 'Celeste', reason: 'Kamu suka Hades.' };
const HADES = { title: 'Hades', genres: 'Action', status: 'Completed', rating: 5, hours: 90 };
const ask = (body = { games: [HADES] }, { token = 'uid1', method = 'POST' } = {}) => proxy.fetch(new Request('https://contoh.com/api/recommend', {
    method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) })
}));

let calls;
let gemini;
let lookup;

beforeEach(() => {
    Object.assign(process.env, ENV);
    calls = [];
    gemini = () => answerWith([PICK]);
    lookup = ({ idToken }) => (idToken === 'palsu' ? json({ error: {} }, 400) : json({ users: [{ localId: idToken }] }));
    mock.method(globalThis, 'fetch', async (url, options) => {
        const body = JSON.parse(options.body);
        if (String(url).includes('identitytoolkit')) return lookup(body);
        calls.push({ url: String(url), headers: options.headers, body });
        return gemini(calls.length);
    });
    mock.method(console, 'error', () => {});
    mock.method(console, 'warn', () => {});
    const saved = new Map();
    globalThis.sessionStorage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});
afterEach(() => { mock.restoreAll(); localStorage.clear(); });

test('perantara mengirim ringkasan rak dan hanya mengembalikan saran', async () => {
    const response = await ask({ games: [{ ...HADES, notes: 'rahasia' }], skip: ['Bastion'] });
    const body = await response.text();
    assert.deepEqual(JSON.parse(body), { picks: [PICK] });
    assert.ok(!body.includes(ENV.GEMINI_API_KEY));
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(calls[0].headers['x-goog-api-key'], ENV.GEMINI_API_KEY);
    assert.ok(!calls[0].url.includes(ENV.GEMINI_API_KEY));
    assert.deepEqual(JSON.parse(calls[0].body.contents[0].parts[0].text), { rak: [HADES], lewati: ['Bastion'] });
});

test('hanya akun pemilik yang bisa memakai kuota', async () => {
    for (const [token, status] of [['', 401], ['palsu', 401], ['uid2', 403]]) assert.equal((await ask(undefined, { token })).status, status, token);
    lookup = () => json({}, 503);
    assert.equal((await ask()).status, 502);
    for (const name of Object.keys(ENV)) {
        delete process.env[name];
        assert.equal((await ask()).status, 503, name);
        process.env[name] = ENV[name];
    }
    assert.equal(calls.length, 0, 'Gemini tidak pernah dihubungi');
});

test('permintaan yang rusak ditolak dan yang terlalu besar dipotong', async () => {
    assert.equal((await ask(undefined, { method: 'GET' })).status, 405);
    for (const body of ['bukan json', 'null', {}, { games: [] }, { games: 'x' }, { games: [null, { title: '' }] }]) assert.equal((await ask(body)).status, 400, JSON.stringify(body));
    assert.equal(calls.length, 0);
    await ask({ games: Array(500).fill({ ...HADES, title: 'a'.repeat(999) }), skip: Array(500).fill('b') });
    const { rak, lewati } = JSON.parse(calls[0].body.contents[0].parts[0].text);
    assert.deepEqual([rak.length, rak[0].title.length, lewati.length], [150, 150, 60]);
});

test('model kedua dipakai saat yang pertama gagal, dan alasannya dicatat tanpa kunci', async () => {
    const failures = [
        [() => json({ error: `kuota ${ENV.GEMINI_API_KEY}` }, 429), /gemini-3\.8-flash gagal .*429 .*kuota \*\*\*/],
        [() => json({}, 503), /503/],
        [() => { throw new DOMException('kelamaan', 'TimeoutError'); }, /kelamaan/],
        [() => json({ candidates: [{ content: { parts: [{ text: '{"picks":[{"ti' }] } }] }), /JSON/]
    ];
    for (const [failure, reason] of failures) {
        calls = [];
        console.warn.mock.resetCalls();
        gemini = (count) => (count === 1 ? failure() : answerWith([PICK]));
        assert.deepEqual(await (await ask()).json(), { picks: [PICK] });
        assert.notEqual(calls[0].url, calls[1].url);
        assert.equal(console.warn.mock.callCount(), 1);
        assert.match(console.warn.mock.calls[0].arguments[0], reason);
        assert.ok(!console.warn.mock.calls[0].arguments[0].includes(ENV.GEMINI_API_KEY));
    }
    gemini = () => json({}, 429);
    assert.equal((await ask()).status, 429);
});

test('model pertama hanya ditunggu 15 detik', async () => {
    const limits = mock.method(AbortSignal, 'timeout');
    gemini = (count) => (count === 1 ? json({}, 503) : answerWith([PICK]));
    await ask();
    assert.deepEqual(limits.mock.calls.map(call => call.arguments[0]), [15000, 15000, 30000]); // cek akun, model pertama, model kedua
});

test('satu game per seri dan paling banyak 10 saran', async () => {
    const pick = (title, series) => ({ title, series, reason: '' });
    gemini = () => answerWith([pick('LEGO Batman', 'LEGO'), pick('LEGO The Hobbit', ' lego '), pick('Celeste', 'Celeste'), ...Array.from({ length: 12 }, (_, index) => pick(`Game ${index}`, `Seri ${index}`))]);
    const { picks } = await (await ask()).json();
    assert.deepEqual(picks.slice(0, 3).map(({ title }) => title), ['LEGO Batman', 'Celeste', 'Game 0']);
    assert.equal(picks.length, 10);
    assert.deepEqual(Object.keys(picks[0]), ['title', 'reason']);
});

test('gangguan dan jawaban aneh dari Gemini tidak membuat server rusak', async () => {
    const text = (value) => json({ candidates: [{ content: { parts: [{ text: value }] } }] });
    for (const fake of [() => json({}, 400), () => json({ promptFeedback: { blockReason: 'SAFETY' } }), () => text('{"picks":[{"ti'), () => { throw new Error('putus'); }]) {
        gemini = fake;
        const response = await ask();
        assert.equal(response.status, 502);
        assert.ok(!(await response.text()).includes(ENV.GEMINI_API_KEY));
    }
    gemini = () => text('{"picks":[null,{"title":"Celeste"}]}');
    assert.deepEqual(await (await ask()).json(), { picks: [{ title: 'Celeste', reason: '' }] });
    gemini = () => text('{}');
    assert.deepEqual(await (await ask()).json(), { picks: [] });
});

test('selera diurutkan dari rating dan jam main, tanpa catatan pribadi', () => {
    const taste = tasteOf([{ title: 'A', hours: 5, notes: 'rahasia' }, { title: 'B', rating: 3 }, { title: 'C', rating: 3, hours: 9 }]);
    assert.deepEqual(taste.map(game => game.title), ['C', 'B', 'A']);
    assert.ok(!JSON.stringify(taste).includes('rahasia'));
});

test('judul karangan, isi rak, dan yang dobel dibuang', async () => {
    const games = [{ rawgId: 1, title: 'Hades' }, { rawgId: null, title: 'Doom Eternal' }];
    const known = { 'Hades': 1, 'DOOM Eternal': 2, 'Celeste': 3, 'Celeste!': 3 };
    const search = async (title) => {
        if (title === 'Gagal') throw new Error('RAWG 502');
        return { results: known[title] ? [{ id: known[title], name: title }] : [{ id: 99, name: 'Lain' }] };
    };
    const picks = ['Hades', 'DOOM Eternal', 'Karangan', 'Celeste', 'Celeste!', 'Gagal'].map(title => ({ title, reason: `alasan ${title}` }));
    assert.deepEqual(await matchPicks(picks, games, search), [{ game: { id: 3, name: 'Celeste' }, reason: 'alasan Celeste' }]);
    await assert.rejects(matchPicks([{ title: 'Gagal' }], games, search), /RAWG/);
});

test('tab hanya untuk akun yang diatur', async () => {
    localStorage.setItem('gamevault_cloud', JSON.stringify({ uid: 'uid1' }));
    assert.equal(await canRecommend('uid1'), false, 'AI_USER_ID belum diatur di config.js');
});

test('pesan saat offline dan sesi berakhir siap ditampilkan', async () => {
    await assert.rejects(recommend('uid1', [HADES]), { name: 'Error', message: /Keluar, lalu masuk lagi/ });
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    await assert.rejects(recommend('uid1', [HADES]), /offline/);
});
