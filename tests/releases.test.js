import { useDevice } from './browser.js';
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Storage } from '../assets/js/storage.js';
import { countdownText, daysUntil, isReleased, refreshReleases, releaseLabel, releaseOf, releaseSchedule, upcomingGames } from '../assets/js/releases.js';

const setDate = (iso) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: new Date(iso) }); };
const wish = (title, releaseDate, fields = {}) => ({ id: title, userId: 'u', rawgId: title.charCodeAt(0), title, releaseDate, status: 'Wishlist', ...fields });
const dates = () => Object.fromEntries(Storage.getUserCollection('u').map(game => [game.title, game.releaseDate]));

beforeEach(() => {
    useDevice('utama');
    localStorage.clear();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    setDate('2026-12-26T12:00:00+07:00');
});
afterEach(() => mock.timers.reset());

test('hitungan hari memakai tanggal di perangkat, bukan UTC', () => {
    setDate('2026-12-26T00:30:00+07:00'); // di UTC masih tanggal 25
    assert.equal(daysUntil('2026-12-26'), 0);
    assert.equal(daysUntil('2027-01-01'), 6);
    assert.equal(daysUntil('2026-12-20'), -6);
    for (const value of ['', undefined, 'N/A', '2027', '2027-13-40']) assert.equal(daysUntil(value), null, value);
});

test('jadwal berisi wishlist yang baru atau akan rilis, berurutan', () => {
    const { list, undated } = releaseSchedule([
        wish('Jauh', '2027-06-01'), wish('Besok', '2026-12-27'), wish('Hari ini', '2026-12-26'), wish('Kemarin', '2026-12-25'),
        wish('Batas', '2026-11-26'), wish('Lama', '2026-11-25'), wish('Kosong', ''), wish('Main', '2027-01-01', { status: 'Playing' })
    ]);
    assert.deepEqual(list.map(({ game, days }) => [game.title, days]),
        [['Hari ini', 0], ['Kemarin', -1], ['Batas', -30], ['Besok', 1], ['Jauh', 157]]);
    assert.deepEqual(undated.map(game => game.title), ['Kosong']);
    assert.deepEqual([0, 1, 12, -3].map(countdownText), ['Rilis hari ini', 'Rilis besok', '12 hari lagi', 'Rilis 3 hari lalu']);
});

test('game tanpa tanggal dianggap belum rilis', () => {
    assert.deepEqual(['2026-12-27', '2026-12-26', '2020-01-01', ''].map(date => isReleased(wish('A', date))), [false, true, true, false]);
});

test('tanggal sementara dari RAWG tidak dipakai', () => {
    assert.equal(releaseOf({ released: '2026-12-31', tba: true }), '');
    assert.equal(releaseOf({ released: '2027-02-23', tba: false }), '2027-02-23');
    assert.equal(releaseOf({ released: null, tba: false }), '');
});

test('label rilis menulis tanggal lengkap hanya untuk yang belum rilis', () => {
    const label = (released, tba = false) => releaseLabel({ released, tba });
    assert.deepEqual([label('2027-02-23'), label('2026-12-26'), label('2026-12-25'), label('2015-05-18')],
        ['23 Februari 2027', 'Rilis hari ini', '2026', '2015']);
    assert.deepEqual([label('2026-12-31', true), label(null)], ['Belum rilis', 'Belum rilis']);
});

test('daftar yang akan rilis urut tanggal, yang belum pasti di akhir', async () => {
    setDate('2026-12-26T00:30:00+07:00'); // di UTC masih tanggal 25
    let range;
    const games = await upcomingGames(async (...dates) => {
        range = dates;
        return { results: [{ name: 'Belum pasti', released: '2026-12-31', tba: true }, { name: 'Jauh', released: '2027-05-20' }, { name: 'Dekat', released: '2027-01-15' }] };
    });
    assert.deepEqual(range, ['2026-12-26', '2027-12-26']);
    assert.deepEqual(games.map(game => game.name), ['Dekat', 'Jauh', 'Belum pasti']);
});

test('tanggal yang berubah diperbarui, sekali sehari', async () => {
    Storage.saveCollections([wish('Ditunda', '2027-01-05'), wish('Batal', '2026-12-31'), wish('Kosong', ''),
        wish('Lama', '2020-01-01'), wish('Main', '2027-01-01', { status: 'Playing' })]);
    const answers = { D: { released: '2027-03-01' }, B: { released: '2026-12-31', tba: true }, K: { released: '2027-02-02' } };
    const asked = [];
    const getDetails = async (id) => { asked.push(String.fromCharCode(id)); return answers[asked.at(-1)]; };
    assert.equal(await refreshReleases('u', getDetails), true);
    assert.deepEqual(asked.sort(), ['B', 'D', 'K']);
    assert.deepEqual(dates(), { Ditunda: '2027-03-01', Batal: '', Kosong: '2027-02-02', Lama: '2020-01-01', Main: '2027-01-01' });

    assert.equal(await refreshReleases('u', getDetails), false);
    assert.equal(asked.length, 3);
    setDate('2026-12-27T12:00:00+07:00');
    assert.equal(await refreshReleases('u', getDetails), false);
    assert.equal(asked.length, 6);
});

test('pemeriksaan yang gagal tidak mengubah tanggal dan dicoba lagi', async () => {
    Storage.saveCollections([wish('Ada', '2027-01-05'), wish('Galat', '2027-01-06')]);
    const silent = mock.method(console, 'error', () => {});
    const asked = [];
    const getDetails = async (id) => {
        asked.push(String.fromCharCode(id));
        if (asked.at(-1) === 'G') throw new Error('RAWG 502');
        return { released: '2027-01-05' };
    };
    assert.equal(await refreshReleases('u', getDetails), false);
    await refreshReleases('u', getDetails);
    silent.mock.restore();
    assert.deepEqual(asked, ['A', 'G', 'G']);
    assert.equal(dates().Galat, '2027-01-06');

    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    assert.equal(await refreshReleases('u', () => assert.fail('tidak boleh meminta saat offline')), false);
});

test('paling banyak sepuluh game diperiksa tiap kunjungan', async () => {
    Storage.saveCollections(Array.from({ length: 14 }, (_, i) => wish(String.fromCharCode(65 + i), `2027-01-${10 + i}`)));
    const asked = new Set();
    const getDetails = async (id) => { asked.add(id); return { released: '2027-05-05' }; };
    await refreshReleases('u', getDetails);
    assert.equal(asked.size, 10);
    await refreshReleases('u', getDetails);
    assert.equal(asked.size, 14);
});
