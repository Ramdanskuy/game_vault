import './browser.js';
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../api/recommend.js';
import { canRecommend, matchPicks, recommend, tasteOf } from '../assets/js/recommend.js';

const ENV = { AI_USER_ID: 'uid1', GEMINI_API_KEY: 'kuncigemini', FIREBASE_API_KEY: 'k' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const answerWith = (picks) => json({ candidates: [{ content: { parts: [{ text: 'mikir', thought: true }, { text: JSON.stringify({ picks }) }] } }] });
const PICK = { title: 'Celeste', year: 2018, reason: 'Kamu suka Hades.' };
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

test('model berikutnya dipakai saat yang pertama gagal, dan alasannya dicatat tanpa kunci', async () => {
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
});

test('bila semua model gagal, pesannya menjelaskan kuota habis atau server penuh', async () => {
    for (const [fake, status, message] of [
        [() => json({}, 429), 429, /Kuota AI/],
        [(count) => json({}, count === 1 ? 503 : 429), 503, /Google sedang penuh/],
        [() => json({}, 500), 502, /tidak bisa dihubungi/]
    ]) {
        calls = [];
        gemini = fake;
        const response = await ask();
        assert.equal(response.status, status);
        assert.match((await response.json()).error, message);
        assert.equal(new Set(calls.map(call => call.url)).size, 5, 'semua model dicoba sekali');
        assert.equal(calls.length, 5);
    }
});

test('tiap model ditunggu 12 detik dan semuanya paling lama 45 detik', async () => {
    mock.timers.enable({ apis: ['Date'], now: 0 });
    const limits = mock.method(AbortSignal, 'timeout', () => new AbortController().signal);
    gemini = () => {
        mock.timers.tick(limits.mock.calls.at(-1).arguments[0]);
        throw new DOMException('kelamaan', 'TimeoutError');
    };
    try {
        assert.equal((await ask()).status, 502);
        assert.deepEqual(limits.mock.calls.slice(1).map(call => call.arguments[0]), [12000, 12000, 12000, 9000]); // yang pertama cek akun
    } finally {
        mock.timers.reset();
    }
});

test('satu game per seri dan paling banyak 10 saran', async () => {
    const pick = (title, series) => ({ title, series, reason: '' });
    gemini = () => answerWith([pick('LEGO Batman', 'LEGO'), pick('LEGO The Hobbit', ' lego '), pick('Celeste', 'Celeste'), ...Array.from({ length: 12 }, (_, index) => pick(`Game ${index}`, `Seri ${index}`))]);
    const { picks } = await (await ask()).json();
    assert.deepEqual(picks.slice(0, 3).map(({ title }) => title), ['LEGO Batman', 'Celeste', 'Game 0']);
    assert.equal(picks.length, 10);
    assert.deepEqual(Object.keys(picks[0]), ['title', 'year', 'reason']);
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
    assert.deepEqual(await (await ask()).json(), { picks: [{ title: 'Celeste', year: 0, reason: '' }] });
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

test('judul yang sama dari tahun lain tidak dianggap game yang dimaksud', async () => {
    const results = [{ id: 1, name: 'Judgement (2015)', released: '2015-09-15', added: 77 }, { id: 2, name: 'DOOM (1993)', released: '1993-12-10', added: 900 }, { id: 3, name: 'DOOM', released: '2016-05-13', added: 800 }, { id: 4, name: 'Tanpa Tanggal', released: null }];
    const idsOf = async (title, year) => (await matchPicks([{ title, year, reason: '' }], [], async () => ({ results }))).map(({ game }) => game.id);
    assert.deepEqual(await idsOf('Judgement', 2018), []);
    assert.deepEqual(await idsOf('Doom', 1993), [2]);
    assert.deepEqual(await idsOf('Doom', 2017), [3]);
    assert.deepEqual(await idsOf('Tanpa Tanggal', 2020), []);
    assert.deepEqual(await idsOf('Judgement', 0), [1], 'tanpa tahun, judulnya saja yang dicocokkan');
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
