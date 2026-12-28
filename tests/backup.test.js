import './browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackup, newGamesOnly, readBackup } from '../assets/js/backup.js';

const GAME = {
    id: 'x', userId: 'u', rawgId: 5, steamId: 9, title: '<b>A</b>', coverImage: 'https://a/b.jpg', genres: 'RPG', platforms: 'PC',
    releaseDate: '2020-01-01', status: 'Playing', startedAt: '2026-01-02', finishedAt: '2026-02-02', hours: 12.5,
    rating: 4, favorite: true, tags: 'Main bareng, Pendek', notes: 'n', dateAdded: '2026-01-01T00:00:00.000Z'
};
const readGames = (...games) => readBackup(JSON.stringify({ app: 'GameVault', version: 1, games }));
const readOne = (fields) => readGames({ rawgId: 1, title: 'a', ...fields }).games[0];

test('ekspor lalu impor mengembalikan isi yang sama', () => {
    const { id, userId, ...content } = GAME;
    assert.deepEqual(readBackup(createBackup([GAME], { 2026: 7 })), { games: [content], goals: { 2026: 7 }, invalid: 0 });
});

test('data akun tidak ikut diekspor', () => {
    assert.doesNotMatch(createBackup([{ ...GAME, password: 'rahasia' }]), /"id"|userId|password|rahasia/);
});

test('cadangan lama tanpa target tetap bisa dibaca', () => {
    assert.deepEqual(readGames().goals, {});
});

test('file yang bukan cadangan GameVault ditolak', () => {
    const files = ['', 'null', '[]', '{"a":1}', '{"app":"GameVault","games":{}}', '{"app":"GameVault","version":9,"games":[]}'];
    for (const text of files) assert.throws(() => readBackup(text), undefined, text);
});

test('game yang rusak dilewati dan dihitung', () => {
    const { games, invalid } = readGames(null, 5, { title: 'x' }, { rawgId: 1, title: ' ' }, { rawgId: '2', title: 'q' }, { rawgId: 7, title: 'ok' });
    assert.equal(invalid, 5);
    assert.equal(games[0].title, 'ok');
});

test('isi yang tidak sah diganti nilai aman', () => {
    const game = readOne({ status: 'hack', rating: 99, coverImage: 'javascript:1', dateAdded: 'zz', notes: {}, startedAt: '2026-13-40', finishedAt: '2999-01-01', hours: -1 });
    assert.deepEqual([game.status, game.rating, game.coverImage, game.notes, game.startedAt, game.finishedAt, game.hours],
        ['Wishlist', 0, '', '', '', '', 0]);
    assert.equal(readOne({ hours: 12.34 }).hours, 12.3);
    assert.deepEqual([readOne({}).tags, readOne({ tags: ['x'] }).tags, readOne({ tags: ' a ,A,, b' }).tags], ['', '', 'a, b']);
});

test('game yang sudah ada di rak tidak ditambahkan lagi', () => {
    assert.deepEqual(newGamesOnly([{ rawgId: 1 }, { rawgId: 2 }, { rawgId: 2 }], [{ rawgId: 1 }]), [{ rawgId: 2 }]);
});
